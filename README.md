# Yoru

Interface anime immersive pour téléviseurs Samsung via TizenBrew.

## Prototype 0.1
- Interface TV 16:9 sombre, accents violet et rouge.
- Navigation télécommande (flèches, OK, retour/Échap).
- Catalogue de démonstration et fiches anime.
- Favoris stockés localement dans le navigateur.
- Aucun tracker ni publicité intégrés à l'interface.

## Installation / chargement
Ce dépôt est un module TizenBrew de type `app`. Le point d'entrée est `app/index.html`.

Pour charger un module depuis GitHub dans TizenBrew, ajoute le dépôt au gestionnaire de modules selon le format accepté par ta version de TizenBrew.

## Limites
Le catalogue affiché est une maquette de démonstration. Aucun contenu Anime-Sama n'est récupéré et aucun flux vidéo n'est fourni. Le lecteur et les sources devront être ajoutés ultérieurement avec un fournisseur de diffusion autorisé, compatible avec le navigateur Tizen.

## Développement
Les fichiers de l'interface sont autonomes : HTML, CSS et JavaScript vanilla. Les images et polices externes ne sont pas nécessaires au fonctionnement de base.
