"""Rule-based extraction (section 3.3): sections, contact details, dates."""
import re

from .text import normalize, segments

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
_PHONE = re.compile(r"(?<!\d)(\+?\d[\d .()-]{7,}\d)(?!\d)")
_NUMERIC_DATE = re.compile(r"(?<!\d)(\d{1,2}[./-]){0,2}(19|20)\d{2}(?!\d)")
_ANY_HEADING = "|".join(SECTION_PATTERNS.values())
# One heading, or several merged on a line by a two-column layout.
_HEADINGS_ONLY = re.compile(rf"^({_ANY_HEADING})(\s+({_ANY_HEADING}))*$")
_LANGUAGES = set(
    "francais anglais arabe espagnol allemand italien portugais chinois amazigh tamazight darija "
    "french english arabic spanish german italian portuguese chinese berber".split()
)
_LANGUAGE_LEVELS = set(
    "langue langues language languages maternelle natif native bilingue bilingual courant courante fluent "
    "professionnel professionnelle professional operationnel intermediaire intermediate avance advanced "
    "debutant beginner basic notions scolaire technique niveau level bon bonne good tres very "
    "a1 a2 b1 b2 c1 c2 et and".split()
)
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


def find_phone(text: str) -> str | None:
    """First phone number. Ranges such as "09/2024 - 12/2026" look like one but
    have fewer than 8 digits once the dates are removed."""
    for m in _PHONE.finditer(text or ""):
        if len(re.sub(r"\D", "", _NUMERIC_DATE.sub(" ", m.group(0)))) >= 8:
            return m.group(0).strip()
    return None


def _is_language_list(segment: str) -> bool:
    words = set(re.findall(r"\w+", normalize(segment)))
    return bool(words & _LANGUAGES) and words <= _LANGUAGES | _LANGUAGE_LEVELS


def content_segments(text: str, name: str | None = None) -> list[str]:
    """Segments to embed: section headings, language lists and the candidate's
    name are left out, their embeddings are close to unrelated skills."""
    name_key = normalize(name or "").strip()
    return [
        s for s in segments(text)
        if not (name_key and normalize(s).strip() == name_key)
        and not _HEADINGS_ONLY.match(normalize(s).strip(" :")) and not _is_language_list(s)
    ]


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
    return {"email": email.group(0) if email else None, "phone": find_phone(text)}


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
         if l.strip() and not EMAIL.search(l) and not find_phone(l) and len(l.split()) <= 5),
        "",
    )
    return {"fullName": name, "email": c["email"], "phone": c["phone"],
            "sections": {k: v for k, v in sections.items() if k != "header" and v}}
