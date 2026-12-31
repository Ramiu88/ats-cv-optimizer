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

Quatre CV servent au réglage et quatre au test. Sur les CV de réglage, le couple α = 0,7 et θ = 0,5 obtient la meilleure
Précision@5 (0,50) ; c’est donc celui utilisé pour les résultats ci-dessous. Son avance est toutefois minime : 62 des 77 couples obtiennent 0,45, soit une seule offre d’écart sur l’ensemble des CV
de réglage. Les valeurs initiales (α = 0,6 et θ = 0,6) sont donc conservées dans la plateforme : un θ plus élevé
limite les compétences signalées à tort comme probablement couvertes. À titre indicatif, elles donnent une Précision@5 de
0,75 sur les CV de test, contre 0,70 pour le couple retenu.

## 5.6 Résultats

| Documents | Précision | Rappel | F1 |
|---|---|---|---|
| CV | 0,98 | 0,79 | 0,88 |
| Offres d’emploi | 0,90 | 0,68 | 0,77 |
| Ensemble | 0,94 | 0,73 | 0,82 |

| Méthode | Précision@5 | Temps de matching par CV (ms) | Temps d’indexation par document (ms) |
|---|---|---|---|
| TF-IDF (référence) | 0,50 | 0,25 | 0,47 |
| Règles seules | 0,70 | 0,02 | 35,20 |
| Sémantique seule | 0,55 | 3,59 | 47,80 |
| Hybride | 0,70 | 5,51 | 85,35 |

## 5.7 Interprétation

**Extraction.** La précision est élevée (0,94) : une compétence trouvée par les règles est presque toujours correcte. Le
rappel est plus faible (0,73), pour deux raisons. D’abord, certaines compétences manquent au référentiel : BigQuery,
Airflow, dbt, BGP ou Datadog. Ensuite, certaines formulations ne correspondent à aucune variante : « petits services
indépendants » pour les microservices, ou « Spring » employé seul. Les fausses détections viennent surtout du texte de
présentation des entreprises (AWS cité comme partenaire) et de noms composés (« GitHub Actions » reconnu comme Git).

**Matching.** Sur les quatre CV de test, l’approche hybride (0,70) dépasse TF-IDF (0,50) et la sémantique seule (0,55), mais fait
jeu égal avec les règles seules (0,70). Elle classe mieux les offres du CV d’ingénieur données (0,80 contre 0,60) et moins
bien celles d’un CV Java (0,60 contre 0,80), où deux offres ne sont séparées que de 0,0001 à la cinquième place. L’apport de
la couche sémantique au classement n’est donc pas démontré sur ce corpus. L’approche permet toutefois des rapprochements
entre langues : pour le CV français d’analyste de données (CV de réglage), l’offre anglaise « Data Analyst » arrive en tête.

**Temps.** L’indexation hybride coûte environ 85 ms par document, mais n’est faite qu’une fois. Classer les 20 offres
pour un CV prend ensuite environ 6 ms, ce qui respecte l’exigence de quelques secondes.

**Limites.**
- Les premières mesures ont révélé que des lignes sans rapport avec une compétence étaient rapprochées à tort de
certaines d’entre elles : la ligne « Français, anglais » de Java (0,68), ou « Expérience professionnelle » de « Travail en
équipe » (0,71). Les titres de rubriques, les listes de langues et le nom du candidat sont désormais écartés avant le calcul
des plongements. Ces corrections rendent les explications plus justes, mais ne changent pas la Précision@5 de l’approche
hybride (0,70 avant et après).
- Les intitulés courts restent une source d’erreurs : le titre « Analyste de données » suffit à considérer « Data
science » (0,82) et « Modélisation de données » (0,77) comme probablement couvertes.
- Le corpus est petit : 4 CV de test, donc une seule offre bien ou mal classée change la moyenne de 0,05.
- Les CV et les annotations viennent du même assistant d’IA, qui a aussi complété le référentiel de compétences. Les
  résultats, surtout ceux des CV, sont donc probablement optimistes et devront être confirmés par des annotateurs humains.

## 7 Conclusion du chapitre

L’extraction par règles atteint un F1 de 0,82. L’approche hybride obtient une Précision@5 de 0,70, contre 0,50 pour TF-IDF, sans dépasser les règles seules sur ce corpus réduit.

## Conclusion générale (bilan)

L’évaluation, exploratoire, montre que l’extraction par règles est précise (0,94) mais limitée par la couverture du
référentiel (rappel de 0,73). Le score hybride classe mieux les offres que TF-IDF (0,70 contre 0,50), au même niveau que les règles seules ; l’intérêt de la couche sémantique reste à confirmer sur un corpus plus large, annoté par plusieurs personnes.
