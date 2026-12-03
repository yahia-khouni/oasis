## Défi TELEVORA : la vidéo de 30 secondes

**« Oasis — même hors réseau, jamais seul. »** MP4 1920×1080, 30 i/s, exactement 30 s, son stéréo.

### L'histoire
Namib, 47 °C. L'explorateur marche, ralentit, vacille. Sur son téléphone, **Oasis** remarque que ses réactions ralentissent et lève une alerte. Il n'y a **aucun réseau** : l'alerte passe **d'appareil à appareil** (téléphone → robot QrX16 → robot CH2019 → camp) jusqu'à **Star Command**, qui envoie QrX16. Le robot conduit l'explorateur jusqu'à l'hélisurface. Message pour le grand public : même sans réseau, Oasis le garde relié à l'aide.

Fonctionnalités montrées, toutes présentes dans l'appli : la surveillance automatique de la vigilance (page Vie), l'envoi pair-à-pair sans serveur (Star Command), les robots QrX16 et CH2019.

### Comment elle est faite : 100 % en code, 100 % libre
- **3D : Three.js.** Tout est modélisé en code dans [`video/scene.js`](../video/scene.js) : dunes low-poly calculées par une fonction de bruit, l'explorateur, QrX16, CH2019, le camp, l'hélisurface, l'hélicoptère, la salle de Star Command. Les écrans (téléphone, QG) sont dessinés en direct sur des textures.
- **Rendu image par image** ([`video/render.js`](../video/render.js)) : un navigateur sans interface (Puppeteer) calcule l'image *n* au temps *n*/30 (rien ne dépend de l'horloge, donc chaque rendu est identique), et les images sont envoyées à **ffmpeg** (H.264, yuv420p, `+faststart`).
- **Voix off : Piper**, synthèse vocale libre qui tourne en local, voix française « siwis » (CC BY 4.0).
- **Musique et bruitages synthétisés en code** ([`video/audio.js`](../video/audio.js)) : nappes d'accords, pulsation qui accélère pendant l'alerte, vent, battements de cœur, vibration du téléphone, « pings » pair-à-pair, moteur du robot, rotor de l'hélicoptère. Aucun échantillon externe.
- Le découpage (plans, voix, sous-titres) est dans [`video/timeline.json`](../video/timeline.json) ; la vidéo a des sous-titres français incrustés.

### Refaire la vidéo
```sh
cd video && npm install
pip install piper-tts   # puis télécharger fr_FR-siwis-medium.onnx (+ .json) de rhasspy/piper-voices dans video/voice/
node build.js out/none.mp4   # voix + musique (out/mix.wav)
node render.js              # images -> out/video.mp4
node build.js               # mixage + assemblage -> out/oasis-televora.mp4
```

**Licence :** la vidéo est sous CC BY 4.0 (Équipe Cods), le code sous MIT. Crédits : voir [`CREDITS.md`](../CREDITS.md).
