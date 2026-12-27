"""Text and layout extraction from PDF (pdfplumber) and DOCX (python-docx).

The raw text is kept as extracted, since it is what the ATS view shows; the
word positions give the share of lines laid out on two columns (criterion C2).
"""
import io
import re
from collections import defaultdict

import pdfplumber
from docx import Document
from docx.table import Table
from docx.text.paragraph import Paragraph

from .rules import DATE
from .text import normalize

LINE_TOLERANCE = 3  # points: words whose tops differ less are on the same line
MIN_GUTTER = 15  # points of white space between two columns
_ONLY_DATES = re.compile(r"^[\d/\s.–—-]*$|^(\s*(present|aujourd.hui|now|actuel)\s*)$")


class UnreadableDocument(ValueError):
    pass


def _lines(words):
    """Groups pdfplumber words into lines, each sorted left to right."""
    lines = []
    for w in sorted(words, key=lambda w: (round(w["top"]), w["x0"])):
        if lines and abs(lines[-1][0]["top"] - w["top"]) <= LINE_TOLERANCE:
            lines[-1].append(w)
        else:
            lines.append([w])
    return [sorted(l, key=lambda w: w["x0"]) for l in lines]


def _is_date_group(words) -> bool:
    text = normalize(" ".join(w["text"] for w in words))
    return bool(_ONLY_DATES.match(DATE.sub("", text)))


def two_column_lines(lines, page_width: float) -> int:
    """Lines whose words form two distinct x-groups along a common gutter.

    For every candidate gutter position, counts the lines that have words on
    both sides and only white space (at least MIN_GUTTER wide) across it; the
    best position is the page's column gutter. Right-aligned dates are not
    columns, so groups made only of dates are ignored.
    """
    best = 0
    for x in range(int(page_width * 0.15), int(page_width * 0.85), 4):
        count = 0
        for line in lines:
            left = [w for w in line if w["x1"] <= x]
            right = [w for w in line if w["x0"] >= x]
            if not left or not right or len(left) + len(right) != len(line):
                continue
            if right[0]["x0"] - left[-1]["x1"] < MIN_GUTTER:
                continue
            if _is_date_group(left) or _is_date_group(right):
                continue
            count += 1
        best = max(best, count)
    return best


def extract_pdf(data: bytes) -> dict:
    try:
        pdf = pdfplumber.open(io.BytesIO(data))
    except Exception as exc:  # corrupt or encrypted file
        raise UnreadableDocument("Ce fichier PDF ne peut pas être ouvert.") from exc
    texts, total_lines, two_col = [], 0, 0
    with pdf:
        for page in pdf.pages:
            texts.append(page.extract_text() or "")
            lines = _lines(page.extract_words(keep_blank_chars=False, use_text_flow=False))
            total_lines += len(lines)
            two_col += two_column_lines(lines, float(page.width))
    return {
        "text": "\n".join(texts).strip(),
        "layout": {"twoColumnLineShare": two_col / total_lines if total_lines else 0.0, "lines": total_lines, "source": "pdf"},
    }


def extract_docx(data: bytes) -> dict:
    try:
        doc = Document(io.BytesIO(data))
    except Exception as exc:
        raise UnreadableDocument("Ce fichier DOCX ne peut pas être ouvert.") from exc
    lines: list[str] = []
    # Visual lines: a table row is as tall as its longest cell.
    visual = two_col = 0
    # Body order: paragraphs and tables as they appear. A table row with text
    # in two cells or more is a column layout (common in Word CV templates).
    for child in doc.element.body.iterchildren():
        if child.tag.endswith("}p"):
            t = Paragraph(child, doc).text.strip()
            if t:
                lines.append(t)
                visual += 1
        elif child.tag.endswith("}tbl"):
            for row in Table(child, doc).rows:
                cells = []
                for cell in row.cells:
                    if cells and cell._tc is cells[-1][0]:
                        continue  # merged cell repeated by python-docx
                    cells.append((cell._tc, [p.text.strip() for p in cell.paragraphs if p.text.strip()]))
                filled = [c for _, c in cells if c]
                row_lines = [l for c in filled for l in c]
                lines.extend(row_lines)
                height = max((len(c) for c in filled), default=0)
                visual += height
                if len(filled) >= 2:
                    two_col += height
    return {
        "text": "\n".join(lines),
        "layout": {"twoColumnLineShare": two_col / visual if visual else 0.0, "lines": visual, "source": "docx"},
    }


def extract(data: bytes, filename: str) -> dict:
    name = filename.lower()
    if name.endswith(".pdf"):
        return extract_pdf(data)
    if name.endswith(".docx"):
        return extract_docx(data)
    raise UnreadableDocument("Formats acceptés : PDF ou DOCX.")
