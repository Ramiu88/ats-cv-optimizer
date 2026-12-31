"""Experimental evaluation of the NLP engine (chapter 4, section 5).

    python -m evaluation.run preparer   creates the annotation files
    python -m evaluation.run accord     compares the two annotators
    python -m evaluation.run evaluer    measures and writes the results
"""
import argparse
import json
import platform
import random
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path

from . import corpus as C
from .metrics import cohen_kappa, precision_at_k, prf

HERE = Path(__file__).parent
REFERENTIAL = HERE.parent / "tests" / "seed_skills.json"
ALPHAS = [round(0.1 * i, 1) for i in range(11)]
THETAS = [round(0.5 + 0.05 * i, 2) for i in range(7)]
SEED = 42
REPEATS = 5
METHODS = {"tfidf": "TF-IDF (référence)", "regles": "Règles seules", "semantique": "Sémantique seule", "hybride": "Hybride"}


def mean(xs):
    xs = list(xs)
    return sum(xs) / len(xs) if xs else 0.0


def timed_ms(fn, repeats=REPEATS) -> float:
    fn()  # warm-up, not measured
    start = time.perf_counter()
    for _ in range(repeats):
        fn()
    return (time.perf_counter() - start) * 1000 / repeats


# ---------- extraction (table 4.2) ----------
def skill_lookup(skills):
    from app.text import normalize

    key = lambda s: normalize(s).strip()
    return key, {key(v): s["id"] for s in skills for v in (s["label"], *s.get("variantsFr", []), *s.get("variantsEn", []))}


def evaluate_extraction(annotated: dict[str, list[str]], indexes: dict, cvs: set[str], skills: list[dict]) -> dict:
    """Micro-average over the documents. An annotated skill unknown to the
    repository is a false negative: the engine cannot find it."""
    key, lookup = skill_lookup(skills)
    labels = {s["id"]: s["label"] for s in skills}
    counts = {"CV": [0, 0, 0], "Offres d’emploi": [0, 0, 0]}
    errors = []
    for name, expected in annotated.items():
        ref = {lookup.get(key(s), "?" + key(s)) for s in expected}
        got = set(indexes[name]["skills"])
        c = counts["CV" if name in cvs else "Offres d’emploi"]
        for i, n in enumerate((len(got & ref), len(got - ref), len(ref - got))):
            c[i] += n
        missed = ref - got
        errors.append({
            "document": name,
            "en trop": sorted(labels[s] for s in got - ref),
            "manquées": sorted(labels[s] for s in missed if not s.startswith("?")),
            "hors référentiel": sorted(s[1:] for s in missed if s.startswith("?")),
        })
    total = [sum(x) for x in zip(*counts.values())]
    return {"scores": {**{k: prf(*v) for k, v in counts.items()}, "Ensemble": prf(*total)}, "erreurs": errors}


# ---------- matching (table 4.3) ----------
class Matching:
    """Ranking of the offers for a CV with each method, on stored indexes."""

    def __init__(self, engine, indexes, cvs, offers, relevance):
        from sklearn.feature_extraction.text import TfidfVectorizer

        self.engine, self.indexes, self.cvs, self.offers = engine, indexes, cvs, offers
        self.relevant = {cv: {o for o in offers if relevance[cv, o]} for cv in cvs}
        # One offer at a time: every weight w_k is 1, as in Engine.recommend.
        self.reqs = {o: [{"skillId": s, "freq": 1, "weight": 1.0} for s in indexes[o]["skills"]] for o in offers}
        self.fit_tfidf = lambda: TfidfVectorizer(strip_accents="unicode").fit([indexes[o]["text"] for o in offers])
        self.vectorizer = self.fit_tfidf()
        self.tfidf_offers = self.vectorizer.transform([indexes[o]["text"] for o in offers])
        self.tfidf_cvs = {cv: self.vectorizer.transform([indexes[cv]["text"]]) for cv in cvs}

    def tfidf(self, cv):
        from sklearn.metrics.pairwise import cosine_similarity

        return dict(zip(self.offers, cosine_similarity(self.tfidf_cvs[cv], self.tfidf_offers)[0].tolist()))

    def regles(self, cv):
        """Coverage without the semantic fallback: share of the skills found by the rules."""
        found = set(self.indexes[cv]["skills"])
        return {o: mean(r["skillId"] in found for r in self.reqs[o]) for o in self.offers}

    def semantique(self, cv):
        from app import scoring

        v = self.engine.vectors(self.indexes[cv])
        return {o: scoring.semantic(v, self.engine.vectors(self.indexes[o])) for o in self.offers}

    def hybride(self, cv):
        """The engine itself, with its current α and θ."""
        return {o: self.engine.match(self.indexes[cv], [self.indexes[o]], self.reqs[o])["scores"]["hybrid"] for o in self.offers}

    def p5(self, scores, cv):
        return precision_at_k(scores, self.relevant[cv])

    def tune(self, cvs) -> dict:
        """Precision@5 for every (α, θ); equal results: closest to the initial values."""
        from app import scoring
        from app.config import settings

        sem = {cv: self.semantique(cv) for cv in cvs}
        grid = {}
        for theta in THETAS:
            cov = {}
            for cv in cvs:
                ix, v = self.indexes[cv], self.engine.vectors(self.indexes[cv])
                cov[cv] = {o: scoring.coverage(self.reqs[o], set(ix["skills"]), ix["segments"], v, self.engine.repo, theta)["score"] for o in self.offers}
            for alpha in ALPHAS:
                grid[alpha, theta] = mean(
                    self.p5({o: scoring.hybrid(cov[cv][o], sem[cv][o], alpha) for o in self.offers}, cv) for cv in cvs)
        best = max(grid.values())
        ties = [k for k, v in grid.items() if abs(v - best) < 1e-9]
        alpha, theta = min(ties, key=lambda k: (abs(k[0] - settings.alpha) + abs(k[1] - settings.theta), k))
        return {"alpha": alpha, "theta": theta, "precision": best, "exaequo": len(ties), "grille": grid}


def indexing_times(engine, m: Matching) -> dict:
    from app.rules import content_segments
    from app.text import detect_language

    texts = [m.indexes[d]["text"] for d in (*m.cvs, *m.offers)]

    def rules():
        for t in texts:
            lang = detect_language(t)
            engine.repo.find_skills(engine.pipelines[lang](t), lang)

    def semantic():
        for t in texts:
            engine.embedder.encode(content_segments(t))

    def full():
        for t in texts:
            engine.index_text(t)

    def tfidf():
        m.fit_tfidf().transform(texts)

    fns = {"tfidf": tfidf, "regles": rules, "semantique": semantic, "hybride": full}
    return {k: timed_ms(f, 3) / len(texts) for k, f in fns.items()}


def split(cvs: list[str]) -> tuple[list[str], list[str]]:
    """Half of the CVs to choose α and θ, the other half for the results."""
    shuffled = sorted(cvs)
    random.Random(SEED).shuffle(shuffled)
    half = len(shuffled) // 2
    return sorted(shuffled[:half]), sorted(shuffled[half:])


def evaluate_matching(engine, indexes, cvs, offers, relevance) -> dict:
    from app.config import settings

    m = Matching(engine, indexes, cvs, offers, relevance)
    dev, test = split(cvs)
    tuning = m.tune(dev)
    initial = settings.alpha, settings.theta
    settings.alpha, settings.theta = tuning["alpha"], tuning["theta"]
    try:
        methods = {}
        index_ms = indexing_times(engine, m)
        for key, name in METHODS.items():
            rank = getattr(m, key)
            per_cv = {cv: m.p5(rank(cv), cv) for cv in test}
            methods[name] = {
                "precision5": mean(per_cv.values()),
                "matching_ms": timed_ms(lambda: [rank(cv) for cv in cvs]) / len(cvs),
                "indexation_ms": index_ms[key],
                "par_cv": per_cv,
            }
    finally:
        settings.alpha, settings.theta = initial
    ceiling = mean(min(5, len(m.relevant[cv])) / 5 for cv in test)
    return {"reglage": tuning, "cv_reglage": dev, "cv_resultats": test, "methodes": methods, "maximum_atteignable": ceiling,
            "pertinentes_par_cv": {cv: len(m.relevant[cv]) for cv in cvs}}


# ---------- report ----------
def machine() -> str:
    cpu = platform.processor()
    if sys.platform == "darwin":
        cpu = subprocess.run(["sysctl", "-n", "machdep.cpu.brand_string"], capture_output=True, text=True).stdout.strip() or cpu
    return f"{cpu}, {platform.system()} {platform.release()}, Python {platform.python_version()}"


def num(x, d=2):
    return f"{x:.{d}f}".replace(".", ",")


def render(r: dict) -> str:
    c = r["corpus"]
    out = ["# Résultats de l’évaluation", "", f"Mesuré le {r['date']} sur : {r['machine']}.", "",
           f"Corpus : {c['offres']} offres ({c['offres_fr']} FR / {c['offres_en']} EN), {c['cvs']} CV, "
           f"{c['couples']} couples annotés, {c['documents_competences']} documents annotés pour l’extraction.", ""]
    if r.get("annotateur_unique"):
        out += [f"**Annotation par un seul annotateur : {r['annotateur_unique']}.** Aucun accord inter-annotateurs n’est mesuré.", ""]
    if r.get("accord") is not None:
        out += [f"Accord entre annotateurs : {num(100 * r['accord']['brut'], 1)} %, kappa de Cohen = {num(r['accord']['kappa'])}.", ""]
    if e := r.get("extraction"):
        out += ["## Table 4.2 – Extraction des compétences", "", "| Documents | Précision | Rappel | F1 | VP | FP | FN |", "|---|---|---|---|---|---|---|"]
        out += [f"| {k} | {num(v['P'])} | {num(v['R'])} | {num(v['F1'])} | {v['VP']} | {v['FP']} | {v['FN']} |" for k, v in e["scores"].items()]
        out += ["", "### Erreurs par document", ""]
        for x in e["erreurs"]:
            parts = [f"{k} : {', '.join(x[k])}" for k in ("en trop", "manquées", "hors référentiel") if x[k]]
            out.append(f"- `{x['document']}` — {' ; '.join(parts) or 'aucune erreur'}")
        out.append("")
    if m := r.get("matching"):
        t = m["reglage"]
        out += ["## Section 5.5 – Paramètres", "",
                f"α = {num(t['alpha'], 1)} et θ = {num(t['theta'])} (Précision@5 = {num(t['precision'])} sur {len(m['cv_reglage'])} CV de réglage ; "
                f"{t['exaequo']} couple(s) à égalité, le plus proche des valeurs initiales est retenu).", "",
                "## Table 4.3 – Comparaison des approches", "",
                f"Mesurée sur les {len(m['cv_resultats'])} CV qui n’ont pas servi au réglage. "
                f"Précision@5 maximale atteignable sur ces CV : {num(m['maximum_atteignable'])}.", "",
                "| Méthode | Précision@5 | Matching par CV (ms) | Indexation par document (ms) |", "|---|---|---|---|"]
        out += [f"| {k} | {num(v['precision5'])} | {num(v['matching_ms'])} | {num(v['indexation_ms'])} |" for k, v in m["methodes"].items()]
        out += ["", "### Précision@5 par CV", "", "| CV | Offres pertinentes | " + " | ".join(m["methodes"]) + " |", "|---|---|" + "---|" * len(m["methodes"])]
        out += [f"| `{cv}` | {m['pertinentes_par_cv'][cv]} | " + " | ".join(num(v["par_cv"][cv]) for v in m["methodes"].values()) + " |" for cv in m["cv_resultats"]]
        out += ["", "### Sensibilité à α et θ (CV de réglage)", "", "| α \\ θ | " + " | ".join(num(t_) for t_ in THETAS) + " |", "|---|" + "---|" * len(THETAS)]
        out += [f"| {num(a, 1)} | " + " | ".join(num(t["grille"][a, th]) for th in THETAS) + " |" for a in ALPHAS]
        out.append("")
    return "\n".join(out)


# ---------- commands ----------
def cmd_preparer(base, cvs, offers):
    C.prepare(base / "annotations", list(cvs), list(offers))
    print(f"{len(cvs)} CV, {len(offers)} offres : fichiers à remplir dans {base / 'annotations'}")
    for name in C.personal_data({**cvs, **offers}):
        print(f"Attention : {name} contient un e-mail ou un téléphone, à anonymiser.")


def single_annotator(ann, cvs, offers):
    """Exploratory mode: the first annotator's file is the reference, no agreement."""
    values, todo = C.read_relevance(ann / C.ANNOTATORS[0], list(cvs), list(offers))
    if todo or not values:
        raise C.CorpusError(f"{C.ANNOTATORS[0]} : {len(todo)} cases à remplir")
    return values


def agreement(ann, cvs, offers):
    read = [C.read_relevance(ann / n, list(cvs), list(offers)) for n in C.ANNOTATORS]
    for name, (_, todo) in zip(C.ANNOTATORS, read):
        if todo:
            raise C.CorpusError(f"{name} : {len(todo)} cases à remplir")
    a, b = read[0][0], read[1][0]
    if not a:
        raise C.CorpusError("le corpus est vide")
    pairs = [(a[k], b[k]) for k in a]
    return a, b, {"brut": mean(x == y for x, y in pairs), "kappa": cohen_kappa(pairs)}


def cmd_accord(base, cvs, offers):
    ann = base / "annotations"
    a, b, agr = agreement(ann, cvs, offers)
    decided, _ = C.read_relevance(ann / C.FINAL, list(cvs), list(offers))
    final = {k: str(a[k]) if a[k] == b[k] else str(decided.get(k, "?")) for k in a}
    C.write_table(ann / C.FINAL, "offre", list(cvs), {o: {cv: final[cv, o] for cv in cvs} for o in offers})
    open_ = [k for k, v in final.items() if v == "?"]
    print(f"Accord : {100 * agr['brut']:.1f} %, kappa = {agr['kappa']:.2f}. Désaccords à trancher : {len(open_)}")
    for cv, o in open_:
        print(f"  {cv} / {o}")
    if open_:
        print(f"Remplacez chaque « ? » par 0 ou 1 dans {ann / C.FINAL}")


def cmd_evaluer(base, cvs, offers, referential, single=None):
    ann = base / "annotations"
    names = [*cvs, *offers]
    annotated = C.read_skills(ann / C.SKILLS, names)
    todo, relevance, agr = [], None, None
    if not annotated:
        todo.append("extraction : aucun document annoté dans competences.csv")
    try:
        if single:
            final = single_annotator(ann, cvs, offers)
        else:
            a, b, agr = agreement(ann, cvs, offers)
            final, missing = C.read_relevance(ann / C.FINAL, list(cvs), list(offers))
            if missing or any(a[k] == b[k] != final[k] for k in a):
                raise C.CorpusError(f"{C.FINAL} incomplet ou périmé : relancez « accord » et tranchez les désaccords")
        if len(cvs) < 4 or len(offers) < 6:
            raise C.CorpusError("il faut au moins 4 CV et 6 offres")
        relevance = final
    except C.CorpusError as exc:
        agr = None
        todo.append(f"matching : {exc}")
    if not annotated and relevance is None:
        raise C.CorpusError("rien à mesurer.\n  " + "\n  ".join(todo))

    from app.engine import Engine
    from app.rules import parse_profile

    skills = json.loads(Path(referential).read_text(encoding="utf-8"))
    engine = Engine()
    engine.repo.load(skills)
    # As in the platform, the name found in an imported CV is not embedded.
    indexes = {n: engine.index_text(d["text"], layout=d["layout"], name=parse_profile(d["text"])["fullName"]) for n, d in cvs.items()}
    indexes |= {n: engine.index_text(d["text"], layout=d["layout"]) for n, d in offers.items()}
    en = sum(indexes[o]["language"] == "en" for o in offers)
    r = {
        "date": datetime.now().strftime("%d/%m/%Y"), "machine": machine(), "accord": agr, "annotateur_unique": single,
        "corpus": {"offres": len(offers), "offres_fr": len(offers) - en, "offres_en": en, "cvs": len(cvs),
                   "couples": len(relevance or {}), "documents_competences": len(annotated)},
        "extraction": evaluate_extraction(annotated, indexes, set(cvs), skills) if annotated else None,
        "matching": evaluate_matching(engine, indexes, list(cvs), list(offers), relevance) if relevance else None,
    }
    text = render(r)
    if todo:
        text += "\n## Non mesuré\n\n" + "\n".join(f"- {t}" for t in todo) + "\n"
    if r["matching"]:
        g = r["matching"]["reglage"]
        g["grille"] = [{"alpha": a, "theta": t, "precision5": v} for (a, t), v in g["grille"].items()]
    out = base / "resultats"
    out.mkdir(exist_ok=True)
    (out / "resultats.md").write_text(text, encoding="utf-8")
    (out / "resultats.json").write_text(json.dumps(r, ensure_ascii=False, indent=1), encoding="utf-8")
    print(text)
    print(f"Écrit dans {out}")


def main(argv=None):
    p = argparse.ArgumentParser(description="Évaluation expérimentale du moteur NLP")
    p.add_argument("commande", choices=["preparer", "accord", "evaluer"])
    p.add_argument("--dossier", type=Path, default=HERE, help="dossier contenant corpus/ et annotations/")
    p.add_argument("--referentiel", type=Path, default=REFERENTIAL)
    p.add_argument("--annotateur-unique", metavar="QUI", help="utilise seulement pertinence_annotateur1.csv et l’indique dans les résultats")
    a = p.parse_args(argv)
    try:
        cvs = C.load_documents(a.dossier / "corpus" / "cvs")
        offers = C.load_documents(a.dossier / "corpus" / "offres")
        if both := set(cvs) & set(offers):
            raise C.CorpusError(f"même nom de fichier pour un CV et une offre : {', '.join(sorted(both))}")
        if not cvs or not offers:
            raise C.CorpusError(f"ajoutez des CV et des offres dans {a.dossier / 'corpus'}")
        if a.commande == "preparer":
            cmd_preparer(a.dossier, cvs, offers)
        elif a.commande == "accord":
            cmd_accord(a.dossier, cvs, offers)
        else:
            cmd_evaluer(a.dossier, cvs, offers, a.referentiel, a.annotateur_unique)
    except C.CorpusError as exc:
        sys.exit(f"Erreur : {exc}")


if __name__ == "__main__":
    main()
