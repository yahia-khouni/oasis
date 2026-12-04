// i18n: French first, English second. Views bring their own `strings`; core strings are the fallback.
const core = {
  fr: {
    'nav.mission': 'Mission', 'nav.cockpit': 'Cockpit', 'nav.checklist': 'Checklist', 'nav.vie': 'Vie', 'nav.hq': 'QG',
    'nav.traversee': 'Traversée', 'nav.robots': 'Robots',
    'skip': 'Aller au contenu', 'theme': 'Changer de thème', 'lang.switch': 'Switch to English',
    'net.online': 'En ligne', 'net.degraded': 'Réseau dégradé', 'net.offline': 'Hors réseau',
    'peers.alone': 'Seul', 'peers.n': '{n} pair(s)',
    'alone.title': 'Aucun autre appareil trouvé', 'alone.body': 'Ouvrez Oasis avec le même lien sur un autre appareil connecté au même réseau (même Wi-Fi ou partage de connexion). Certains réseaux mobiles bloquent les connexions directes entre appareils.',
    'pending': '{n} modif. en attente',
    'close': 'Fermer', 'loading': 'Chargement…',
    'wip.title': 'En construction', 'wip.body': 'Cette page arrive dans la nuit.',
    'error.title': 'Cette page a rencontré un problème', 'error.body': 'Le reste d’Oasis fonctionne. Détail : {msg}',
    'eroom.page': 'Page', 'eroom.session': 'Session', 'eroom.budget': 'budget', 'eroom.ref': 'page de référence',
    'eroom.ok': 'poids ≤ ⅔ de la page précédente ou ≤ seuil', 'eroom.ko': 'au-dessus du budget',
    'eroom.lite': 'version sobre', 'eroom.full': 'Afficher la version complète', 'eroom.forced': 'version complète demandée',
    'eroom.transfer': 'transféré', 'eroom.help': 'Comment est mesuré le poids ?', 'eroom.offline': 'dont {n} de préparation hors ligne',
    'eroom.explain': 'EROOM : chaque changement de page doit peser au plus les ⅔ de la page précédente, ou moins que notre seuil de {th}. Le poids d’une page est la taille de toutes les ressources demandées pendant qu’elle est affichée, comptées à leur taille compressée (gzip, telle que le serveur les envoie), même quand elles viennent du cache : le cache ne rend pas une page « gratuite ». « Transféré » indique ce qui a réellement circulé sur le réseau. Pour tenir le budget, chaque page existe en version complète et en version sobre, choisie automatiquement. Un rechargement complet démarre un nouveau parcours. Hors ligne, rien n’est téléchargé en cachette : les pages sont gardées au fil de la visite, et le bouton « Préparer la sortie » télécharge le reste à votre demande ; ce téléchargement est affiché à part dans le total de la session. Les échanges pair-à-pair (WebRTC) ne sont pas des pages et ne sont pas comptés.',
  },
  en: {
    'nav.mission': 'Mission', 'nav.cockpit': 'Cockpit', 'nav.checklist': 'Checklist', 'nav.vie': 'Life', 'nav.hq': 'HQ',
    'nav.traversee': 'Crossing', 'nav.robots': 'Robots',
    'skip': 'Skip to content', 'theme': 'Change theme', 'lang.switch': 'Passer en français',
    'net.online': 'Online', 'net.degraded': 'Poor network', 'net.offline': 'Offline',
    'peers.alone': 'Alone', 'peers.n': '{n} peer(s)',
    'alone.title': 'No other device found', 'alone.body': 'Open Oasis with the same link on another device on the same network (same Wi-Fi or hotspot). Some mobile networks block direct connections between devices.',
    'pending': '{n} edit(s) pending',
    'close': 'Close', 'loading': 'Loading…',
    'wip.title': 'Under construction', 'wip.body': 'This page is coming tonight.',
    'error.title': 'This page ran into a problem', 'error.body': 'The rest of Oasis still works. Detail: {msg}',
    'eroom.page': 'Page', 'eroom.session': 'Session', 'eroom.budget': 'budget', 'eroom.ref': 'reference page',
    'eroom.ok': 'weight ≤ ⅔ of previous page or ≤ threshold', 'eroom.ko': 'over budget',
    'eroom.lite': 'light version', 'eroom.full': 'Show the full version', 'eroom.forced': 'full version requested',
    'eroom.transfer': 'transferred', 'eroom.help': 'How is weight measured?', 'eroom.offline': 'incl. {n} offline preparation',
    'eroom.explain': 'EROOM: each page change must weigh at most ⅔ of the previous page, or less than our threshold of {th}. A page’s weight is the size of every resource requested while it is shown, counted at its compressed size (gzip, as the server sends it), even when it comes from cache: caching doesn’t make a page “free”. “Transferred” shows what really went over the network. To stay within budget, every page has a full and a light version, chosen automatically. A full reload starts a new journey. Nothing is downloaded behind your back for offline use: pages are kept as you visit them, and the “Prepare the outing” button downloads the rest when you ask; that download is shown separately in the session total. Peer-to-peer exchanges (WebRTC) are not pages and are not counted.',
  },
};

let lang = localStorage.getItem('oasis.lang') === 'en' ? 'en' : 'fr';
document.documentElement.lang = lang;

export const getLang = () => lang;

export function setLangValue(l) {
  lang = l === 'en' ? 'en' : 'fr';
  localStorage.setItem('oasis.lang', lang);
  document.documentElement.lang = lang;
}

function fill(s, vars) {
  return vars ? String(s).replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m)) : s;
}

/** Build a translator for a view's strings (falls back to French, then core, then the key). */
export function makeT(strings) {
  return (key, vars) =>
    fill(strings?.[lang]?.[key] ?? strings?.fr?.[key] ?? core[lang][key] ?? core.fr[key] ?? key, vars);
}

export const t = makeT(null);

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function fmtBytes(n) {
  const v = n / 1024;
  return new Intl.NumberFormat(lang, { maximumFractionDigits: v < 10 ? 1 : 0 }).format(v) + (lang === 'fr' ? ' Ko' : ' KB');
}
