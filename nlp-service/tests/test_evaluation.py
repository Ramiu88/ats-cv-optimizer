import pytest

from evaluation import corpus as C
from evaluation.metrics import cohen_kappa, precision_at_k, prf
from evaluation.run import evaluate_extraction, evaluate_matching, main, split

from .conftest import SEED


def test_prf():
    r = prf(6, 2, 4)
    assert (r["P"], r["R"]) == (0.75, 0.6)
    assert r["F1"] == pytest.approx(2 * 0.75 * 0.6 / 1.35)
    assert prf(0, 0, 0)["F1"] == 0


def test_precision_at_5():
    scores = {f"o{i}": 1 - i / 10 for i in range(8)}
    assert precision_at_k(scores, {"o0", "o2", "o4", "o7"}) == pytest.approx(3 / 5)
    # All tied: expected value of a random top 5, whatever the names.
    assert precision_at_k(dict.fromkeys(scores, 0.0), {"o0", "o1"}) == pytest.approx(2 / 8)


def test_kappa():
    assert cohen_kappa([(1, 1), (0, 0)]) == 1
    assert cohen_kappa([(1, 1), (1, 0), (0, 1), (0, 0)]) == 0


def test_extraction_counts_unknown_skills_as_missed():
    r = evaluate_extraction({"cv": ["JAVA", "k8s", "Cobol"]}, {"cv": {"skills": ["java", "docker"]}}, {"cv"}, SEED)
    s = r["scores"]["Ensemble"]
    assert (s["VP"], s["FP"], s["FN"]) == (1, 1, 2)
    assert r["erreurs"][0]["hors référentiel"] == ["cobol"]


def test_split_has_no_overlap():
    names = [f"cv{i}" for i in range(10)]
    dev, test = split(names)
    assert len(dev) == len(test) == 5 and sorted(dev + test) == names


def test_annotation_files(tmp_path):
    for d in ("corpus/cvs", "corpus/offres", "annotations"):
        (tmp_path / d).mkdir(parents=True)
    (tmp_path / "corpus/cvs/cv1.txt").write_text("Développeur Java")
    (tmp_path / "corpus/offres/o1.txt").write_text("Java requis")
    (tmp_path / "corpus/offres/o2.txt").write_text("Comptable")
    run = lambda c: main([c, "--dossier", str(tmp_path)])
    ann = tmp_path / "annotations"
    run("preparer")
    with pytest.raises(SystemExit, match="2 cases"):
        run("accord")
    # Saved by a spreadsheet with commas.
    (ann / C.ANNOTATORS[0]).write_text("offre,cv1.txt\no1.txt,1\no2.txt,1\n")
    (ann / C.ANNOTATORS[1]).write_text("offre;cv1.txt\no1.txt;1\no2.txt;0\n")
    run("preparer")
    run("accord")
    final = ann / C.FINAL
    assert C.read_relevance(final, ["cv1.txt"], ["o1.txt", "o2.txt"]) == ({("cv1.txt", "o1.txt"): 1}, [("cv1.txt", "o2.txt")])
    final.write_text(final.read_text(encoding="utf-8-sig").replace("?", "0"))
    run("accord")  # keeps the decision
    assert C.read_relevance(final, ["cv1.txt"], ["o2.txt"])[0] == {("cv1.txt", "o2.txt"): 0}


def test_matching_uses_the_engine(engine):
    from app.config import settings

    offers = {**{f"java{i}": f"Développeur Java et Spring Boot, projet {i}." for i in range(5)},
              **{f"compta{i}": f"Comptable confirmé pour le bilan {i}." for i in range(5)}}
    cvs = {f"cv{i}": f"Développement Java avec Spring Boot. Stage numéro {i}." for i in range(4)}
    ix = {k: engine.index_text(v) for k, v in {**cvs, **offers}.items()}
    rel = {(c, o): int(o.startswith("java")) for c in cvs for o in offers}
    before = settings.alpha, settings.theta
    r = evaluate_matching(engine, ix, list(cvs), list(offers), rel)
    assert (settings.alpha, settings.theta) == before
    assert r["maximum_atteignable"] == 1
    assert {k: v["precision5"] for k, v in r["methodes"].items()} == pytest.approx(dict.fromkeys(r["methodes"], 1.0))
