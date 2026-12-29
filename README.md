# Yoru 0.6.0 · Samsung TV
Module GitHub Aymano200/Yoru. Fermer entièrement TizenBrew Plus puis le relancer pour charger le nouveau service. Le chemin app/v0.3.1/index.html reste stable. Le numéro affiché dans le bandeau fait foi.

## Utilisation
Sélectionner Rechercher avec OK pour ouvrir le clavier. Les résultats changent après 300 ms de pause. Bas ou OK quitte la saisie. Une fiche permet de déplier le synopsis après 300 caractères, choisir la saison et la langue publiées et ouvrir un épisode. Retour remonte d’un écran. Les commandes du lecteur donnent accès à la pause, au saut de dix secondes, au lecteur suivant et à l’épisode suivant. La reprise est locale. Les anciens favoris et compteurs AniList sont récupérés progressivement quand un titre est reconnu. Les anciens filtres de découverte AniList ne sont plus proposés.

## Fonctionnement et limites
Le service Node de TizenBrew écoute seulement sur 127.0.0.1:17864. Il accepte les requêtes de l’application locale sur le port 8081 vers une liste fixe de chemins HTTPS sur anime-sama.tv. L’adresse du domaine est fixe dans cette version. Les titres et saisons viennent des pages du site. Les valeurs eps, epsMeta et epsJeton sont lues comme données, sans exécuter les scripts distants. Le lien est demandé à la sélection. Les numéros affichés correspondent aux positions dans les listes et peuvent différer pour les hors-série et les arcs. AniList enrichit les fiches avec titre, affiche et synopsis lorsque la correspondance est trouvée. Les données peuvent manquer si le site change, refuse les requêtes ou si AniList limite son API.

Le lecteur HTML5 utilise les capacités vidéo du navigateur Tizen. Compatibilité des codecs et de HLS selon le téléviseur. Pas de récupération du flux interne d’un lecteur tiers. Les pages externes utilisent le navigateur et ne permettent pas la reprise dans Yoru. Ne lire que des contenus auxquels on est autorisé à accéder.

## Tests
Avec Node, node-fetch 2, Playwright, Chromium et FFmpeg disponibles, lancer depuis la racine du dépôt

    node --test tests/*.cjs
    node smoke.cjs

La variable CHROMIUM permet de préciser un exécutable. Les services distants sont simulés. Le test vidéo utilise un clip WebM généré localement. Une validation sur téléviseur et sur le site réel reste nécessaire.
