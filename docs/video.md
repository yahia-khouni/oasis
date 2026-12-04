## Défi TELEVORA : la vidéo de 30 secondes

**« Oasis — même hors réseau, jamais seul. »** MP4 1920×1080, 30 i/s, exactement 30 s, son stéréo.

### L'histoire
Namib, 47 °C. L'explorateur marche, ralentit, vacille. Sur son téléphone, **Oasis** remarque que ses réactions ralentissent et lève une alerte. Il n'y a **aucun réseau** : l'alerte passe **d'appareil à appareil** (téléphone → robot QrX16 → robot CH2019 → camp) jusqu'à **Star Command**, qui envoie QrX16. L'explorateur s'est effondré : le robot déploie sa civière, la glisse sous lui, le hisse à bord et le conduit jusqu'à l'hélisurface. Message pour le grand public : même sans réseau, Oasis le garde relié à l'aide.

Fonctionnalités montrées, toutes présentes dans l'appli : la surveillance automatique de la vigilance (page Vie), l'envoi pair-à-pair sans serveur (Star Command), les robots QrX16 et CH2019.

### Comment elle est faite : 100 % en code, 100 % libre
- **3D : Three.js.** Tout est modélisé en code dans [`video/scene.js`](../video/scene.js) : dunes low-poly calculées par une fonction de bruit, l'explorateur, QrX16, CH2019, le camp, l'hélisurface, l'hélicoptère, la salle de Star Command. Les écrans (téléphone, QG) sont dessinés en direct sur des textures.
- **Personnages réalistes :** corps et animations **Quaternius** (« Universal Base Characters » et « Universal Animation Library », CC0), habillés en code (chemise, pantalon, bottes, ceinture) dans [`video/hero.js`](../video/hero.js) ; chapeau, lunettes, sac et gourde sont accrochés aux os du squelette. Chaque animation (marche, téléphone tenu dans la main, chute, corps inerte sur la civière de QrX16) est pilotée par le temps de l'image.
- **Désert :** textures de sable `sand_03` et `aerial_sand`, rochers `namaqualand_boulder_02/04` et tronc mort `dead_tree_trunk` de **Poly Haven** (CC0), ajoutés au sable procédural (rides, grains).
- **Image :** flou de mouvement et anticrénelage par accumulation de 4 sous-images décalées, profondeur de champ, bloom, étalonnage, ciel physique qui passe à l'heure dorée.
- **Rendu image par image** ([`video/render.js`](../video/render.js)) : un navigateur sans interface (Puppeteer) calcule l'image *n* au temps *n*/30 (rien ne dépend de l'horloge, donc chaque rendu est identique), et les images sont envoyées à **ffmpeg** (H.264, yuv420p, `+faststart`).
- **Voix off : Piper**, synthèse vocale libre qui tourne en local, voix française « siwis » (CC BY 4.0).
- **Musique et bruitages synthétisés en code** ([`video/audio.js`](../video/audio.js)) : nappes d'accords, pulsation qui accélère pendant l'alerte, vent, battements de cœur, vibration du téléphone, « pings » pair-à-pair, moteur du robot, rotor de l'hélicoptère. Aucun échantillon externe.
- **Plan final :** contre-jour sur l'hélisurface puis mouvement de grue vers les dunes ; la marque d'Oasis se dessine (trois appareils reliés en anneau autour d'une goutte d'eau : le réseau pair-à-pair qui protège l'oasis).
- **Affiche :** [`video/poster.webp`](../video/poster.webp), image du plan à 25,6 s (`node render.js --still 25.6 --q subs=0`, puis WebP 800 px).
- Le découpage (plans, voix, sous-titres) est dans [`video/timeline.json`](../video/timeline.json) ; la vidéo a des sous-titres français incrustés.

### Refaire la vidéo
```sh
cd video && npm install
pip install piper-tts   # puis télécharger fr_FR-siwis-medium.onnx (+ .json) de rhasspy/piper-voices dans video/voice/
# ressources CC0 (non versionnées, dans video/assets/) :
#  - Quaternius (itch.io, gratuit) : dézipper « Universal Base Characters [Standard] » dans assets/ubc/
#    et « Universal Animation Library [Standard] » dans assets/ual/
node tools/ph.mjs textures 2k assets/tex sand_03 aerial_sand
node tools/ph.mjs models 1k assets/models namaqualand_boulder_02 namaqualand_boulder_04 dead_tree_trunk wild_rooibos_bush searsia_lucida
# + masques alpha des deux plantes (Alpha 1k) dans assets/models/<id>/textures/<id>_alpha_1k.jpg
node build.js out/none.mp4   # voix + musique (out/mix.wav)
node render.js --q mb=4     # images -> out/video.mp4 (options : --still 12.5, --from 630 --to 900 pour ne refaire qu'un passage, --q "char=old&sand=0&rocks=0&dust=0")
node build.js               # mixage + assemblage -> out/oasis-televora.mp4
```

**Licence :** la vidéo est sous CC BY 4.0 (Équipe Cods), le code sous MIT. Crédits : voir [`CREDITS.md`](../CREDITS.md).
