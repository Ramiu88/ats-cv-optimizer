"""Preprocessing (section 3.2): normalization, language, segmentation."""
import re
import unicodedata

_FR = set("le la les des du une et est pour dans avec sur par au aux nous vous ses son leur qui que en de".split())
_EN = set("the and is for with on by to of in we you our their who that this are as an".split())
_BULLETS = "•▪◦●■►✓-–—*"


def strip_accents(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn")


def normalize(s: str) -> str:
    """Lowercase, no accents; keeps the characters of technology names (C#, Node.js, C++)."""
    s = strip_accents((s or "").lower())
    s = re.sub(r"[^\w\s#+./@-]", " ", s)
    return re.sub(r"[ \t]+", " ", s)


def detect_language(text: str) -> str:
    words = re.findall(r"[a-zàâçéèêëîïôûùüÿœ]+", (text or "").lower())
    fr = sum(w in _FR for w in words)
    en = sum(w in _EN for w in words)
    return "en" if en > fr else "fr"


def word_count(text: str) -> int:
    return len((text or "").split())


def segments(text: str) -> list[str]:
    """One sentence or one bullet per segment (section 3.4)."""
    out = []
    for line in (text or "").splitlines():
        line = line.strip().lstrip(_BULLETS).strip()
        for part in re.split(r"(?<=[.!?;])\s+|\s+[•▪◦●]\s+", line):
            part = part.strip()
            if len(re.findall(r"\w{2,}", part)) >= 2:
                out.append(part)
    return out
