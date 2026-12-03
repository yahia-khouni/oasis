## Checklist & sorties (`#/checklist`)

### Protocoles et tâches récurrentes
13 protocoles réalistes pour la mission « Seul dans le Namib » : bilan de santé, pouls, hydratation, réserve d'eau, filtre à eau, batteries, réfrigérateur des médicaments, vacation avec Star Command, panneaux solaires, éolienne, entretien de QrX16, capteurs de CH2019, inspection du camp.
- Chacun a une **fréquence**, la **spécification de la mission** (étapes à suivre) et, si besoin, une **plage acceptable** (ex. réserve d'eau ≥ 20 L, réfrigérateur 2–8 °C, pneus de QrX16 1,6–2,2 bar).
- Statut **calculé automatiquement** : ✅ à jour / 🕒 à faire / ⏰ en retard / ⚠️ hors norme, trié par urgence, avec « fait il y a 3 h · prochain dans 9 h ».
- **Confirmer** enregistre l'heure et la valeur mesurée. Une valeur hors plage est signalée tout de suite et **envoyée à Star Command** comme alerte.

### Préparer une sortie : « Prêt à partir ? »
- On choisit la sortie : **durée** (2 h à 4 jours), **à pied ou avec QrX16**, **difficulté**. Le **kit requis est généré** : eau calculée pour la chaleur (≈ 1 L/h + réserve), rations, communication, sécurité, technique ; bivouac et chargeur solaire seulement pour plusieurs jours, plaques de désensablage pour les terrains difficiles, télécommande et robot seulement avec QrX16.
- Pour chaque objet, deux vérifications : **dans le sac** ET **fonctionne** ; pour ce qui se charge, un **niveau minimum** (radio ≥ 80 %, frontale ≥ 50 %…).
- **Automatique quand c'est possible** : la batterie du téléphone lui-même (Battery API, sur Android/Chrome), la batterie de QrX16 lue en direct depuis le robot, les objets vérifiés par Star Command à distance (« vérifié par le QG »).
- Un grand verdict **« Prêt à partir »** ou **« Pas encore prêt : 2 points »** qui ne liste **que ce qui manque** (« Radio VHF : chargée à 45 % (min. 80 %) »), avec le rappel météo du Cockpit.

### Collaboratif (Débranchez le serveur)
La sortie (`outing`), le sac (`checklist`) et les protocoles (`tasks`) sont des données partagées en pair-à-pair : Star Command peut préparer ou vérifier le sac avec l'explorateur, chacun voit les modifications de l'autre, même faites hors ligne (synchronisées à la reconnexion).
