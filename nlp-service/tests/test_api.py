"""Endpoints of table 3.4, with the real spaCy and Sentence-BERT models."""
import pytest
from fastapi.testclient import TestClient

from app import main
from tests.conftest import make_pdf

CV = """Sara Test
sara@example.com | +212 600 000 000
EXPÉRIENCE PROFESSIONNELLE
Stagiaire — ACME
06/2025 – 09/2025
• Conception de services web RESTful avec Spring Boot
• Gestion de projets en méthode agile
• Mise en production d’applications dockerisées
FORMATION
Ingénieur — EMSI
2022 – 2025
COMPÉTENCES
Java, SQL, Git, programmation orientée objet"""


@pytest.fixture(scope="module")
def client(engine):
    main.state["engine"] = engine
    with TestClient(main.app) as c:
        yield c


def index(client, text, **kw):
    r = client.post("/indexer-document", json={"text": text, **kw})
    assert r.status_code == 200, r.text
    return r.json()


def test_health(client):
    r = client.get("/sante").json()
    assert r["status"] == "ok" and r["skills"] > 30


def test_index_finds_skills_by_lemma_and_variants(client):
    cv = index(client, CV)
    assert cv["language"] == "fr"
    # "services web RESTful" → API REST, "projets" → "gestion de projet" (lemma)
    for sid in ("java", "springboot", "restapi", "projectmgmt", "agile", "oop", "git", "sql"):
        assert sid in cv["skills"], sid
    assert cv["dates"] == {"dated": 2, "total": 2}
    assert len(cv["segments"]) >= 5 and cv["embeddings"]


def test_longest_match_wins(client):
    doc = index(client, "Expérience en gestion de projet et en programmation orientée objet.")
    assert "projectmgmt" in doc["skills"] and "oop" in doc["skills"]


def test_bilingual_comparison(client):
    cv = index(client, CV)
    o1 = index(client, "Développeur Java. Maîtrise de Spring Boot et Docker. Conception d'API REST. Angular apprécié.")
    o2 = index(client, "We are hiring a Java developer with REST API experience and Docker.")
    reqs = client.post("/analyser-offres", json={"offers": [{"skills": o1["skills"]}, {"skills": o2["skills"]}]}).json()["requirements"]
    w = {r["skillId"]: r["weight"] for r in reqs}
    assert w["java"] == 1 and w["angular"] == 0.5

    r = client.post("/comparer", json={"cv": cv, "offers": [o1, o2], "requirements": reqs}).json()
    s = r["scores"]
    assert r["params"] == {"alpha": 0.6, "theta": 0.6}
    assert s["hybrid"] == pytest.approx(0.6 * s["coverage"] + 0.4 * s["semantic"])
    items = {x["skillId"]: x for x in r["items"]}
    assert items["java"]["status"] == "present"
    assert items["angular"]["status"] == "missing"
    total = sum(x["weight"] for x in r["items"])
    assert s["coverage"] == pytest.approx(sum(x["weight"] * x["m"] for x in r["items"]) / total)
    assert 0 < s["semantic"] < 1


def test_readability(client):
    r = client.post("/lisibilite", json={"text": CV, "dates": {"dated": 2, "total": 2}}).json()
    assert len(r["criteria"]) == 6
    assert r["params"]["weights"]["C1"] == 0.25
    assert r["score"] == pytest.approx(100 * sum(c["weight"] * c["score"] for c in r["criteria"]))


def test_recommend_ranks_and_filters(client):
    cv = index(client, CV)
    java = {"id": "a", **index(client, "Développeur Java Spring Boot, API REST, SQL, Git, méthode agile.")}
    cook = {"id": "b", **index(client, "Chef de cuisine, pâtisserie et gestion des stocks alimentaires.")}
    r = client.post("/recommander", json={"cv": cv, "offers": [cook, java]}).json()
    ids = [x["offerId"] for x in r["items"]]
    assert ids[0] == "a"
    assert "b" not in ids  # below the minimum score
    assert r["params"]["limit"] == 10


def test_import_pdf_file(client):
    pdf = make_pdf(["Sara Test", "sara@example.com", "COMPÉTENCES", "Java, Docker et Kubernetes"])
    r = client.post("/indexer-document", files={"file": ("cv.pdf", pdf, "application/pdf")})
    assert r.status_code == 200, r.text
    d = r.json()
    assert {"java", "docker", "kubernetes"} <= set(d["skills"])
    assert d["layout"]["source"] == "pdf"
    assert d["parsed"]["fullName"] == "Sara Test" and d["parsed"]["email"] == "sara@example.com"
    bad = client.post("/indexer-document", files={"file": ("cv.pdf", b"nope", "application/pdf")})
    assert bad.status_code == 422
