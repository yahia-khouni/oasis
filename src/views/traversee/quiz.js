// Desert-survival quiz, 10 questions, FR/EN, offline. State survives a language switch. Owner: Asma.
import { icon } from '../../core/icons.js';
const S = {
  fr: { title: 'Quiz du désert', intro: '10 questions pour survivre dans le Namib… et sous la Manche !', start: '▶ Commencer', next: 'Question suivante →',
    q: 'Question {i} / {n}', yes: '✅ Bravo !', no: '❌ Raté…', end: 'Résultat : {n} / {t}', again: '↻ Recommencer',
    r3: 'Expert du désert ! Tu peux partir avec l’explorateur.', r2: 'Bien joué, encore un peu d’entraînement.', r1: 'Le désert, ça s’apprend : rejoue !' },
  en: { title: 'Desert quiz', intro: '10 questions to survive in the Namib… and under the Channel!', start: '▶ Start', next: 'Next question →',
    q: 'Question {i} / {n}', yes: '✅ Well done!', no: '❌ Missed…', end: 'Result: {n} / {t}', again: '↻ Play again',
    r3: 'Desert expert! You can go with the explorer.', r2: 'Well played, a bit more practice.', r1: 'The desert takes learning: play again!' },
};

// [question fr, en], answers [[fr, en]...] (first is right; shuffled at display), [why fr, en]
const Q = [
  [['Combien d’eau boire par heure de marche en pleine chaleur ?', 'How much water per hour of walking in the heat?'],
    [['Environ 1 litre', 'About 1 litre'], ['Un verre', 'One glass'], ['5 litres', '5 litres']],
    ['Environ 0,5 à 1 L par heure, par petites gorgées, avant d’avoir soif.', 'About 0.5 to 1 L an hour, in small sips, before feeling thirsty.']],
  [['Quel est le meilleur moment pour marcher dans le désert ?', 'When is the best time to walk in the desert?'],
    [['Tôt le matin', 'Early in the morning'], ['À midi', 'At noon'], ['À 15 h', 'At 3 pm']],
    ['Le matin il fait plus frais ; à midi le sol peut dépasser 70 °C.', 'Mornings are cooler; at noon the ground can pass 70 °C.']],
  [['Quel signe peut annoncer un coup de chaleur ?', 'Which sign can mean heatstroke?'],
    [['Peau brûlante et confusion', 'Burning skin and confusion'], ['Avoir faim', 'Feeling hungry'], ['Éternuer', 'Sneezing']],
    ['Peau chaude, maux de tête, confusion : il faut se mettre à l’ombre, se rafraîchir et appeler les secours.', 'Hot skin, headache, confusion: get into the shade, cool down and call for help.']],
  [['Le désert du Namib est…', 'The Namib desert is…'],
    [['L’un des plus anciens déserts du monde', 'One of the oldest deserts in the world'], ['Le plus froid du monde', 'The coldest in the world'], ['En Asie', 'In Asia']],
    ['Il existe depuis au moins 55 millions d’années, en Namibie (Afrique australe).', 'It has existed for at least 55 million years, in Namibia (southern Africa).']],
  [['Tu vois un serpent sur le chemin. Que fais-tu ?', 'You see a snake on the path. What do you do?'],
    [['Je m’éloigne lentement', 'I move away slowly'], ['Je l’attrape', 'I catch it'], ['Je lui lance du sable', 'I throw sand at it']],
    ['Calme et distance : un serpent mord surtout quand il a peur. Le robot CH2019 donne l’alerte au camp.', 'Calm and distance: snakes mostly bite when scared. The CH2019 robot raises the alarm at camp.']],
  [['Pourquoi porter des vêtements longs et clairs ?', 'Why wear long, light-coloured clothes?'],
    [['Ils protègent du soleil', 'They protect from the sun'], ['Pour être à la mode', 'To look trendy'], ['Pour avoir plus chaud', 'To feel warmer']],
    ['Le clair renvoie la lumière et le tissu évite les coups de soleil et garde la sueur.', 'Light colours reflect sunlight and fabric prevents sunburn and keeps sweat in.']],
  [['Dans le Namib, d’où certains scarabées tirent-ils leur eau ?', 'In the Namib, where do some beetles get their water?'],
    [['Du brouillard venu de l’océan', 'From fog coming off the ocean'], ['De la pluie tous les jours', 'From daily rain'], ['Des glaciers', 'From glaciers']],
    ['Le brouillard de l’Atlantique se dépose en gouttes sur leur dos, qu’ils boivent.', 'Atlantic fog settles as droplets on their backs, which they drink.']],
  [['Une tempête de sable arrive. Que faire ?', 'A sandstorm is coming. What do you do?'],
    [['M’abriter et protéger nez et yeux', 'Take shelter, cover nose and eyes'], ['Continuer à marcher', 'Keep walking'], ['Monter sur une dune', 'Climb a dune']],
    ['On s’abrite, on se couvre le visage et on attend. Le Cockpit d’Oasis prévient à l’avance.', 'Shelter, cover your face and wait. The Oasis Cockpit warns you in advance.']],
  [['À quoi sert une balise de détresse satellite ?', 'What is a satellite distress beacon for?'],
    [['Envoyer sa position aux secours sans réseau', 'Sending your position to rescuers with no network'], ['Écouter de la musique', 'Listening to music'], ['Recharger le téléphone', 'Charging the phone']],
    ['Elle passe par satellite, là où le téléphone ne capte pas.', 'It goes through satellites, where phones have no signal.']],
  [['Quelle est la longueur du tunnel sous la Manche ?', 'How long is the Channel Tunnel?'],
    [['Environ 50 km', 'About 50 km'], ['5 km', '5 km'], ['500 km', '500 km']],
    ['50 km, dont 38 sous la mer : le plus long tunnel sous-marin du monde.', '50 km, 38 of them under the sea: the longest undersea tunnel in the world.']],
];

const q = { phase: 'intro', i: 0, ok: 0, picked: null, order: [] };
let view = null;

const fill = (s, v = {}) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
const shuffle = () => Q.map((x) => [0, 1, 2].sort(() => Math.random() - 0.5));

function render() {
  if (!view) return;
  const { el, lang } = view, s = S[lang] || S.fr, k = lang === 'en' ? 1 : 0;
  if (q.phase === 'intro') {
    el.innerHTML = `<h3 class="sec-title">${icon('quiz')} ${s.title}</h3><p>${s.intro}</p><button type="button" class="btn btn-primary btn-block" data-q="start">${s.start}</button>`;
    return;
  }
  if (q.phase === 'done') {
    const r = q.ok >= 8 ? 'r3' : q.ok >= 5 ? 'r2' : 'r1';
    el.innerHTML = `<h3 class="sec-title">${icon('quiz')} ${s.title}</h3><p class="trav-score" aria-live="polite">${'⭐'.repeat(r === 'r3' ? 3 : r === 'r2' ? 2 : 1)} ${fill(s.end, { n: q.ok, t: Q.length })}</p>
      <p>${s[r]}</p><button type="button" class="btn btn-primary btn-block" data-q="start">${s.again}</button>`;
    return;
  }
  const [qq, answers, why] = Q[q.i], ord = q.order[q.i];
  el.innerHTML = `<h3 class="sec-title">${icon('quiz')} ${s.title}</h3><p class="small muted">${fill(s.q, { i: q.i + 1, n: Q.length })}</p>
    <div class="meter ok"><span style="width:${(q.i / Q.length) * 100}%"></span></div>
    <p class="trav-question" id="trav-q">${qq[k]}</p>
    <div class="stack" role="group" aria-labelledby="trav-q">${ord.map((a) => {
      const st = q.picked == null ? '' : a === 0 ? 'is-right' : a === q.picked ? 'is-wrong' : '';
      return `<button type="button" class="btn btn-block trav-answer ${st}" data-a="${a}" ${q.picked != null ? 'disabled' : ''}>${answers[a][k]}</button>`;
    }).join('')}</div>
    ${q.picked != null ? `<p aria-live="polite"><b>${q.picked === 0 ? s.yes : s.no}</b> ${why[k]}</p>
      <button type="button" class="btn btn-primary btn-block" data-q="next">${s.next}</button>` : ''}`;
}

function onClick(e) {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.q === 'start') Object.assign(q, { phase: 'play', i: 0, ok: 0, picked: null, order: shuffle() });
  else if (b.dataset.q === 'next') { q.i++; q.picked = null; if (q.i >= Q.length) q.phase = 'done'; }
  else if (b.dataset.a != null && q.picked == null) { q.picked = Number(b.dataset.a); if (q.picked === 0) q.ok++; else navigator.vibrate?.(100); }
  else return;
  render();
  view?.el.querySelector('[data-q="next"], .trav-answer, [data-q="start"]')?.focus();
}

export function mountQuiz(el, ctx) {
  view = { el, lang: ctx.lang };
  el.addEventListener('click', onClick);
  render();
  return () => { el.removeEventListener('click', onClick); view = null; };
}
