# Évaluation expérimentale (chapitre 4, section 5)

Produit les chiffres des tableaux 4.2 et 4.3, les valeurs de α et θ et la taille
du corpus. À lancer depuis `nlp-service/`.

## 1. Rassembler le corpus

- `corpus/offres/` : une offre par fichier (`offre01.txt`…), copiée à la main, FR et EN,
  sans le nom de l’entreprise. Objectif : environ 40.
- `corpus/cvs/` : un CV par fichier (`cv01.pdf`, `.docx` ou `.txt`), fictif ou réel
  anonymisé avec l’accord de son auteur (ni nom, ni e-mail, ni téléphone).
  Objectif : environ 10, avec des profils, langues et mises en page variés.

Chaque CV devrait avoir au moins 5 offres pertinentes, sinon sa Précision@5 ne
peut pas atteindre 1. Gardez aussi des offres hors profil.

```bash
.venv/bin/python -m evaluation.run preparer
```

## 2. Annoter

À faire **sans regarder les résultats de la plateforme**.

- `annotations/pertinence_annotateur1.csv` et `…2.csv` : chaque personne remplit son
  fichier seule, `1` = offre pertinente pour ce CV, `0` = non pertinente.
- `annotations/competences.csv`, pour une vingtaine de documents : toutes les compétences
  présentes, séparées par des virgules (`Java, Spring Boot, gestion de projet`), **même
  celles que le référentiel ne connaît pas**. `aucune` s’il n’y en a pas ; case vide =
  document non annoté.

```bash
.venv/bin/python -m evaluation.run accord
```

Discutez les désaccords et remplacez les `?` de `pertinence_finale.csv` par 0 ou 1.
Relancer `preparer` ou `accord` conserve ce qui est déjà rempli.

## 3. Mesurer

```bash
.venv/bin/python -m evaluation.run evaluer
```

Résultats dans `resultats/resultats.md`, avec la liste des erreurs pour l’interprétation.

## Méthode

- Le code mesuré est celui du service (`app/`), avec le référentiel initial
  (`--referentiel` pour un autre fichier).
- Extraction : VP, FP et FN sont additionnés sur tous les documents. Une compétence
  annotée absente du référentiel compte comme un faux négatif.
- α et θ sont choisis sur la moitié des CV (tirage fixe) ; le tableau 4.3 est mesuré sur l’autre.
- À score égal, des offres n’ont pas d’ordre entre elles : la Précision@5 compte
  alors la part moyenne d’offres pertinentes du groupe.
- Matching : temps pour classer toutes les offres pour un CV, index déjà calculés.
  Indexation : temps par document, hors lecture du fichier PDF ou DOCX.
- Compléter le référentiel après avoir lu les erreurs, puis mesurer sur les mêmes
  documents, donnerait des chiffres trop optimistes : complétez-le avant, ou dites-le.

## État actuel

Les offres (`corpus/sources.csv` en donne l’origine) sont réelles. Leur texte, qui appartient
aux entreprises, n’est pas versionné : il faut le récupérer depuis ces liens pour relancer les mesures. Les 8 CV, `pertinence_annotateur1.csv` et
`competences.csv` ont été rédigés par Claude (IA). Les résultats actuels utilisent ce seul annotateur :

```bash
.venv/bin/python -m evaluation.run evaluer --annotateur-unique "Claude (IA), à valider par l’équipe"
```

Pour une évaluation à deux annotateurs humains, videz `pertinence_annotateur1.csv`, puis reprenez à l’étape 2.
