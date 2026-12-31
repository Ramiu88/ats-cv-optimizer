"""NLP service (FastAPI), called only by the Express API (table 3.4)."""
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from pydantic import BaseModel, Field

from . import rules, scoring
from .config import settings
from .extraction import UnreadableDocument, extract

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
log = logging.getLogger("nlp")
state: dict = {}


def load_referential():
    try:
        state["engine"].repo.load_from_mongo(settings.mongo_url)
    except Exception as exc:  # the API retries through /recharger-referentiel
        log.warning("Référentiel non chargé depuis MongoDB (%s)", exc)


@asynccontextmanager
async def lifespan(app: FastAPI):
    if "engine" not in state:  # tests inject their own engine
        from .engine import Engine

        state["engine"] = Engine()
        load_referential()
    yield


app = FastAPI(title="ATS CV Optimizer – service NLP", version="1.0.0", lifespan=lifespan)


def engine():
    return state["engine"]


# ---------- request bodies ----------
class Layout(BaseModel):
    twoColumnLineShare: float = Field(0.0, ge=0, le=1)


class Dates(BaseModel):
    dated: int = Field(ge=0)
    total: int = Field(ge=0)


class TextDocument(BaseModel):
    text: str = Field(max_length=200_000)
    layout: Layout | None = None
    dates: Dates | None = None
    name: str | None = Field(None, max_length=200)  # candidate, for a CV


class Indexed(BaseModel):
    text: str = ""
    skills: list[str] = []
    segments: list[str] = []
    embeddings: str | None = None


class IndexedOffer(Indexed):
    id: str


class Requirement(BaseModel):
    skillId: str
    freq: int = Field(ge=1)
    weight: float = Field(gt=0, le=1)


class OfferSkills(BaseModel):
    skills: list[str]


class AnalyzeOffersBody(BaseModel):
    offers: list[OfferSkills] = Field(min_length=1)


class CompareBody(BaseModel):
    cv: Indexed
    offers: list[Indexed] = Field(min_length=1)
    requirements: list[Requirement]


class RecommendBody(BaseModel):
    cv: Indexed
    offers: list[IndexedOffer]


def match_params():
    return {"alpha": settings.alpha, "theta": settings.theta}


# ---------- endpoints ----------
@app.get("/sante")
def health():
    e = engine()
    ref = e.repo.current
    return {
        "status": "ok", "engine": "nlp-service",
        "models": {"spacy": [p.meta["name"] for p in e.pipelines.values()], "embeddings": e.embedder.name},
        "skills": len(ref.skills), "referentialLoadedAt": ref.loaded_at,
    }


@app.post("/recharger-referentiel")
def reload_referential():
    ref = engine().repo.load_from_mongo(settings.mongo_url)
    return {"skills": len(ref.skills), "referentialLoadedAt": ref.loaded_at}


@app.post("/indexer-document")
async def index_document(request: Request):
    """JSON {text, layout?, dates?} for a CV written in the editor or an offer;
    multipart `file` (PDF or DOCX) for an imported CV."""
    if request.headers.get("content-type", "").startswith("multipart/form-data"):
        form = await request.form()
        file = form.get("file")
        if file is None or not hasattr(file, "read"):
            raise HTTPException(400, "Champ « file » manquant.")
        data = await file.read()
        if len(data) > settings.max_upload_bytes:
            raise HTTPException(413, "Fichier trop volumineux.")
        try:
            extracted = extract(data, file.filename or "")
        except UnreadableDocument as exc:
            raise HTTPException(422, str(exc)) from exc
        parsed = rules.parse_profile(extracted["text"])
        index = engine().index_text(extracted["text"], layout=extracted["layout"], name=parsed["fullName"])
        return {**index, "parsed": parsed}
    body = TextDocument.model_validate(await request.json())
    return engine().index_text(
        body.text,
        layout=body.layout.model_dump() if body.layout else None,
        dates=body.dates.model_dump() if body.dates else None,
        name=body.name,
    )


@app.post("/analyser-offres")
def analyze_offers(body: AnalyzeOffersBody):
    return {"requirements": scoring.requirements([o.skills for o in body.offers])}


@app.post("/comparer")
def compare(body: CompareBody):
    r = engine().match(body.cv.model_dump(), [o.model_dump() for o in body.offers], [q.model_dump() for q in body.requirements])
    return {**r, "params": match_params()}


@app.post("/lisibilite")
def readability(body: TextDocument):
    r = scoring.readability(
        body.text,
        body.layout.model_dump() if body.layout else None,
        body.dates.model_dump() if body.dates else None,
        settings.readability_weights,
    )
    return {**r, "params": {"weights": settings.readability_weights}}


@app.post("/recommander")
def recommend(body: RecommendBody):
    items = engine().recommend(body.cv.model_dump(), [o.model_dump() for o in body.offers])
    return {
        "items": items,
        "params": {**match_params(), "minScore": settings.recommendation_min_score, "limit": settings.recommendation_limit},
    }
