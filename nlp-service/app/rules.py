"""Rule-based extraction (section 3.3): sections, contact details, dates."""
import re

from .text import normalize

SECTION_PATTERNS = {
    "experience": r"(experiences?( professionnelles?)?|parcours professionnel|(work |professional )?experiences?|emplois?)",
    "formation": r"(formations?|education|diplomes?|etudes|cursus|parcours academique)",
    "competences": r"(competences( techniques| cles)?|skills|technical skills|savoir-faire)",
    "profil": r"(profil|resume|a propos|summary|profile|about me|objectif)",
    "projets": r"(projets?( academiques| personnels)?|projects?)",
    "langues": r"(langues|languages)",
    "certifications": r"(certifications?)",
    "interets": r"(centres d.interets?|loisirs|interests|hobbies)",
}
_HEADING = {k: re.compile(rf"^\s*{p}\s*:?\s*$") for k, p in SECTION_PATTERNS.items()}
EMAIL = re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+")
PHONE = re.compile(r"(?<!\d)(\+?\d[\d .()-]{7,}\d)(?!\d)")
_MONTHS = (
    "janv|fevr|mars|avr|mai|juin|juil|aout|sept|oct|nov|dec|"
    "jan|feb|mar|apr|may|jun|jul|aug|sep"
)
DATE = re.compile(rf"\b((19|20)\d{{2}}|\d{{1,2}}/\d{{2,4}}|({_MONTHS})[a-z]*\.?\s+(19|20)?\d{{2}})\b")
_BULLET = re.compile(r"^\s*[•▪◦●■►✓*–—-]")


def section_of(line: str) -> str | None:
    n = normalize(line).strip()
    if len(n.split()) > 5:
        return None
    return next((k for k, rx in _HEADING.items() if rx.match(n)), None)


def split_sections(text: str) -> dict[str, str]:
    """Text of each recognized section, keyed by section id ("header" before the first)."""
    out: dict[str, list[str]] = {"header": []}
    current = "header"
    for line in (text or "").splitlines():
        sec = section_of(line)
        if sec:
            current = sec
            out.setdefault(sec, [])
        else:
            out.setdefault(current, []).append(line)
    return {k: "\n".join(v).strip() for k, v in out.items()}


def contacts(text: str) -> dict:
    n = normalize(text)
    email = EMAIL.search(n)
    phone = PHONE.search(text or "")
    return {"email": email.group(0) if email else None, "phone": phone.group(0).strip() if phone else None}


def date_stats(sections: dict[str, str]) -> dict:
    """Experiences and education entries with a readable date (criterion C5).

    An entry starts at a heading line (not a bullet, at most 15 words) that
    follows a bullet or starts the section; it is dated if one of its heading
    lines contains a date.
    """
    dated = total = 0
    for key in ("experience", "formation"):
        in_heading = False
        current_dated = False
        for line in (sections.get(key) or "").splitlines():
            if not line.strip():
                continue
            is_heading = not _BULLET.match(line) and len(line.split()) <= 15
            if is_heading and not in_heading:
                total += 1
                dated += current_dated
                current_dated = False
            if is_heading and DATE.search(normalize(line)):
                current_dated = True
            in_heading = is_heading
        dated += current_dated
    return {"dated": dated, "total": total}


def parse_profile(text: str) -> dict:
    """Contact details and section texts, to prefill the editor after an import."""
    sections = split_sections(text)
    c = contacts(text)
    name = next(
        (l.strip() for l in sections.get("header", "").splitlines()
         if l.strip() and not EMAIL.search(l) and not PHONE.search(l) and len(l.split()) <= 5),
        "",
    )
    return {"fullName": name, "email": c["email"], "phone": c["phone"],
            "sections": {k: v for k, v in sections.items() if k != "header" and v}}
