# Yoru — 0.5.0

Interface anime immersive pour téléviseurs Samsung via TizenBrew et TizenBrew Plus.

## Fonctionnalités

- Catalogue AniList : tendances, recherche, pages suivantes, filtres par genre et format, tri.
- Fiches détaillées, synopsis fournis par AniList, saisons/titres associés et liens de diffusion légale répertoriés par AniList.
- Accès Anime-Sama depuis la barre latérale ou une fiche : identifiant modifiable, saison, VF/VOSTFR, affichage de la page et ouverture hors cadre en cas de blocage.
- Collection, fiches récemment consultées et compteur d'épisodes vus : stockage local sans compte. Les anciens identifiants de favoris sont conservés et leurs fiches sont récupérées lorsqu'elles manquent.
- Navigation à la télécommande : flèches, OK, Retour/Échap ; navigation spatiale selon la position réelle des boutons.
- Aucun tracker ou publicité ajouté par Yoru.

## Installation

Ajouter `Aymano200/Yoru` comme module GitHub dans TizenBrew Plus. Le point d'entrée déclaré reste intentionnellement `app/v0.3.1/index.html` pour pouvoir actualiser le module sans réinstallation. Les fichiers sous `app/` hors de ce dossier sont l'ancien prototype, non utilisé.

## Limites

Le catalogue dépend d'AniList. Certaines descriptions sont en anglais, certains titres n'ont pas de nombre d'épisodes connu, et les relations AniList ne constituent pas toujours un ordre de visionnage complet. Yoru intègre une vue web de la page Anime-Sama, sans extraire ni héberger de vidéos. Le domaine par défaut est configurable. Les identifiants sont estimés à partir des titres AniList : ils peuvent ne pas correspondre au catalogue et la saison proposée peut ne pas exister. Le domaine, les pages et les lecteurs externes peuvent changer ou refuser l’intégration en iframe. Dans ce cas, utilise « Ouvrir dans le navigateur » puis les commandes du site. Yoru ne garantit pas la disponibilité ou les droits de diffusion des contenus. Les liens de diffusion répertoriés peuvent nécessiter un abonnement, être indisponibles dans la région ou ne pas fonctionner sur Tizen. Le compteur d'épisodes est manuel ; l'historique correspond aux fiches consultées et non à des vidéos lues.

## Tests

```sh
node --check app/v0.3.1/app.js
node --test tests/yoru.test.cjs
```

Tests avec API et DOM simulés, pas de test physique sur TV. Après mise à jour, vérifier le chargement, la pagination, les flèches/Retour dans une fiche, les favoris, le compteur et les liens externes et la navigation Anime-Sama sur la télévision. La lecture vidéo réelle et la compatibilité des lecteurs tiers avec Tizen n’ont pas été vérifiées.
