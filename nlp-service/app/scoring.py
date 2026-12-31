"""Matching scores (section 4), recommendation (section 5) and ATS
readability score (section 6) of chapter 3 of the report."""
import re
import unicodedata
from collections import Counter

import numpy as np

from .rules import EMAIL, find_phone, section_of
from .text import normalize, word_count


def requirements(offer_skill_lists: list[list[str]]) -> list[dict]:
    """f_k offers out of N require skill k: w_k = f_k / N (eq. 3.1)."""
    n = len(offer_skill_lists)
    counts = Counter(sid for skills in offer_skill_lists for sid in set(skills))
    rows = [{"skillId": sid, "freq": f, "weight": f / n} for sid, f in counts.items()]
    return sorted(rows, key=lambda r: (-r["freq"], r["skillId"]))


def coverage(reqs: list[dict], cv_skills: set[str], cv_segments: list[str], cv_vectors: np.ndarray, repo, theta: float) -> dict:
    """S_comp (eq. 3.2 – 3.4). m_k = 1 if the rules found k in the CV, s_k if
    s_k ≥ θ ("probably covered"), 0 otherwise."""
    items = []
    for r in reqs:
        base = {"skillId": r["skillId"], "freq": r["freq"], "weight": r["weight"]}
        if r["skillId"] in cv_skills:
            items.append({**base, "status": "present", "m": 1.0})
            continue
        s, i = repo.similarity(r["skillId"], cv_vectors)
        if s >= theta:
            items.append({**base, "status": "probable", "m": s, "similarity": s, "segment": cv_segments[i]})
        else:
            items.append({**base, "status": "missing", "m": 0.0, "similarity": max(0.0, s)})
    total = sum(x["weight"] for x in items)
    score = sum(x["weight"] * x["m"] for x in items) / total if total else 0.0
    return {"score": score, "items": items}


def semantic(cv_vectors: np.ndarray, offer_vectors: np.ndarray) -> float:
    """S_sém (eq. 3.5): mean over the offer segments of their best cosine with a CV segment."""
    if not len(cv_vectors) or not len(offer_vectors):
        return 0.0
    best = (offer_vectors @ cv_vectors.T).max(axis=1)
    return float(np.clip(best, 0, 1).mean())


def hybrid(s_comp: float, s_sem: float, alpha: float) -> float:
    """S = α S_comp + (1 − α) S_sém (eq. 3.6)."""
    return alpha * s_comp + (1 - alpha) * s_sem


# ---------------------------------------------------------------------------
# ATS readability (eq. 3.7, table 3.3)

_CID = re.compile(r"\(cid:\d+\)")


def _valid_char_share(text: str) -> float:
    """C1: share of extracted characters recognized as valid text.

    Undecodable glyphs ("(cid:12)"), replacement characters and private-use
    characters (icon fonts) are not text an ATS can use.
    """
    cids = len(_CID.findall(text))
    chars = [c for c in _CID.sub("", text) if not c.isspace()]
    if not chars and not cids:
        return 0.0
    valid = sum(
        c != "\ufffd" and unicodedata.category(c)[0] in "LNPS" and unicodedata.category(c) != "Co"
        for c in chars
    )
    return valid / (len(chars) + cids)


def _length_score(words: int) -> float:
    """C6: 1 between 300 and 900 words, linear decay outside (to 0 words / 1800 words)."""
    if words < 300:
        return words / 300
    if words > 900:
        return max(0.0, 1 - (words - 900) / 900)
    return 1.0


SECTION_LABELS = {"experience": "expérience", "formation": "formation", "competences": "compétences", "coordonnees": "coordonnées"}


def readability(text: str, layout: dict | None, dates: dict | None, weights: dict[str, float]) -> dict:
    text = text or ""
    words = word_count(text)
    share = float((layout or {}).get("twoColumnLineShare") or 0.0)
    dates = dates or {"dated": 0, "total": 0}
    n = normalize(text)
    has_email = bool(EMAIL.search(n))
    has_phone = bool(find_phone(text))
    headings = {section_of(l) for l in text.splitlines()}
    found = {
        "experience": "experience" in headings,
        "formation": "formation" in headings,
        "competences": "competences" in headings,
        "coordonnees": has_email or has_phone,
    }
    missing = [SECTION_LABELS[k] for k, ok in found.items() if not ok]
    count = sum(found.values())

    criteria = [
        {
            "id": "C1", "label": "Texte extractible",
            "score": 0.0 if words < 50 else _valid_char_share(text),
            "detail": f"{words} mots extraits",
            "fix": "Presque aucun texte n’a pu être extrait (PDF scanné ou image ?) : exportez votre CV depuis l’éditeur."
            if words < 50 else "Certains caractères ne sont pas reconnus comme du texte : évitez les icônes et les polices décoratives.",
        },
        {
            "id": "C2", "label": "Une seule colonne",
            "score": 1 - share,
            "detail": f"{round(share * 100)} % des lignes sur deux colonnes",
            "fix": "Votre CV semble organisé sur deux colonnes : choisissez un modèle sur une seule colonne.",
        },
        {
            "id": "C3", "label": "Sections standard",
            "score": count / 4,
            "detail": f"{count}/4 sections reconnues",
            "fix": f"Sections non reconnues : {', '.join(missing)}. Utilisez des intitulés standard (« Expérience professionnelle », « Formation », « Compétences »).",
        },
        {
            "id": "C4", "label": "Coordonnées",
            "score": (has_email + has_phone) / 2,
            "detail": f"e-mail {'✓' if has_email else '✕'} · téléphone {'✓' if has_phone else '✕'}",
            "fix": "Indiquez une adresse e-mail et un numéro de téléphone en texte brut.",
        },
        {
            "id": "C5", "label": "Dates lisibles",
            "score": dates["dated"] / dates["total"] if dates["total"] else 1.0,
            "detail": f"{dates['dated']}/{dates['total']} expériences et formations datées" if dates["total"] else "aucune expérience ni formation",
            "fix": "Ajoutez une date (ex. 06/2025 – 09/2025) à chaque expérience et formation.",
        },
        {
            "id": "C6", "label": "Longueur adaptée",
            "score": _length_score(words),
            "detail": f"{words} mots (idéal : 300 à 900)",
            "fix": "Votre CV est court : détaillez vos expériences, projets et réalisations."
            if words < 300 else "Votre CV est long : resserrez-le sur une à deux pages.",
        },
    ]
    for c in criteria:
        c["score"] = min(1.0, max(0.0, float(c["score"])))
        c["weight"] = weights[c["id"]]
    score = 100 * sum(c["weight"] * c["score"] for c in criteria)
    recommendations = [
        {"criterion": c["id"], "text": c["fix"]}
        for c in sorted((c for c in criteria if c["score"] < 1), key=lambda c: -c["weight"] * (1 - c["score"]))
    ]
    return {"score": score, "criteria": criteria, "recommendations": recommendations}
