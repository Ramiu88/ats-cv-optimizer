# Résultats de l’évaluation

Mesuré le 31/12/2026 sur : Apple M2, Darwin 25.6.0, Python 3.14.6.

Corpus : 20 offres (10 FR / 10 EN), 8 CV, 160 couples annotés, 18 documents annotés pour l’extraction.

**Annotation par un seul annotateur : Claude (IA), à valider par l’équipe.** Aucun accord inter-annotateurs n’est mesuré.

## Table 4.2 – Extraction des compétences

| Documents | Précision | Rappel | F1 | VP | FP | FN |
|---|---|---|---|---|---|---|
| CV | 0,98 | 0,79 | 0,88 | 105 | 2 | 28 |
| Offres d’emploi | 0,90 | 0,68 | 0,77 | 96 | 11 | 46 |
| Ensemble | 0,94 | 0,73 | 0,82 | 201 | 13 | 74 |

### Erreurs par document

- `cv01_java_fr.docx` — manquées : Agile / Scrum, Microservices, SQL
- `cv02_java_en.txt` — en trop : Communication ; manquées : Agile / Scrum, CI/CD, SQL
- `cv03_front_fr.pdf` — manquées : Responsive design
- `cv04_fullstack_en.txt` — manquées : API REST, CI/CD, Modélisation de données, Responsive design
- `cv05_data_analyst_fr.txt` — manquées : Analyse de données, Communication ; hors référentiel : statistiques
- `cv06_data_engineer_en.docx` — manquées : Analyse de données, ETL, Modélisation de données ; hors référentiel : airflow, bigquery
- `cv07_devops_fr.pdf` — en trop : Git ; manquées : CI/CD, Réseaux informatiques ; hors référentiel : gitlab ci, helm, infrastructure as code
- `cv08_network_en.txt` — manquées : Routage et commutation ; hors référentiel : bgp, ospf, wireshark
- `offre02.txt` — en trop : AWS, Google Cloud ; manquées : Spring Framework ; hors référentiel : agents ia, observabilite, tests logiciels
- `offre03.txt` — en trop : Big data, DevOps ; manquées : Golang, Spring Framework ; hors référentiel : clean code, tdd
- `offre05.txt` — hors référentiel : airflow, datadog, flink, geoserver, gitops, opentelemetry, postgis, snowflake, tdd
- `offre06.txt` — en trop : AWS, Git ; hors référentiel : github actions, server-side rendering, svelte
- `offre09.txt` — en trop : Anglais ; hors référentiel : gestion des parties prenantes
- `offre11.txt` — hors référentiel : bigquery, business intelligence, dataform, dbt, google sheets, microstrategy
- `offre13.txt` — en trop : AWS, Git ; manquées : Modélisation de données, Spring Framework ; hors référentiel : agents ia, bigquery, cloud composer, dataflow, dataform, github actions
- `offre15.txt` — en trop : DevOps ; hors référentiel : datadog, infrastructure as code
- `offre16.txt` — en trop : Cybersécurité ; hors référentiel : monitoring
- `offre20.txt` — manquées : Communication, Intelligence artificielle, Routage et commutation, Réseaux informatiques ; hors référentiel : bgp, infrastructure as code, securite reseau, wi-fi

## Section 5.5 – Paramètres

α = 0,6 et θ = 0,60 (Précision@5 = 0,45 sur 4 CV de réglage ; 63 couple(s) à égalité, le plus proche des valeurs initiales est retenu).

## Table 4.3 – Comparaison des approches

Mesurée sur les 4 CV qui n’ont pas servi au réglage. Précision@5 maximale atteignable sur ces CV : 1,00.

| Méthode | Précision@5 | Matching par CV (ms) | Indexation par document (ms) |
|---|---|---|---|
| TF-IDF (référence) | 0,50 | 0,23 | 0,46 |
| Règles seules | 0,70 | 0,02 | 34,37 |
| Sémantique seule | 0,55 | 3,40 | 52,25 |
| Hybride | 0,70 | 5,91 | 79,87 |

### Précision@5 par CV

| CV | Offres pertinentes | TF-IDF (référence) | Règles seules | Sémantique seule | Hybride |
|---|---|---|---|---|---|
| `cv01_java_fr.docx` | 6 | 0,60 | 0,80 | 0,60 | 0,60 |
| `cv02_java_en.txt` | 6 | 0,40 | 0,80 | 0,60 | 0,80 |
| `cv03_front_fr.pdf` | 5 | 0,40 | 0,60 | 0,20 | 0,60 |
| `cv06_data_engineer_en.docx` | 5 | 0,60 | 0,60 | 0,80 | 0,80 |

### Sensibilité à α et θ (CV de réglage)

| α \ θ | 0,50 | 0,55 | 0,60 | 0,65 | 0,70 | 0,75 | 0,80 |
|---|---|---|---|---|---|---|---|
| 0,0 | 0,25 | 0,25 | 0,25 | 0,25 | 0,25 | 0,25 | 0,25 |
| 0,1 | 0,40 | 0,40 | 0,40 | 0,40 | 0,40 | 0,40 | 0,40 |
| 0,2 | 0,45 | 0,45 | 0,45 | 0,45 | 0,45 | 0,45 | 0,45 |
| 0,3 | 0,45 | 0,45 | 0,45 | 0,45 | 0,45 | 0,45 | 0,45 |
| 0,4 | 0,45 | 0,45 | 0,45 | 0,45 | 0,45 | 0,45 | 0,45 |
| 0,5 | 0,45 | 0,45 | 0,45 | 0,45 | 0,45 | 0,45 | 0,45 |
| 0,6 | 0,45 | 0,45 | 0,45 | 0,45 | 0,45 | 0,45 | 0,45 |
| 0,7 | 0,45 | 0,45 | 0,45 | 0,45 | 0,45 | 0,45 | 0,45 |
| 0,8 | 0,45 | 0,45 | 0,45 | 0,45 | 0,45 | 0,45 | 0,45 |
| 0,9 | 0,45 | 0,45 | 0,45 | 0,45 | 0,45 | 0,45 | 0,45 |
| 1,0 | 0,45 | 0,45 | 0,45 | 0,45 | 0,45 | 0,45 | 0,45 |
