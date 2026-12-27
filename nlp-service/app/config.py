"""Service configuration (environment variables, see .env.example).

The scoring parameters live here so they can be tuned without touching the
code (section 7.2 of chapter 3 of the report); their values are returned and
stored with every analysis.
"""
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    mongo_url: str = "mongodb://localhost:27017/ats-cv-optimizer"
    embedding_model: str = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
    spacy_fr: str = "fr_core_news_sm"
    spacy_en: str = "en_core_web_sm"

    alpha: float = 0.6  # S = α S_comp + (1 − α) S_sém
    theta: float = 0.6  # minimum similarity for a "probably covered" skill
    recommendation_min_score: float = 0.3
    recommendation_limit: int = 10
    # Weights v_j of the ATS readability criteria (they sum to 1).
    w_c1: float = 0.25
    w_c2: float = 0.25
    w_c3: float = 0.20
    w_c4: float = 0.10
    w_c5: float = 0.10
    w_c6: float = 0.10

    max_upload_bytes: int = 5 * 1024 * 1024

    @property
    def readability_weights(self) -> dict[str, float]:
        return {"C1": self.w_c1, "C2": self.w_c2, "C3": self.w_c3, "C4": self.w_c4, "C5": self.w_c5, "C6": self.w_c6}


settings = Settings()
