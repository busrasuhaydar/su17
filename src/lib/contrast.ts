// Contrast guard: text that sits straight on the glass (no light pill/button/field of its own) is checked against the
// background tone (html.bg-dark) and recoloured when it would not read: `ink-fix` (plain text) or `ink-acc` (coloured text).
const SKIP = '.btn, .chip, .badge, input, textarea, select, .blocks, .rt, [contenteditable], .no-i18n .btn, svg, canvas, img';
const GLASS = '.glass.panel, .cr-hero, .cb-left, .cb-scroll, body';

function rgb(c: string): [number, number, number, number] | null {
  const m = c.match(/[\d.]+/g); if (!m) return null;
  const n = m.map(Number);
  if (c.startsWith('color(')) return [n[0] * 255, n[1] * 255, n[2] * 255, n[3] ?? 1];
  return [n[0], n[1], n[2], n[3] ?? 1];
}
const lum = (r: number, g: number, b: number) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

/** Luminance of what is really behind the text: the nearest own surface, or the glass (dark/light from the picture). null = picture/gradient, unknown. */
function surfaceLum(el: Element, dark: boolean): number | null {
  for (let p: Element | null = el; p; p = p.parentElement) {
    if (p.matches(GLASS)) return dark ? 0.15 : 0.85;
    const cs = getComputedStyle(p);
    if (cs.backgroundImage !== 'none') return null;
    const bg = rgb(cs.backgroundColor);
    if (bg && bg[3] > 0.35) {
      const l = lum(bg[0], bg[1], bg[2]);
      return bg[3] >= 0.85 ? l : l * bg[3] + (dark ? 0.15 : 0.85) * (1 - bg[3]);
    }
  }
  return dark ? 0.15 : 0.85;
}

function check() {
  const dark = document.documentElement.classList.contains('bg-dark');
  for (const el of document.querySelectorAll<HTMLElement>('.cb-left *, .cb-scroll .main *')) {
    if (el.closest(SKIP)) continue;
    if (!Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent!.trim())) continue;
    el.classList.remove('ink-fix', 'ink-acc', 'ink-on-dark', 'ink-on-light');
    const cs = getComputedStyle(el);
    const fill = cs.webkitTextFillColor && !/,\s*0\)$/.test(cs.webkitTextFillColor) ? cs.webkitTextFillColor : cs.color;
    const c = rgb(fill); if (!c || c[3] === 0) continue;
    const s = surfaceLum(el, dark); if (s === null) continue;
    const l = lum(c[0], c[1], c[2]);
    if (Math.abs(l - s) >= 0.42) continue;
    const sat = Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]);
    if (sat > 70) { el.classList.add('ink-acc'); continue; }
    el.classList.add(s < 0.5 ? 'ink-on-dark' : 'ink-on-light');
  }
}

let t = 0;
const later = () => { clearTimeout(t); t = window.setTimeout(() => { obs.disconnect(); check(); watch(); }, 350); };
const obs = new MutationObserver(later);
const watch = () => {
  obs.observe(document.body, { childList: true, subtree: true, characterData: true });
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
};
export function startContrastGuard() { watch(); later(); }
