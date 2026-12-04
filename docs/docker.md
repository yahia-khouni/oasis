## Défi dRAMe : la plus petite image Docker

**Image :** `ghcr.io/yahia-khouni/oasis:latest` (linux/amd64 et linux/arm64) · **Dockerfile :** [`docker/Dockerfile`](../docker/Dockerfile)

```sh
docker run --rm -p 8080:80 ghcr.io/yahia-khouni/oasis
# puis ouvrir http://localhost:8080  (fonctionne sans internet)
```

**Taille : 85,7 Ko sur le disque** (85 694 octets, `docker image inspect --format {{.Size}}` ; la colonne de `docker images` sous Docker Desktop affiche davantage car le magasin containerd additionne blob compressé et version décompressée). Première version : 122 Ko, avant l’allègement de la bibliothèque pair-à-pair.

L'image ne contient **qu'un seul fichier** : `/oasis`, un serveur HTTP statique qui contient lui-même tout le site.

### Comment
1. **Un site léger dès le départ** : JavaScript sans framework, construit avec Vite ; chaque page est un module chargé à la demande.
2. **Build multi-étapes** : Node construit le site, Alpine compresse et compile, et l'image finale part de `FROM scratch` (aucun système, aucun shell).
3. **Un serveur sans libc** ([`docker/server.c`](../docker/server.c), ~100 lignes) : il appelle directement le noyau Linux (`socket`, `bind`, `accept`, `clone`, `write`) en assembleur intégré, pour x86_64 et arm64. Compilé avec `clang -Os -nostdlib -static`, lié avec `lld` (`--gc-sections`, `-N`, sans build-id), puis `strip` : environ 2 Ko de code.
4. **Le site est intégré au binaire** : chaque fichier est compressé avec **zopfli** (gzip compatible, ~5 % plus petit que `gzip -9`) puis inclus avec `.incbin` ([`docker/pack.sh`](../docker/pack.sh)). Pas de système de fichiers à embarquer : un seul fichier dans la couche, donc pas d'en-têtes tar ni de blocs à moitié vides.
5. **Les fichiers restent compressés** : le serveur les envoie tels quels avec `Content-Encoding: gzip` et le bon `Content-Length` (que le compteur EROOM de l'appli lit). Tous les navigateurs acceptent gzip. Avec `curl`, ajouter `--compressed`.
6. **Robuste** : un processus fils par connexion (un client lent ne bloque pas les autres), pas de processus zombies, `docker stop` immédiat (SIGTERM géré), types MIME corrects, `/` → `index.html`, `GET` et `HEAD`, 404 sinon.
7. **Hors ligne** : rien n'est téléchargé au lancement, l'image contient tout. `localhost` est un contexte sécurisé : le service worker et les capteurs fonctionnent.

### Construire soi-même
```sh
docker build -f docker/Dockerfile -t oasis .
docker images oasis
docker run --rm -p 8080:80 oasis
```
GitHub Actions ([`.github/workflows/docker.yml`](../.github/workflows/docker.yml)) reconstruit et publie l'image à chaque push sur `main`.

Quant à P = NP : nous laissons la preuve en exercice au lecteur.
