"""Text and layout extraction (criterion C2)."""
from app.extraction import extract
from tests.conftest import make_docx, make_pdf

LEFT = [f"Développement de la fonctionnalité numéro {i}" for i in range(20)]
RIGHT = [f"Compétence technique {i} avancée" for i in range(20)]


def test_single_column_pdf():
    r = extract(make_pdf(LEFT), "cv.pdf")
    assert "fonctionnalité numéro 3" in r["text"]
    assert r["layout"]["twoColumnLineShare"] == 0


def test_two_column_pdf():
    r = extract(make_pdf(LEFT, RIGHT), "cv.pdf")
    assert r["layout"]["twoColumnLineShare"] == 1
    # An ATS reading line by line mixes the two columns.
    assert "numéro 0 Compétence technique 0" in r["text"].replace("\n", " ")


def test_right_aligned_dates_are_not_columns():
    dates = ["06/2025 – 09/2025" if i % 2 else "" for i in range(20)]
    r = extract(make_pdf(LEFT, dates, right_x=450), "cv.pdf")
    assert r["layout"]["twoColumnLineShare"] == 0


def test_docx_paragraphs_and_table_columns():
    one = extract(make_docx(["Sara Test", "EXPÉRIENCE", "Stagiaire"]), "cv.docx")
    assert one["text"] == "Sara Test\nEXPÉRIENCE\nStagiaire"
    assert one["layout"]["twoColumnLineShare"] == 0
    two = extract(make_docx(["Sara Test"], [["Compétences", "Expérience"], ["Java", "Stagiaire chez ACME"]]), "cv.docx")
    assert two["text"] == "Sara Test\nCompétences\nExpérience\nJava\nStagiaire chez ACME"
    assert two["layout"]["twoColumnLineShare"] == 2 / 3  # 3 visual lines, 2 on two columns


def test_unreadable_files():
    import pytest
    from app.extraction import UnreadableDocument

    with pytest.raises(UnreadableDocument):
        extract(b"not a pdf", "cv.pdf")
    with pytest.raises(UnreadableDocument):
        extract(b"x", "cv.txt")
