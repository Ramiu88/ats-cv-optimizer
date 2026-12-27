import io
import json
from pathlib import Path

import pytest

SEED = json.loads((Path(__file__).parent / "seed_skills.json").read_text())


@pytest.fixture(scope="session")
def engine():
    """The real engine (spaCy + Sentence-BERT), loaded once for the session."""
    from app.engine import Engine

    e = Engine()
    e.repo.load(SEED)
    return e


def make_pdf(lines_left, lines_right=None, right_x=330):
    """A one-page PDF: one column, or two when lines_right is given."""
    from reportlab.lib.pagesizes import A4
    from reportlab.pdfgen import canvas

    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    y = 800
    for i, left in enumerate(lines_left):
        c.drawString(50, y, left)
        if lines_right and i < len(lines_right):
            c.drawString(right_x, y, lines_right[i])
        y -= 16
    c.save()
    return buf.getvalue()


def make_docx(paragraphs, table_rows=None):
    from docx import Document

    d = Document()
    for p in paragraphs:
        d.add_paragraph(p)
    if table_rows:
        t = d.add_table(rows=0, cols=len(table_rows[0]))
        for row in table_rows:
            cells = t.add_row().cells
            for cell, text in zip(cells, row):
                cell.text = text
    buf = io.BytesIO()
    d.save(buf)
    return buf.getvalue()
