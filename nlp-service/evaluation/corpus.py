"""Corpus and annotation files. Existing annotations are never erased."""
import csv
import io
import re
from pathlib import Path

from app.extraction import extract
from app.rules import DATE, EMAIL, PHONE
from app.text import normalize

EXTENSIONS = {".txt", ".pdf", ".docx"}
ANNOTATORS = ("pertinence_annotateur1.csv", "pertinence_annotateur2.csv")
FINAL = "pertinence_finale.csv"
SKILLS = "competences.csv"


class CorpusError(Exception):
    pass


def load_documents(folder: Path) -> dict[str, dict]:
    """File name -> {text, layout}, read like the platform reads an import."""
    docs = {}
    for path in sorted(folder.glob("*")):
        if path.name.startswith((".", "~$")):
            continue
        if path.suffix.lower() not in EXTENSIONS:
            raise CorpusError(f"{path.name} : formats acceptés .txt, .pdf, .docx")
        if path.suffix.lower() == ".txt":
            doc = {"text": decode(path.read_bytes()), "layout": None}
        else:
            doc = extract(path.read_bytes(), path.name)
        if not doc["text"].strip():
            raise CorpusError(f"{path.name} : aucun texte extrait")
        docs[path.name] = doc
    return docs


def personal_data(docs: dict[str, dict]) -> list[str]:
    return [name for name, d in docs.items() if EMAIL.search(normalize(d["text"])) or PHONE.search(DATE.sub("x", d["text"]))]


def decode(data: bytes) -> str:
    try:
        return data.decode("utf-8-sig")
    except UnicodeDecodeError:
        return data.decode("cp1252")


def read_table(path: Path) -> tuple[list[str], dict[str, dict[str, str]]]:
    """Columns (without the first) and rows by document. Accepts ; or , since
    spreadsheets may change the separator when saving."""
    if not path.exists():
        return [], {}
    text = decode(path.read_bytes())
    header = text.splitlines()[0] if text else ""
    rows = list(csv.reader(io.StringIO(text), delimiter=";" if ";" in header else ","))
    if not rows:
        return [], {}
    cols = rows[0][1:]
    return cols, {r[0]: {c: (r[i + 1].strip() if i + 1 < len(r) else "") for i, c in enumerate(cols)} for r in rows[1:] if r and r[0]}


def write_table(path: Path, first: str, cols: list[str], rows: dict[str, dict[str, str]]):
    with path.open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow([first, *cols])
        for name, row in rows.items():
            w.writerow([name, *(row.get(c, "") for c in cols)])


def prepare(annotations: Path, cvs: list[str], offers: list[str]):
    """Creates the files to fill in, or adds the new documents to them."""
    for name in ANNOTATORS:
        cols, rows = read_table(annotations / name)
        all_cols = list(dict.fromkeys([*cols, *cvs]))
        merged = {o: rows.get(o, {}) for o in dict.fromkeys([*rows, *offers])}
        write_table(annotations / name, "offre", all_cols, merged)
    cols, rows = read_table(annotations / SKILLS)
    merged = {d: rows.get(d, {}) for d in dict.fromkeys([*rows, *cvs, *offers])}
    write_table(annotations / SKILLS, "document", ["competences"], merged)


def read_relevance(path: Path, cvs: list[str], offers: list[str]) -> tuple[dict, list]:
    """{(cv, offer): 0 | 1} and the pairs left to fill in."""
    _, rows = read_table(path)
    values, todo = {}, []
    for cv in cvs:
        for offer in offers:
            v = rows.get(offer, {}).get(cv, "")
            if v in ("0", "1"):
                values[cv, offer] = int(v)
            elif v in ("", "?"):
                todo.append((cv, offer))
            else:
                raise CorpusError(f"{path.name} : valeur « {v} » pour {cv} / {offer} (attendu : 0 ou 1)")
    return values, todo


def read_skills(path: Path, names: list[str]) -> dict[str, list[str]]:
    """Annotated documents only: an empty cell means « not annotated »."""
    _, rows = read_table(path)
    out = {}
    for name in names:
        cell = rows.get(name, {}).get("competences", "")
        if cell:
            out[name] = [] if normalize(cell).strip() == "aucune" else [s.strip() for s in re.split(r"[,|;\n]", cell) if s.strip()]
    return out
