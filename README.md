# Yoru 0.6.2 · Samsung TV

Module GitHub Aymano200/Yoru. Fermer entièrement TizenBrew Plus puis le relancer pour charger le nouveau service. Le chemin app/v0.3.1/index.html reste stable. Le numéro affiché dans le bandeau fait foi. Si l'application détecte un ancien service encore actif, elle demande de redémarrer TizenBrew.

## Catalogue et métadonnées

Le catalogue est fourni par Anime-Sama. Yoru demande les pages sans combiner les filtres Anime et Film (le site les traite comme des conditions cumulatives), reconnaît les badges des cartes et conserve autant les séries que les films. Les scans et webcomics seuls sont écartés. La pagination suit le bouton Suivant du site, même lorsqu’une page ne contient que des scans.

Chaque carte affiche immédiatement la couverture du catalogue lorsqu'elle est publiée. Une file de requêtes AniList indépendantes, espacées d'au moins 2,3 secondes, récupère les titres, affiches, genres et synopsis avec les synonymes et les identifiants exacts. Un échec de correspondance ou une erreur sur une fiche n'interrompt pas les autres. Les métadonnées trouvées sont conservées localement pendant 7 jours, jusqu'à 200 fiches. AniList reste la source préférée pour les affiches; les couvertures Anime-Sama servent de secours. En cas de limitation HTTP 429, la file attend 65 secondes. Une fiche ambiguë est laissée telle quelle jusqu'à ce qu'un identifiant exact soit disponible.

Sélectionner Rechercher avec OK pour ouvrir le clavier. Les résultats changent après 300 ms de pause. Bas ou OK quitte la saisie. Une fiche permet de déplier le synopsis après 300 caractères, de choisir les saisons et les langues publiées et d'ouvrir un épisode. Retour remonte d’un écran. La collection et la reprise sont locales.

## Lecture et limites

Yoru essaie les sources disponibles successivement et conserve les commandes lecture/pause, saut de dix secondes, lecteur suivant et épisode suivant. Le lecteur HTML5 utilise les capacités vidéo du navigateur Tizen. Pour les URL directes MP4/M4V/HLS, si l'API Samsung AVPlay est déjà disponible dans le contexte, Yoru peut l'utiliser et revient à HTML5 si elle échoue. La compatibilité avec AVPlay sur le téléviseur physique n'est pas confirmée.

Les pages d'intégration externes (notamment ansembed.net) ne sont pas des flux vidéo directs. Yoru ne les ouvre plus isolément. Si toutes les sources échouent ou exigent un lecteur web externe, le bouton Saison sur Anime-Sama ouvre la page originale dans le navigateur. Le site peut toutefois rester incapable de lire une vidéo si son hébergeur est incompatible avec TLS, indisponible ou bloqué par la région. Aucun certificat ni aucune protection HTTPS n'est désactivé. Yoru ne garantit pas la lecture de toutes les vidéos et ne récupère pas les flux internes des lecteurs tiers. Ne lire que des contenus auxquels on est autorisé à accéder.

## Service

Le service Node intégré à TizenBrew écoute uniquement sur 127.0.0.1:17864, accepte les requêtes de l'application locale sur le port 8081 et utilise uniquement les endpoints HTTPS prédéfinis d'Anime-Sama et d'AniList. Aucun paquet npm n'est nécessaire. Les valeurs eps, epsMeta et epsJeton sont lues comme données, sans exécuter les scripts distants. Les numéros affichés correspondent aux positions dans les listes et peuvent différer pour les hors-série et les arcs.

## Tests

Avec Node, Playwright, Chromium et FFmpeg disponibles, lancer depuis la racine du dépôt :

    node --test tests/*.cjs
    node smoke.cjs

La variable CHROMIUM précise l'exécutable. Les réponses de services sont simulées dans les tests de régression, et la vidéo WebM est générée localement. L'adaptateur AVPlay est testé avec une API simulée. En complément, la version 0.6.2 a été vérifiée avec le vrai HTML du catalogue et une réponse AniList réelle. Aucune lecture d'un épisode distant ni exécution sur Samsung Q60T physique n'a été effectuée.
