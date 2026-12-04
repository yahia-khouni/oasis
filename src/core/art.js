import '../styles/art.css';
// Shared desert illustration (Mission and Cockpit heroes): inline SVG, colours set by the .h-* classes in styles/art.css.
// Hero illustration: hand-drawn SVG (about 1 KB compressed, no image file), colours from the theme. Decorative.
// Namib dunes with a lit face and a shaded face, sand ripples, a rock and the explorer (hat, backpack, bedroll, pole).
export const HERO = `<svg class="mission-art" viewBox="0 0 1000 400" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
  <defs><radialGradient id="m-glow"><stop offset="0" class="g0"/><stop offset="1" class="g1"/></radialGradient></defs>
  <circle cx="610" cy="160" r="200" fill="url(#m-glow)"/><circle class="h-sun" cx="610" cy="160" r="54"/>
  <path class="h-bird" d="M700 120q8-7 15 0q7-7 15 0M742 142q6-5 11 0q5-5 11 0" fill="none" stroke-width="2.4" stroke-linecap="round"/>
  <path class="h-far" d="M0 250C160 220 300 205 420 200s180-30 260-50l320-40V400H0z"/>
  <path class="h-lit" d="M440 400C560 340 700 220 790 136Q838 90 872 82C878 170 860 280 930 400z"/><path class="h-shade" d="M872 82C920 96 970 122 1000 140V400h-70C860 280 878 170 872 82z"/>
  <path class="h-lit2" d="M120 400C260 330 420 244 520 200q36-16 60-18c8 70-14 150 40 218z"/><path class="h-shade2" d="M580 182c80 16 200 104 320 218H620c-54-68-32-148-40-218z"/>
  <path class="h-c" d="M0 330c140-30 260-30 380-12s180 12 260 0 160-6 240 12l120 20v50H0z"/>
  <path class="h-crest" d="M0 330c140-30 260-30 380-12s180 12 260 0" fill="none" stroke-width="2"/>
  <path class="h-rip" d="M80 352c80-12 160-14 250-6M140 370c90-12 190-14 290-6M40 388c90-10 190-12 290-6M480 352c60-8 110-8 160-2" fill="none" stroke-width="1.6"/>
  <path class="h-d" d="M0 372c120-17 250-20 380-8s180 20 260 36H0z"/>
  <path class="h-rock" d="M640 400l28-40 22-16 26-22 26-10 18-14 30-6h56l26 6 18 10 15 8 17 18 18 18 22 22 28 28z"/>
  <path class="h-rock2" d="M872 296l18 10 15 8 17 18 18 18 22 22 28 28H892l-6-40 4-34z"/><path class="h-rock3" d="M716 322l26-10 18-14 30-6h56l-30 18-40 10-26 14-50 18z"/>
  <path class="h-crack" d="M760 332l18 22M836 326l-10 30M700 372l26-8M905 340l10 26" fill="none" stroke-width="2" stroke-linecap="round"/>
  <g class="h-man" transform="translate(824 292) scale(.92)">
    <path d="M-26 2l10-88" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <rect x="7" y="-91" width="16" height="36" rx="5"/><rect x="5" y="-99" width="20" height="9" rx="4.5"/>
    <path d="M-10-53l-2 27 1 23h7v-23l3-24zM1-50l4 22 5 24h7l-5-24-2-25zM-13-4h10v4h-12zM9-5h10l1 5H8z"/>
    <path d="M-11-91c-2 11-2 27 0 39h22c1-12 1-28-1-39-6-3-15-3-21 0zM-5-96h10l1 5H-6z"/>
    <path d="M-9-88c-6 8-10 18-11 26l5 2c2-10 6-18 9-24zM9-86c4 8 5 16 4 24H9z"/><circle cx="-18" cy="-60" r="3"/>
    <circle cx="0" cy="-102" r="7"/><ellipse cx="0" cy="-109.5" rx="15.5" ry="2.6"/><path d="M-8-110c0-10 2-12 8-12s8 2 8 12z"/>
    <path class="h-rim" d="M-11.5-90c-2 11-2 26-.5 37M-15.5-110h7M-7-104c-1-3 0-5 2-7" fill="none" stroke-width="1.3"/>
  </g>
</svg>`;

