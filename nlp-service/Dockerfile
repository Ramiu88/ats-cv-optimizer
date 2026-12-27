FROM python:3.14-slim
WORKDIR /app
ENV PIP_NO_CACHE_DIR=1 PYTHONUNBUFFERED=1 HF_HOME=/models
# CPU-only PyTorch: the CUDA build is several gigabytes and unused here.
RUN pip install torch --index-url https://download.pytorch.org/whl/cpu
COPY requirements.txt .
RUN pip install -r requirements.txt
# Models are downloaded at build time and loaded once at startup.
RUN python -m spacy download fr_core_news_sm && python -m spacy download en_core_web_sm \
 && python -c "from sentence_transformers import SentenceTransformer as S; S('sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2')"
COPY app ./app
RUN useradd --create-home nlp && chown -R nlp /models
USER nlp
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
