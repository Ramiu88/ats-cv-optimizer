# Texte à reporter dans le chapitre 4

Chiffres tirés de `resultats.md`. Si vous modifiez le corpus ou les annotations,
relancez l’évaluation et mettez ce texte à jour.

## 5.2 Constitution du corpus (remplace les puces actuelles, qui ne décrivent pas ce qui a été fait)

- **Offres d’emploi** : 20 offres réelles du domaine informatique (10 en français, 10 en anglais), récupérées
  par script via les interfaces publiques de sites de recrutement d’entreprises, puis débarrassées du nom des entreprises.
- **CV** : 8 CV fictifs, générés à l’aide d’un assistant d’IA (Claude), couvrant quatre profils (développement Java,
  développement web, données, infrastructure et réseaux), en français et en anglais, dont deux sur deux colonnes.
- **Annotation de la pertinence** : les 160 couples CV / offre ont été annotés par un assistant d’IA (Claude), avant
  tout calcul de score. Une offre est jugée pertinente si son métier et ses technologies principales correspondent au
  CV, sans tenir compte de l’ancienneté demandée. Il n’y a qu’un annotateur : aucun accord n’est mesuré.
- **Annotation des compétences** : établie de la même manière pour 18 documents (8 CV et 10 offres), en incluant les
  compétences absentes du référentiel. Les technologies citées seulement comme partenariats de l’entreprise sont exclues.

## 2.3 Contraintes et 5.2 (cohérence)

Le rapport affirme qu’« aucune collecte automatique n’est effectuée ». Cela reste vrai pour la plateforme ; précisez que
les offres du corpus d’évaluation ont, elles, été récupérées par script.

## 3 Configuration matérielle

Les mesures de temps ont été réalisées sur un ordinateur équipé d’un processeur Apple M2, sous macOS, avec Python 3.14.

## 5.5 Valeurs retenues

Sur les 4 CV de réglage, 63 des 77 couples (α, θ) donnent la même Précision@5 maximale (0,45). Les données ne
permettent donc pas de les départager, et les valeurs initiales α = 0,6 et θ = 0,6 sont conservées.

## 5.6 Résultats

| Documents | Précision | Rappel | F1 |
|---|---|---|---|
| CV | 0,98 | 0,79 | 0,88 |
| Offres d’emploi | 0,90 | 0,68 | 0,77 |
| Ensemble | 0,94 | 0,73 | 0,82 |

| Méthode | Précision@5 | Temps de matching par CV (ms) | Temps d’indexation par document (ms) |
|---|---|---|---|
| TF-IDF (référence) | 0,50 | 0,23 | 0,46 |
| Règles seules | 0,70 | 0,02 | 34,37 |
| Sémantique seule | 0,55 | 3,40 | 52,25 |
| Hybride | 0,70 | 5,91 | 79,87 |

## 5.7 Interprétation

**Extraction.** La précision est élevée (0,94) : une compétence trouvée par les règles est presque toujours correcte. Le
rappel est plus faible (0,73), pour deux raisons. D’abord, certaines compétences manquent au référentiel : BigQuery,
Airflow, dbt, BGP ou Datadog. Ensuite, certaines formulations ne correspondent à aucune variante : « petits services
indépendants » pour les microservices, ou « Spring » employé seul. Les fausses détections viennent surtout du texte de
présentation des entreprises (AWS cité comme partenaire) et de noms composés (« GitHub Actions » reconnu comme Git).

**Matching.** Sur les 4 CV de test, l’approche hybride (0,70) dépasse TF-IDF (0,50) et la sémantique seule (0,55), mais
fait jeu égal avec les règles seules (0,70). Elle classe mieux les offres du CV d’ingénieur données (0,80 contre 0,60) et
moins bien celles d’un CV Java (0,60 contre 0,80). L’apport de la couche sémantique au classement n’est donc pas démontré
sur ce corpus. Elle permet toutefois des rapprochements entre langues : pour le CV français d’analyste de données (CV de
réglage), l’offre anglaise « Data Analyst » arrive en tête, avec un score hybride de 0,74.

**Temps.** L’indexation hybride coûte environ 80 ms par document, mais n’est faite qu’une fois. Classer les 20 offres
pour un CV prend ensuite environ 6 ms, ce qui respecte l’exigence de quelques secondes.

**Limites.**
- Les segments très courts provoquent de faux rapprochements : la ligne « Français, anglais » d’un CV est rapprochée de
  Java (0,68) et de Vue.js (0,69), et le titre « Expérience professionnelle » de « Travail en équipe » (0,71). Ces valeurs
  dépassent θ, si bien qu’une offre de réseau non pertinente arrive en tête pour le CV DevOps. Écarter les titres et les
  listes de langues avant le calcul des plongements est la première amélioration à apporter.
- Le corpus est petit : 4 CV de test, donc une seule offre bien ou mal classée change la moyenne de 0,05.
- Les CV et les annotations viennent du même assistant d’IA, qui a aussi complété le référentiel de compétences. Les
  résultats, surtout ceux des CV, sont donc probablement optimistes et devront être confirmés par des annotateurs humains.

## 7 Conclusion du chapitre

L’extraction par règles atteint un F1 de 0,82. L’approche hybride obtient une Précision@5 de 0,70, contre 0,50 pour
TF-IDF, sans dépasser les règles seules sur ce corpus réduit.

## Conclusion générale (bilan)

L’évaluation, exploratoire, montre que l’extraction par règles est précise (0,94) mais limitée par la couverture du
référentiel (rappel de 0,73). Le score hybride classe mieux les offres que TF-IDF (0,70 contre 0,50), au même niveau que
les règles seules ; l’intérêt de la couche sémantique reste à confirmer sur un corpus plus large, annoté par plusieurs personnes.
