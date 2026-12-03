// Keep keyboard focus across a re-render that replaces the focused element. Owner: Asma.
const ATTRS = ['data-tab', 'data-o', 'data-v', 'data-f', 'data-charge', 'data-confirm', 'data-unpack', 'data-launch', 'data-stop', 'data-speed', 'data-ev', 'data-net', 'data-act', 'data-val', 'data-refresh', 'data-gps'];
export function keepFocus(root, render) {
  const a = document.activeElement;
  let sel = null;
  if (a && a !== root && root.contains(a)) {
    const own = ATTRS.filter((n) => a.hasAttribute(n)).map((n) => `[${n}="${CSS.escape(a.getAttribute(n))}"]`).join('');
    const holder = a.closest('[data-id]');
    if (!own && a.tagName === 'SUMMARY' && holder) sel = `[data-id="${CSS.escape(holder.dataset.id)}"] summary`;
    else if (own) sel = (holder ? `[data-id="${CSS.escape(holder.dataset.id)}"] ` : '') + a.tagName.toLowerCase() + own;
  }
  render();
  if (sel && !root.contains(document.activeElement)) root.querySelector(sel)?.focus();
}
