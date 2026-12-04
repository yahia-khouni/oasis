# Oasis — même hors réseau, jamais seul

**L’assistant numérique de l’explorateur en conditions extrêmes.** La Nuit de l’Info 2026, sujet « L’assistance numérique d’un explorateur en conditions extrêmes » (mission *Seul dans le Namib*, Stéphane Lévin). Équipe **Cods**, TEK-UP University (Tunisie).

| | |
|---|---|
| **Application** | https://yahia-khouni.github.io/oasis/ |
| **Code** | https://github.com/yahia-khouni/oasis (MIT ; contenus CC BY 4.0) |
| **Vidéo TELEVORA** | [Voir la vidéo de 30 s (Google Drive)](https://drive.google.com/file/d/1JefZXljW9TXFnW5uBnQR0CGfxliynQ10/view?usp=sharing) |
| **Image Docker (dRAMe)** | `ghcr.io/yahia-khouni/oasis:latest` |

Oasis est une application web **statique, local-first et pair-à-pair**, bilingue français/anglais, qui **continue de fonctionner sans réseau**. Il n’y a **aucun serveur à nous** : les données restent sur les appareils et passent directement de navigateur à navigateur.

---

## Essayer en 2 minutes (pour le jury)

1. Ouvrez l’application. Le bandeau en bas (EROOM) affiche le poids de chaque page.
2. **Cockpit → « ▶ Scène du sujet (47 °C) »** rejoue la scène d’ouverture du sujet (11 h, 47 °C) : verdict **« ⛔ Reporter la sortie »** et meilleure heure de départ, même si vous testez de nuit.
3. **Vie** → bouton **« Chute »** (démonstration) : le score de vigilance chute, Oasis propose un test de réflexes ; sans réponse en 30 s, **Star Command est alerté et le robot QrX16 est envoyé automatiquement**.
4. **Mission → « QG ↗ »** ouvre **Star Command** dans un nouvel onglet (même code de salle). Pour un vrai test pair-à-pair, ouvrez ce lien sur **un autre appareil ou dans une fenêtre de navigation privée**. Le QG voit l’explorateur en direct, acquitte les alertes, ajoute des étapes et des dangers au plan de sortie, envoie des consignes.
5. Depuis Star Command, **« Lien robot »** ouvre l’ordinateur de bord des robots **QrX16** et **CH2019** : donnez un ordre au QrX16 depuis le QG, et regardez CH2019 signaler un serpent.
6. **Traversée** → **« Lancer le mode Traversée »** (ajoutez `?speed=60` à l’adresse pour tout voir en 35 s) : remous, tunnel (mode sombre, réseau coupé), contrôle britannique (anglais), pause en famille (jeu et quiz), retour côté français.
7. **Mission → « Préparer la sortie »**, puis coupez le réseau et rechargez : tout fonctionne hors ligne.

---

## Le sujet, et ce qu’Oasis y répond

| Besoin du sujet | Dans Oasis |
|---|---|
| **Check-list, planification, suivi** : protocoles médicaux et techniques, entretien, vérifier qu’une tâche est faite *conformément au cahier des charges* | **Checklist & sorties** : 13 protocoles avec fréquence, étapes et plages de valeurs acceptables ; statut calculé (à jour, à faire, en retard, **hors spécification**) ; une valeur hors plage alerte Star Command. Voir [docs/checklist.md](docs/checklist.md) |
| Partir en sortie : **tout est-il dans le sac, et en état de marche ?** (téléphone chargé, connectique…) | Le sac est **généré** d’après la sortie (durée, à pied ou avec QrX16, difficulté) ; chaque objet doit être **présent ET opérationnel** (charge minimale, état) ; vérifications **automatiques** quand c’est possible (batterie du téléphone, batterie de QrX16) ; verdict « Prêt à partir ? » qui ne liste que ce qui manque |
| **Cockpit numérique portable** : environnement, position, itinéraire, météo en temps réel et prévisionnelle, alertes orage / serpent | **Cockpit** : météo réelle (Open-Meteo) sur 4 jours, **risque de coup de chaleur** et verdict de sortie, carte SVG (camp, hélisurface, eau, itinéraire, dangers, robots), alertes. Voir [docs/cockpit.md](docs/cockpit.md) |
| **Télé-assistance vie** : vérifier automatiquement, avec le moins d’intervention possible, que l’explorateur est actif, conscient, réactif ; envoyer au QG « Star Command » | **Vie** : capteurs de mouvement (activité, pas, immobilité, chute), constantes d’une montre connectée (simulée), réflexes. **Aucune saisie** : un test de 5 s n’est proposé que si les signaux faiblissent ; **sans réponse, le QG est alerté et QrX16 est appelé**. Tout part vers **Star Command** en pair-à-pair |
| **Interopérabilité** : santé, habitat, énergie, sécurité, télécoms, **drones et robots** | Un seul état partagé entre tous les pairs : téléphone de l’explorateur, QG, robots **QrX16** (mule 4×4 : suivre, rejoindre, retour au camp, hélisurface) et **CH2019** (ronde, détection de serpents) |
| Ergonomie, simplicité, système d’alertes, visuel adapté à la fatigue | Gros chiffres, états par **couleur + icône + texte**, alertes sonores et vibrantes, mode sombre, cibles tactiles ≥ 44 px, navigation au clavier, FR/EN |

---

## Architecture

```
  Téléphone de l'explorateur          Star Command (QG)            Robots QrX16 / CH2019
  ┌───────────────────────┐          ┌──────────────────┐          ┌──────────────────┐
  │ Oasis (site statique) │◄────────►│ Oasis            │◄────────►│ Oasis #/robots   │
  │ IndexedDB : sa copie  │  WebRTC  │ IndexedDB        │  WebRTC  │ IndexedDB        │
  └───────────┬───────────┘ (chiffré)└────────┬─────────┘          └────────┬─────────┘
              │       seulement pour se trouver (signalisation)             │
              └──────────────► relais publics Nostr ◄───────────────────────┘
  Hébergement : GitHub Pages (fichiers statiques). Aucune API, aucune base de données à nous.
```

- **JavaScript sans framework**, modules ES, construit avec **Vite**. Une page = un fragment chargé à la demande.
- **Pair-à-pair : [Trystero](https://github.com/dmotz/trystero)** (WebRTC). Les relais publics Nostr servent uniquement à se trouver ; les données passent en direct, chiffrées par WebRTC.
- **État partagé local-first** (`src/core/shared.js`, ~100 lignes) : chaque élément porte l’auteur et l’heure de sa dernière modification ; **la modification la plus récente gagne**, de façon identique sur tous les pairs, quel que soit l’ordre d’arrivée. Hors ligne, les modifications sont gardées et comptées (« 3 modif. en attente ») ; à la reconnexion, les pairs échangent leur état complet et convergent.
- **Service worker** : pages gardées au fil de la visite, et « Préparer la sortie » pour télécharger le reste à la demande.
- Aucune ressource externe (ni police, ni CDN, ni tuile de carte) ; seule la météo vient d’Open-Meteo.

---

## Défi « Débranchez le serveur ! »

**Ce qui passe en pair-à-pair, directement entre navigateurs :** l’état de l’explorateur (vigilance, constantes), sa position, les alertes et leur acquittement, **le plan de sortie co-édité** par l’explorateur et le QG (étapes, dangers, sac de sortie), la sortie prévue, les ordres aux robots et leur télémétrie, les messages. C’est une vraie collaboration : le QG et l’explorateur modifient les mêmes données, chacun sur sa copie, et tout converge.

**Le seul composant « serveur » :** les relais publics **Nostr**, utilisés par Trystero **uniquement pour la signalisation** (se trouver et négocier la connexion WebRTC). Ils ne voient pas nos données et ne les relaient pas. Pas de serveur TURN (choix assumé : voir les limites). L’hébergement est un **site statique** (GitHub Pages). La météo vient d’une API publique tierce (Open-Meteo, données de référence, mises en cache).

**1. Pas de back-end à concevoir.** Nous n’avons écrit **aucune ligne de back-end** : ni API, ni schéma de base, ni WebSocket, ni authentification. Toute la synchronisation tient en **~200 lignes** côté client (`src/core/p2p.js` + `src/core/shared.js`). Nos trois développeurs ont travaillé **en parallèle, uniquement sur le front**, à partir d’un contrat de données (les « collections partagées ») : chaque page lit et écrit l’état partagé comme s’il était local, et le pair-à-pair s’en charge. En architecture classique, il aurait fallu en plus une API REST ou temps réel, une base, la gestion des connexions et des reconnexions, l’authentification, le déploiement et la supervision du serveur, et la coordination front/back.

**2. Zéro coût d’infrastructure.** Hébergement : **0 €** (GitHub Pages ; l’image Docker statique peut aussi être servie n’importe où). Pas de serveur applicatif à payer, surveiller et mettre à jour, même quand personne ne s’en sert. Plus il y a d’utilisateurs, plus ils apportent eux-mêmes le calcul, le stockage et la bande passante : la facture ne bouge pas.

**3. Rendre le web à ses utilisateurs.** Pas de compte, pas de propriétaire central : les données de l’explorateur **restent sur ses appareils** (IndexedDB) et ne sont partagées qu’avec les pairs de sa salle. Pas de point unique de contrôle ni de panne : si internet tombe, l’application continue ; si un pair disparaît, les autres gardent leur copie.

**Les limites, honnêtement :**
- **Confiance :** quiconque connaît le code de salle peut rejoindre et modifier les données. Une vraie mission aurait besoin d’un mot de passe de salle (Trystero le permet) et de modifications signées.
- **Modération :** aucune autorité centrale pour retirer un message ou bannir un pair.
- **Persistance :** si tous les pairs effacent leurs données, elles sont perdues ; pas de sauvegarde centrale.
- **Horloges :** « la modification la plus récente gagne » suppose des horloges à peu près justes ; un appareil très en avance l’emporterait.
- **Réseaux :** sans serveur TURN (un serveur qui relaierait nos données, ce que le défi exclut), certains réseaux mobiles (4G) et certains réseaux d’entreprise ou d’université empêchent la connexion directe. Les appareils doivent alors être sur le même réseau (même Wi-Fi ou partage de connexion) : c’est d’ailleurs le cas sur le terrain, où il n’y a pas de 4G et où le camp, les robots et le téléphone partagent un réseau local. L’application le dit d’elle-même si aucun appareil n’est trouvé au bout de 30 s. On dépend aussi de la disponibilité des relais publics de signalisation.

---

## Défi Getlink Eurotunnel : « Mission sous la Manche »

Un **mode Traversée** joue les 35 minutes sous la Manche (en 3 min 30, ou en temps réel), avec un panneau du jury pour déclencher chaque événement :
- 🌊 **remous** : l’écran tremble (un simple encadré si l’utilisateur a demandé à réduire les animations) ;
- 🌑 **tunnel** : mode sombre et **réseau coupé** ;
- 🇬🇧 **contrôle britannique** : l’interface passe en **anglais** ;
- 🇫🇷 **retour côté français** : retour au français ;
- 🎲 **pause en famille** : jeu « Fais le sac de l’explorateur » et quiz du désert, **hors ligne et bilingues**.

**Mode dégradé :** cockpit (dernière météo enregistrée), checklist, vigilance, jeux : tout continue ; les messages au QG sont gardés et partent à la sortie du tunnel. L’état est toujours visible (pastilles « Hors réseau », « 3 modif. en attente », étape de la traversée) et chaque événement s’explique en une phrase.

👉 **Choix d’ergonomie, d’accessibilité et de mode dégradé, en détail : [docs/traversee.md](docs/traversee.md).**

---

## Défi EROOM

- Le bandeau en bas de l’écran affiche en permanence **le poids de la page courante** et **le poids total de la session**, et indique pour chaque changement de page si la règle est respectée (✓/✗). Le « ? » explique la mesure.
- **Notre seuil : 12 Ko.** Chaque page pèse au plus **⅔ de la précédente**, ou au plus 12 Ko.
- **Poids d’une page :** toutes les ressources demandées pendant qu’elle est affichée, **comptées à leur taille compressée (gzip, telle que le serveur les envoie), même si elles viennent du cache ou du service worker**. Le cache ne rend donc jamais une page « gratuite ». La taille gzip de chacun de nos fichiers est calculée au moment de la construction et intégrée à la page ; les données tierces (météo) sont comptées à leur taille gzip, sur la page qui les a demandées. Le bandeau montre à part ce qui a réellement circulé sur le réseau.
- **Comment on tient la règle :** chaque page est un fragment chargé à la demande, et ce qui est déjà chargé ne l’est jamais deux fois. Chaque page existe en **version complète** et en **version sobre** (sans carte détaillée ni graphique, par exemple), choisie automatiquement pour tenir le budget ; on peut demander la version complète, signalée comme telle.
- **Première page non gonflée :** polices système, aucun fichier image (l’illustration et les icônes sont dessinées en SVG dans le code), vidéo non intégrée (simple lien). Elle pèse 41 Ko, dont 9 Ko pour la bibliothèque pair-à-pair, chargée une seule fois pour toute la session (nous sommes passés à une version plus ancienne et 6 fois plus légère de Trystero, réduite au seul mode Nostr : 151 Ko → 21 Ko non compressés).
- **Hors ligne :** rien n’est téléchargé en cachette ; « Préparer la sortie » télécharge le reste à la demande, et ce volume est affiché à part dans le total de la session.
- Une session complète (les 7 pages) pèse environ **87 Ko**.

**Mesures** (site en ligne, deux parcours dans des ordres différents) :

| Parcours A | Poids | Budget | | Parcours B | Poids | Budget | |
|---|---|---|---|---|---|---|---|
| Mission | 41 Ko | référence | | Mission | 41 Ko | référence | |
| Cockpit | 14 Ko | 28 Ko | ✓ | Vie | 5,7 Ko | 28 Ko | ✓ |
| Checklist | 7,2 Ko | 12 Ko | ✓ | Star Command | 7,2 Ko | 12 Ko | ✓ |
| Vie | 5,7 Ko | 12 Ko | ✓ | Robots | 3,9 Ko | 12 Ko | ✓ |
| Star Command | 7,2 Ko | 12 Ko | ✓ | Traversée | 7,7 Ko | 12 Ko | ✓ |
| Traversée | 7,4 Ko | 12 Ko | ✓ | Checklist | 9 Ko | 12 Ko | ✓ |
| Robots | 3,9 Ko | 12 Ko | ✓ | Cockpit (version sobre) | 8,6 Ko | 12 Ko | ✓ |

Le seuil était de 10 Ko jusqu’à 06:10 ; la refonte visuelle du Cockpit (illustration, carte et prévisions côte à côte) l’a porté à 11 Ko sur le parcours Mission → Vie → Cockpit. Plutôt que de dégrader cette page, nous avons fixé le seuil à 12 Ko, mesures à l’appui.

---

## Défi « Le dRAMe de la pénurie »

```sh
docker run --rm -p 8080:80 ghcr.io/yahia-khouni/oasis
# puis http://localhost:8080 : fonctionne sans internet
```

- **Taille sur le disque : 85,7 Ko** (85 694 octets, `docker image inspect --format {{.Size}}`). La colonne de `docker images` de Docker Desktop affiche davantage, car le magasin containerd y additionne le blob compressé et la version décompressée. Première version : 122 Ko ; nous avons ensuite remplacé la bibliothèque pair-à-pair par une version 6 fois plus légère.
- L’image ne contient **qu’un seul fichier** : un serveur HTTP de ~100 lignes de C **sans libc** (appels système directs, x86_64 et arm64, ~2 Ko de code), qui **embarque tout le site**, compressé avec zopfli et envoyé tel quel (`Content-Encoding: gzip`).
- Construction multi-étapes, image finale `FROM scratch` ; rien n’est téléchargé au lancement (le jury teste hors ligne). Sur `localhost`, le service worker et les capteurs fonctionnent.
- La légèreté vient d’abord de l’application elle-même : pas de framework, pages chargées à la demande, ~180 Ko de site au total.

👉 Détails et choix : [docs/docker.md](docs/docker.md) · [docker/Dockerfile](docker/Dockerfile)

---

## Défi TELEVORA : 30 secondes pour convaincre

[![Vidéo Oasis : 30 secondes pour convaincre](video/poster.webp)](https://drive.google.com/file/d/1JefZXljW9TXFnW5uBnQR0CGfxliynQ10/view?usp=sharing)

**[▶ Voir la vidéo (30 s, 1920×1080, MP4)](https://drive.google.com/file/d/1JefZXljW9TXFnW5uBnQR0CGfxliynQ10/view?usp=sharing)** : Namib, 47 °C, la vigilance de l’explorateur chute ; Oasis donne l’alerte même sans réseau, et le robot QrX16 vient le chercher.

Animation 3D modélisée et rendue en code (Three.js), musique et sons créés par l’équipe : l’histoire, la fabrication et les crédits sont dans [docs/video.md](docs/video.md).

---

## Équipe, licence, crédits

- **Équipe Cods**, TEK-UP University : Yahia Khouni (chef d’équipe), Souhaib Ammani, Asma Hdiji.
- Code sous licence **MIT** ; textes, images et vidéo sous **CC BY 4.0** ([LICENSE](LICENSE)). Ressources tierces : [CREDITS.md](CREDITS.md).
