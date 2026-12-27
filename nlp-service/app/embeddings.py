"""Sentence-BERT embeddings (section 3.4), normalized so cosine = dot product.

They are stored with their document as base64 float32 matrices.
"""
import base64

import numpy as np


class Embedder:
    def __init__(self, model_name: str):
        from sentence_transformers import SentenceTransformer

        self.name = model_name
        self.model = SentenceTransformer(model_name)
        dim = getattr(self.model, "get_embedding_dimension", None) or self.model.get_sentence_embedding_dimension
        self.dim = dim()

    def encode(self, texts: list[str]) -> np.ndarray:
        if not texts:
            return np.zeros((0, self.dim), dtype=np.float32)
        return self.model.encode(texts, normalize_embeddings=True, batch_size=32, convert_to_numpy=True).astype(np.float32)


def pack(matrix: np.ndarray) -> str:
    return base64.b64encode(np.ascontiguousarray(matrix, dtype=np.float32).tobytes()).decode("ascii")


def unpack(data: str | None, dim: int) -> np.ndarray:
    if not data:
        return np.zeros((0, dim), dtype=np.float32)
    return np.frombuffer(base64.b64decode(data), dtype=np.float32).reshape(-1, dim)
