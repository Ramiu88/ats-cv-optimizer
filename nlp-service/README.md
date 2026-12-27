# Service NLP (FastAPI)

Indexation des documents, scores de matching (couverture avec seuil θ,
sémantique, hybride), recommandation d’offres et score de lisibilité ATS
(chapitre 3 du rapport). Appelé uniquement par l’API Express.

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements-dev.txt
.venv/bin/python -m spacy download fr_core_news_sm
.venv/bin/python -m spacy download en_core_web_sm
cp .env.example .env
.venv/bin/uvicorn app.main:app --reload --port 8000
.venv/bin/python -m pytest      # tests (modèles réels, ~10 s)
```

Le modèle `paraphrase-multilingual-MiniLM-L12-v2` (~470 Mo) est téléchargé au
premier démarrage. Le référentiel de compétences est lu dans MongoDB (`MONGO_URL`).

| Point d’accès | Rôle |
|---|---|
| `POST /indexer-document` | JSON `{ text, layout?, dates? }` ou multipart `file` (PDF/DOCX) → texte, langue, mise en page, compétences, segments, plongements |
| `POST /analyser-offres` | Fréquence f_k et poids w_k = f_k / N |
| `POST /comparer` | S_comp, S_sém, S et détail par compétence |
| `POST /lisibilite` | Score L sur 100, critères C1–C6, recommandations |
| `POST /recommander` | Offres du catalogue classées par score hybride |
| `POST /recharger-referentiel` | Recharge le référentiel depuis MongoDB |
| `GET /sante` | État du service et des modèles |

## Choix d’implémentation

- **Compétences** : `PhraseMatcher` spaCy sur les variantes du référentiel, comparées
  par lemme et par forme de surface (minuscules, sans accents) ; en cas de
  chevauchement, la correspondance la plus longue est retenue.
- **s_k** : cosinus maximal entre le libellé ou une variante de la compétence et
  les segments du CV.
- **S_sém** : les segments de toutes les offres du poste sont regroupés (éq. 3.5) ;
  les cosinus négatifs comptent pour 0.
- **C2 (une colonne)** : PDF — part des lignes dont les mots forment deux groupes
  de part et d’autre d’une gouttière commune (les dates alignées à droite ne
  comptent pas) ; DOCX — lignes situées dans une ligne de tableau dont deux
  cellules au moins contiennent du texte.
- **C5 (dates)** : fourni par l’API pour un CV de l’éditeur ; estimé à partir des
  intitulés des sections Expérience / Formation pour un fichier importé.
- **C6** : décroissance linéaire jusqu’à 0 à 0 mot et à 1 800 mots.
- α, θ, seuil de recommandation et poids v_j : variables d’environnement
  (`.env.example`), renvoyées et enregistrées avec chaque analyse.
