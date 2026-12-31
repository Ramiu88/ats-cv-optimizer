"""Formulas of chapter 3, without the models."""
import numpy as np
import pytest

from app import rules, scoring

WEIGHTS = {"C1": 0.25, "C2": 0.25, "C3": 0.2, "C4": 0.1, "C5": 0.1, "C6": 0.1}


class FakeRepo:
    def __init__(self, sims):
        self.sims = sims

    def similarity(self, skill_id, _vectors):
        return self.sims.get(skill_id, 0.0), 0


def test_requirements_weights():
    reqs = scoring.requirements([["java", "docker"], ["java"], ["java", "angular", "java"]])
    assert reqs[0] == {"skillId": "java", "freq": 3, "weight": 1.0}
    assert {r["skillId"]: r["weight"] for r in reqs}["docker"] == pytest.approx(1 / 3)


def test_coverage_matches_report_example():
    """Table 3.2: N = 10 offers, θ = 0.6 → S_comp ≈ 0.71, S ≈ 0.70."""
    reqs = [
        {"skillId": "java", "freq": 10, "weight": 1.0},
        {"skillId": "springboot", "freq": 8, "weight": 0.8},
        {"skillId": "docker", "freq": 6, "weight": 0.6},
        {"skillId": "restapi", "freq": 5, "weight": 0.5},
        {"skillId": "angular", "freq": 2, "weight": 0.2},
    ]
    repo = FakeRepo({"docker": 0.42, "restapi": 0.81, "angular": 0.30})
    r = scoring.coverage(reqs, {"java", "springboot"}, ["J’ai conçu des services web"], np.zeros((1, 3)), repo, theta=0.6)
    status = {x["skillId"]: (x["status"], x["m"]) for x in r["items"]}
    assert status["docker"] == ("missing", 0.0)
    assert status["restapi"] == ("probable", 0.81)
    assert r["score"] == pytest.approx(2.205 / 3.1)
    assert scoring.hybrid(r["score"], 0.68, 0.6) == pytest.approx(0.6 * 2.205 / 3.1 + 0.4 * 0.68)
    assert round(100 * scoring.hybrid(r["score"], 0.68, 0.6)) == 70


def test_semantic_is_mean_of_best_matches():
    cv = np.array([[1, 0], [0, 1]], dtype=np.float32)
    offers = np.array([[1, 0], [0.6, 0.8], [-1, 0]], dtype=np.float32)
    # best cosines: 1, 0.8, 0 (negative clipped)
    assert scoring.semantic(cv, offers) == pytest.approx((1 + 0.8 + 0) / 3)
    assert scoring.semantic(cv, np.zeros((0, 2))) == 0


CV = """Sara Test
sara@example.com | +212 600 000 000
EXPÉRIENCE PROFESSIONNELLE
Stagiaire — ACME
06/2025 – 09/2025
• Développement d’une API
Développeuse — Beta
• Maintenance
FORMATION
Ingénieur — EMSI
2022 – 2025
COMPÉTENCES
Java, SQL
"""


def test_sections_contacts_and_dates():
    sections = rules.split_sections(CV)
    assert {"experience", "formation", "competences"} <= sections.keys()
    assert rules.contacts(CV) == {"email": "sara@example.com", "phone": "+212 600 000 000"}
    assert rules.date_stats(sections) == {"dated": 2, "total": 3}
    parsed = rules.parse_profile(CV)
    assert parsed["fullName"] == "Sara Test"


def test_readability_criteria_and_weighted_sum():
    r = scoring.readability(CV, {"twoColumnLineShare": 0.5}, None, WEIGHTS)
    c = {x["id"]: x["score"] for x in r["criteria"]}
    assert c["C1"] == 0  # fewer than 50 words
    assert c["C2"] == 0.5
    assert c["C3"] == 1
    assert c["C4"] == 1
    assert c["C6"] == pytest.approx(rules_words(CV) / 300)
    assert r["score"] == pytest.approx(100 * sum(WEIGHTS[k] * v for k, v in c.items()))
    assert [x["criterion"] for x in r["recommendations"]][0] == "C1"
    assert all(x["criterion"] != "C3" for x in r["recommendations"])


def rules_words(text):
    return len(text.split())


def test_c1_counts_undecodable_glyphs():
    text = " ".join(["mot"] * 60) + " (cid:12)" * 20 + " \ue001" * 10
    r = scoring.readability(text, None, None, WEIGHTS)
    c1 = next(x for x in r["criteria"] if x["id"] == "C1")
    assert c1["score"] == pytest.approx(180 / (180 + 20 + 10))


@pytest.mark.parametrize("words, expected", [(150, 0.5), (300, 1), (900, 1), (1350, 0.5), (2000, 0)])
def test_c6_length(words, expected):
    assert scoring._length_score(words) == pytest.approx(expected)


@pytest.mark.parametrize("text, phone", [
    ("Développeur, 09/2024 - 12/2026", None),
    ("2020 - 2025", None),
    ("01.09.2024 - 30.06.2025", None),
    ("2024-09 - 2025-06", None),
    ("06 12 34 56 78", "06 12 34 56 78"),
    ("09/2024 - 12/2026\nTél. +212 600 000 000", "+212 600 000 000"),
    ("0612345678 | Tanger", "0612345678"),
])
def test_dates_are_not_phone_numbers(text, phone):
    assert rules.find_phone(text) == phone


def test_headings_and_language_lists_are_not_embedded():
    text = """Expérience professionnelle
Compétences Expérience professionnelle
Français, anglais
Français : courant | Anglais : professionnel
Docker, Kubernetes, Helm
Data Engineer
Rédaction de documentation en anglais"""
    assert rules.content_segments(text) == ["Docker, Kubernetes, Helm", "Data Engineer", "Rédaction de documentation en anglais"]


def test_language_line_does_not_cover_skills(engine):
    ix = engine.index_text("Administration de serveurs Linux\nFrançais, anglais")
    r = engine.match(ix, [ix], [{"skillId": "java", "freq": 1, "weight": 1.0}])
    assert r["items"][0]["status"] == "missing"


def test_candidate_name_is_not_embedded():
    cv = "Marwane Amal\nDéveloppeur Python\nMarwane Amal a dirigé un projet"
    assert rules.content_segments(cv, "MARWANE AMAL") == ["Développeur Python", "Marwane Amal a dirigé un projet"]
    assert "Marwane Amal" in rules.content_segments(cv)  # no name given: an offer
