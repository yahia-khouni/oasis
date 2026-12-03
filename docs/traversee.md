## Mode « Traversée sous la Manche » (défi Getlink)

**Où :** onglet **Traversée** (`#/traversee`). Un bouton lance la traversée : 35 minutes sous la Manche jouées en **3 min 30** (ou en 35 min réelles). Un **panneau du jury** permet aussi de déclencher chaque événement à la main.

### Ce qui se passe pendant la traversée

| Moment (min réelle) | Événement | Réaction de l'application |
|---|---|---|
| 0 | 🚆 Embarquement à Calais | Le réseau devient **faible** (requêtes lentes, 40 % d'échecs) |
| 1,5 · 15 · 33 | 🌊 Remous sous la Manche | L'écran **tremble** 1,5 s, le téléphone vibre |
| 3 | 🌑 Passage dans le tunnel | **Mode sombre** + réseau **coupé** |
| 7,5 | 🇬🇧 Contrôle britannique | L'interface passe en **anglais** |
| 10 | 🎲 Pause en famille | Le **jeu** s'ouvre (on y est emmené depuis n'importe quelle page) |
| 17,5 | 🇫🇷 Retour côté français | L'interface repasse en **français** |
| 35 | ☀️ Sortie du tunnel | Réseau rétabli, thème et langue de l'utilisateur rétablis, les modifications faites hors ligne partent vers Star Command |

Le mode est **global** : il continue quand on va sur le Cockpit, la Checklist ou Vie. C'est ce que nous voulons montrer : l'application reste utile, pas seulement la page de la traversée.

### Mode dégradé : ce qui marche sans réseau
- **Local d'abord.** Toutes les données (checklist, protocoles, sac, constantes, alertes) sont dans le navigateur (IndexedDB). Le réseau n'est jamais nécessaire pour lire ou modifier.
- **Cockpit :** au lancement de la traversée, Oasis enregistre une prévision météo fraîche. Sans réseau, il affiche la **dernière prévision avec son heure** (« Hors ligne · dernière mesure 22:10 »), puis, si elle a plus de 48 h, des **valeurs simulées clairement étiquetées**. Jamais d'écran vide ni d'erreur technique.
- **Checklist :** cocher, charger, confirmer un protocole marche hors ligne. Les modifications sont **mises en file** (compteur « n modif. en attente » dans la barre du haut) et **synchronisées seules** en pair-à-pair à la reconnexion (la dernière modification gagne).
- **Hors ligne pour de vrai :** le bouton lance d'abord « Préparer la traversée » (service worker : toutes les pages et le jeu sont téléchargés), avec une barre de progression. On peut ensuite couper le Wi-Fi ou passer en mode avion : tout continue (testé avec DevTools « Offline »).
- **Réseau faible (et pas seulement coupé) :** chaque requête a un délai de 5 s puis bascule sur la valeur enregistrée, pour que l'interface ne reste jamais bloquée sur un chargement.

### Des messages clairs, compris tout de suite
- Chaque événement affiche **un message court en trois temps** : ce qui arrive, ce qui change, ce qu'il faut faire. Exemple : « 🌑 Entrée dans le tunnel. Plus de réseau. Mode sombre pour reposer vos yeux. Cockpit, Checklist et Vie marchent hors ligne ; vos modifications partiront à la sortie. »
- Une **pastille permanente** dans la barre du haut donne la phase et le temps restant (« 🚆 Dans le tunnel · 22 min »), à côté de la pastille réseau (● en ligne / ◐ faible / ○ hors ligne).
- Sur la page, l'état courant est en grand, avec une **barre de progression** où avance un petit train, et un **journal** horodaté des événements.
- L'état est toujours donné par **une icône + une couleur + un texte**, jamais par la couleur seule.

### Accessibilité
- Messages annoncés aux lecteurs d'écran (`role="alert"` / `aria-live`), titres et boutons réels, navigation au clavier, focus visible et replacé après chaque action du jeu.
- **`prefers-reduced-motion`** : le tremblement est remplacé par un flash de bordure, le train ne glisse pas.
- Cibles tactiles ≥ 44 px, gros chiffres lisibles par un explorateur épuisé ou un enfant.
- **Contrastes WCAG AA vérifiés** sur chaque texte de chaque page, en thème clair et sombre (audit automatique : 0 texte sous 4,5:1, ou 3:1 pour les grands textes). Le mode sombre du tunnel garde donc des textes lisibles.
- Le **focus clavier reste en place** quand l'écran se met à jour tout seul (traversée, sac partagé avec le QG) ; l'état de la traversée n'est pas relu en boucle par le lecteur d'écran, seuls les événements sont annoncés.
- La langue de la page (`lang="fr"` / `lang="en"`) suit le passage en anglais et le retour au français, pour que la synthèse vocale prononce correctement.
- Bilingue **français / anglais** partout, y compris le jeu et le quiz ; un changement de langue au milieu d'une partie **ne perd pas la partie**.

### Activité en famille (hors ligne, FR/EN)
- **« Fais le sac de l'explorateur »** : 60 secondes pour remplir le sac (9 kg maximum) pour une journée de marche dans le Namib. Les objets utiles viennent de la **vraie checklist** de l'application ; des intrus amusants (patins à glace, pastèque de 5 kg, planche de surf…) se glissent dedans. Score, étoiles, record, et une explication pour chaque erreur (« Il n'y a pas de glace à 47 °C ! »).
- **Quiz du désert** : 10 questions de survie (eau, chaleur, serpents, tempête de sable, balise satellite… et la longueur du tunnel sous la Manche), avec l'explication après chaque réponse.
- Le jeu et le quiz ne sont chargés que quand on les ouvre (≈ 6 Ko chacun), pour garder la page légère.

### Intégration au projet
La traversée n'est pas un module à part : elle utilise le même état local, la même synchronisation pair-à-pair et les mêmes données que l'assistant de l'explorateur. Le tunnel sous la Manche est, pour Oasis, la même situation que la zone blanche du désert : **même hors réseau, jamais seul.**

### Pour le jury
1. Ouvrir `#/traversee`, choisir « 3 min 30 », appuyer sur **Lancer le mode Traversée**.
2. Pendant la traversée, aller sur **Cockpit** et **Checklist** : tout fonctionne, les modifications sont mises en attente.
3. Ou ouvrir « 🎛️ Panneau du jury » pour déclencher chaque événement à la main et forcer le réseau (en ligne / faible / coupé / réel).
