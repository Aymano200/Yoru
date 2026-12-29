# Yoru — 0.4.0

Interface anime immersive pour téléviseurs Samsung via TizenBrew et TizenBrew Plus.

## Fonctionnalités

- Catalogue AniList : tendances, recherche, pages suivantes, filtres par genre et format, tri.
- Fiches détaillées, synopsis fournis par AniList, saisons/titres associés et liens de diffusion légale répertoriés par AniList.
- Collection, fiches récemment consultées et compteur d'épisodes vus : stockage local sans compte. Les anciens identifiants de favoris sont conservés et leurs fiches sont récupérées lorsqu'elles manquent.
- Navigation à la télécommande : flèches, OK, Retour/Échap ; navigation spatiale selon la position réelle des boutons.
- Aucun tracker ou publicité ajouté par Yoru.

## Installation

Ajouter `Aymano200/Yoru` comme module GitHub dans TizenBrew Plus. Le point d'entrée déclaré reste intentionnellement `app/v0.3.1/index.html` pour pouvoir actualiser le module sans réinstallation. Les fichiers sous `app/` hors de ce dossier sont l'ancien prototype, non utilisé.

## Limites

Le catalogue dépend d'AniList. Certaines descriptions sont en anglais, certains titres n'ont pas de nombre d'épisodes connu, et les relations AniList ne constituent pas toujours un ordre de visionnage complet. Yoru ne fournit aucun flux vidéo et n'inclut aucun lecteur intégré à ce stade. Les liens de diffusion répertoriés peuvent nécessiter un abonnement, être indisponibles dans la région ou ne pas fonctionner sur Tizen. Le compteur d'épisodes est manuel ; l'historique correspond aux fiches consultées et non à des vidéos lues.

## Tests

```sh
node --check app/v0.3.1/app.js
node --test tests/yoru.test.cjs
```

Tests avec API et DOM simulés, pas de test physique sur TV. Après mise à jour, vérifier le chargement, la pagination, les flèches/Retour dans une fiche, les favoris, le compteur et les liens externes sur la télévision.
