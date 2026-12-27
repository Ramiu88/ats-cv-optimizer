"""Bilingual skills repository and rule-based skill spotting (section 3.3).

Variants are lemmatized the same way as documents and searched with spaCy's
PhraseMatcher; overlapping matches keep the longest ("gestion de projet"
rather than "projet"). Each token is compared twice, by its lemma and by its
surface form (both lowercase without accents), so a variant is found even
when the lemmatizer handles it differently in context.
"""
import logging
import threading
from dataclasses import dataclass, field
from datetime import datetime, timezone

import numpy as np
from spacy.matcher import PhraseMatcher
from spacy.tokens import Span
from spacy.util import filter_spans

from .text import strip_accents

log = logging.getLogger(__name__)


def _lemma_key(tok) -> str:
    return strip_accents((tok.lemma_ or tok.text).lower())


def _surface_key(tok) -> str:
    return strip_accents(tok.text.lower())


def _set_norms(doc, key):
    for tok in doc:
        tok.norm_ = key(tok)
    return doc


@dataclass
class Referential:
    skills: list[dict] = field(default_factory=list)
    matchers: dict = field(default_factory=dict)  # lang -> (lemma matcher, surface matcher)
    skill_vectors: dict = field(default_factory=dict)  # skill id -> matrix (label + variants)
    loaded_at: str | None = None

    @property
    def by_id(self) -> dict:
        return {s["id"]: s for s in self.skills}


class SkillRepository:
    def __init__(self, pipelines: dict, embedder):
        self.pipelines = pipelines  # {"fr": nlp_fr, "en": nlp_en}
        self.embedder = embedder
        self.current = Referential()
        self._lock = threading.Lock()

    def load(self, skills: list[dict]) -> Referential:
        """Builds matchers and skill embeddings, then swaps them in at once."""
        ref = Referential(skills=skills, loaded_at=datetime.now(timezone.utc).isoformat())
        variants = [(s["id"], v) for s in skills for v in {s["label"], *s.get("variantsFr", []), *s.get("variantsEn", [])} if v.strip()]
        for lang, nlp in self.pipelines.items():
            lemma = PhraseMatcher(nlp.vocab, attr="NORM")
            surface = PhraseMatcher(nlp.vocab, attr="NORM")
            docs = list(nlp.pipe([v for _, v in variants]))
            by_skill: dict[str, tuple[list, list]] = {}
            for (sid, _), doc in zip(variants, docs):
                l, s = by_skill.setdefault(sid, ([], []))
                l.append(_set_norms(doc.copy(), _lemma_key))
                s.append(_set_norms(doc.copy(), _surface_key))
            for sid, (l, s) in by_skill.items():
                lemma.add(sid, l)
                surface.add(sid, s)
            ref.matchers[lang] = (lemma, surface)
        for s in skills:
            texts = sorted({s["label"], *s.get("variantsFr", []), *s.get("variantsEn", [])})
            ref.skill_vectors[s["id"]] = self.embedder.encode(texts)
        with self._lock:
            self.current = ref
        log.info("Référentiel chargé : %d compétences", len(skills))
        return ref

    def load_from_mongo(self, mongo_url: str) -> Referential:
        from pymongo import MongoClient

        with MongoClient(mongo_url, serverSelectionTimeoutMS=5000) as client:
            rows = client.get_default_database()["skills"].find({}, {"label": 1, "category": 1, "variantsFr": 1, "variantsEn": 1})
            skills = [
                {"id": str(r["_id"]), "label": r["label"], "category": r.get("category", "Autre"),
                 "variantsFr": r.get("variantsFr", []), "variantsEn": r.get("variantsEn", [])}
                for r in rows
            ]
        return self.load(skills)

    def find_skills(self, doc, lang: str) -> list[str]:
        """Skill ids found by the rules in a processed document, in order of appearance."""
        ref = self.current
        if lang not in ref.matchers:
            return []
        lemma, surface = ref.matchers[lang]
        spans = []
        for matcher, key in ((lemma, _lemma_key), (surface, _surface_key)):
            _set_norms(doc, key)
            spans += [Span(doc, s, e, label=mid) for mid, s, e in matcher(doc)]
        found = []
        for span in sorted(filter_spans(spans), key=lambda sp: sp.start):
            if span.label_ not in found:
                found.append(span.label_)
        return found

    def similarity(self, skill_id: str, segment_vectors: np.ndarray) -> tuple[float, int]:
        """s_k: max cosine between the skill (label or a variant) and the segments, with the best segment."""
        vecs = self.current.skill_vectors.get(skill_id)
        if vecs is None or not len(vecs) or not len(segment_vectors):
            return 0.0, -1
        sims = segment_vectors @ vecs.T  # segments × variants
        flat = int(np.argmax(sims))
        return float(sims.flat[flat]), flat // sims.shape[1]
