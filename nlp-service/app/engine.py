"""NLP engine: models loaded once at startup (section 7.2), indexing and the
on-demand computations, each reusing the stored index."""
import logging

import numpy as np
import spacy

from . import embeddings, rules, scoring
from .config import settings
from .referential import SkillRepository
from .text import detect_language, word_count

log = logging.getLogger(__name__)


class Engine:
    def __init__(self, embedder=None, pipelines=None):
        self.pipelines = pipelines or {"fr": spacy.load(settings.spacy_fr), "en": spacy.load(settings.spacy_en)}
        self.embedder = embedder or embeddings.Embedder(settings.embedding_model)
        self.repo = SkillRepository(self.pipelines, self.embedder)

    # ---------- indexing ----------
    def index_text(self, text: str, layout: dict | None = None, dates: dict | None = None, name: str | None = None) -> dict:
        """Preprocessing, rules and embeddings for one document (CV or offer).
        `name` is the candidate's name, for a CV."""
        text = text or ""
        lang = detect_language(text)
        doc = self.pipelines[lang](text)
        segs = rules.content_segments(text, name)
        sections = rules.split_sections(text)
        return {
            "text": text,
            "language": lang,
            "layout": layout or {"twoColumnLineShare": 0.0},
            "dates": dates or rules.date_stats(sections),
            "skills": self.repo.find_skills(doc, lang),
            "segments": segs,
            "embeddings": embeddings.pack(self.embedder.encode(segs)),
            "dim": self.embedder.dim,
            "wordCount": word_count(text),
        }

    def vectors(self, index: dict) -> np.ndarray:
        return embeddings.unpack(index.get("embeddings"), self.embedder.dim)

    # ---------- on demand ----------
    def match(self, cv: dict, offers: list[dict], reqs: list[dict]) -> dict:
        cv_vec = self.vectors(cv)
        cov = scoring.coverage(reqs, set(cv.get("skills") or []), cv.get("segments") or [], cv_vec, self.repo, settings.theta)
        offer_vecs = [self.vectors(o) for o in offers]
        pooled = np.vstack(offer_vecs) if offer_vecs else np.zeros((0, self.embedder.dim), dtype=np.float32)
        sem = scoring.semantic(cv_vec, pooled)
        return {
            "scores": {"coverage": cov["score"], "semantic": sem, "hybrid": scoring.hybrid(cov["score"], sem, settings.alpha)},
            "items": cov["items"],
        }

    def recommend(self, cv: dict, offers: list[dict]) -> list[dict]:
        scored = []
        for o in offers:
            # A single offer: every weight w_k is 1.
            reqs = [{"skillId": sid, "freq": 1, "weight": 1.0} for sid in dict.fromkeys(o.get("skills") or [])]
            scored.append({"offerId": o["id"], **self.match(cv, [o], reqs)})
        ranked = sorted((x for x in scored if x["scores"]["hybrid"] >= settings.recommendation_min_score),
                        key=lambda x: -x["scores"]["hybrid"])
        return ranked[: settings.recommendation_limit]
