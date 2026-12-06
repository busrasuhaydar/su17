// Kristal sahne çalışma zamanı: tek tam ekran WebGL2 tuvali.
// DOM'daki [data-glass] öğelerinin konumları her karede ölçülür ve shader'a cam levha olarak verilir.
// Arkaplan: public/arkaplan.webp bir kez dokuya yüklenir ("cover"; mobilde şatoya odaklı). Cam geçişi ≤30 fps (mobilde 24),
// sekme gizliyken durur, "hareketi azalt" ve sade modda yalnızca değişiklik olunca tek kare çizilir. WebGL2 yoksa html.no-gl → CSS cam + CSS arkaplan.
import { BLOOM, BLUR, BOX, BRIGHT, GLASS, MAX_SLABS, VERT } from './shaders';
import { BOOK_FIT, bookTop, isTall, TALL_W } from './tallBook';
import { getPref } from '../lib/prefs';

// Görselde şatonun yeri (0..1, sol üst köken): gövde x 0.67–0.95, taban y≈0.62
const CASTLE0 = { x: 0.78, base: 0.62 };
let CASTLE = CASTLE0;
let custom = false;
/** Dar (dikey) ekranda görselin şato tarafına, geniş ekranda ortasına odaklan. CSS yedeği de aynı değeri kullanır (--bg-x). */
const focusX = (va: number) => { if (custom) return 0.5; const t = Math.min(Math.max((va - 0.5) / 1.2, 0), 1); return 0.5 + 0.32 * (1 - t * t * (3 - 2 * t)); };

type Kind = { r: number; bevel: number; frost: number; milk: number; thick: number; shadow: number; rim: number; irid: number };
const KINDS: Record<string, Kind> = {
  cover: { r: 34, bevel: 30, frost: 0, milk: 0, thick: 34, shadow: 1, rim: 1.35, irid: 0.8 },
  page: { r: 26, bevel: 22, frost: 0, milk: 0, thick: 28, shadow: 0.8, rim: 1.3, irid: 0.5 },
  left: { r: 26, bevel: 22, frost: 0, milk: 0, thick: 28, shadow: 0.8, rim: 1.3, irid: 0.6 },
  spine: { r: 14, bevel: 9, frost: 0, milk: 0, thick: 18, shadow: 0, rim: 1.1, irid: 1 },
  dock: { r: 30, bevel: 14, frost: 0.25, milk: 0.08, thick: 18, shadow: 0.9, rim: 1, irid: 0.7 },
  bar: { r: 22, bevel: 10, frost: 0, milk: 0, thick: 12, shadow: 0, rim: 0.8, irid: 0.6 },
  box: { r: 22, bevel: 9, frost: 0.1, milk: 0.03, thick: 16, shadow: 0, rim: 0.95, irid: 0.8 },
  window: { r: 28, bevel: 14, frost: 0, milk: 0, thick: 22, shadow: 0, rim: 1, irid: 0.9 },
};

export const crystal = {
  turning: false,
  /** page turn: the live page being replaced, whichever element lies under the sheet, and the fold line (screen px + normal) */
  live: null as Element | null,
  under: null as Element | null,
  cut: null as [number, number, number] | null,
  /** page turn running: the glass follows the paper, so no pane ever vanishes or pops back */
  hold(on: boolean, live: Element | null = null) { this.turning = on; this.live = live; this.under = null; this.cut = null; redraw(); },
  /** called for every step of the fold, in the same frame as the paper moves */
  fold(x: number, y: number, deg: number, under: Element | null) {
    const a = (deg * Math.PI) / 180, nx = Math.cos(a), ny = Math.sin(a);
    this.cut = [nx, ny, nx * x + ny * y]; this.under = under; redraw();
  },
};

let wake = () => {};
let loadBg: (url: string | null) => void = () => {};
try { if (localStorage.getItem('su:bgdark') === '1') document.documentElement.classList.add('bg-dark'); } catch { /* */ }
let pendingBg: string | null | undefined;
/** Arkaplan görselini değiştir (null = varsayılan şato). Sahne kurulmadan çağrılırsa bekletilir. */
export function setBackground(url: string | null) { pendingBg = url; loadBg(url); }
let redraw = () => {};

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
  return s;
}
function program(gl: WebGL2RenderingContext, fs: string) {
  const p = gl.createProgram()!;
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, VERT));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
  gl.bindAttribLocation(p, 0, 'aPos');
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link');
  return p;
}

export function startCrystal(canvas: HTMLCanvasElement): () => void {
  const setFocus = () => document.documentElement.style.setProperty('--bg-x', `${(focusX(innerWidth / innerHeight) * 100).toFixed(1)}%`);
  setFocus();
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  if (!gl) { document.documentElement.classList.add('no-gl'); return () => {}; }
  let glassP: WebGLProgram, boxP: WebGLProgram, blurP: WebGLProgram, brightP: WebGLProgram, bloomP: WebGLProgram;
  try { glassP = program(gl, GLASS); boxP = program(gl, BOX); blurP = program(gl, BLUR); brightP = program(gl, BRIGHT); bloomP = program(gl, BLOOM); } catch (e) {
    console.warn('Crystal shader failed to compile', e); document.documentElement.classList.add('no-gl'); return () => {};
  }
  document.documentElement.classList.add('gl');
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  // arkaplan görseli: yüklenene kadar CSS arkaplanı (aynı görsel) görünür
  const tex = gl.createTexture()!;
  let loaded = false, imgW = 1672, imgH = 941;
  // the liquid body of the glass: the picture blurred once per background (two gaussian passes), free afterwards
  const blurTex = gl.createTexture()!, blurTmp = gl.createTexture()!, fbo = gl.createFramebuffer()!;
  function bakeBlur() {
    const g = gl!, w = Math.min(imgW, 800), h = Math.max(1, Math.round((w * imgH) / imgW));
    g.useProgram(blurP);
    g.activeTexture(g.TEXTURE0);
    g.uniform1i(g.getUniformLocation(blurP, 'uSrc'), 0);
    g.uniform2f(g.getUniformLocation(blurP, 'uSize'), w, h);
    const step = g.getUniformLocation(blurP, 'uStep'), lod = g.getUniformLocation(blurP, 'uSrcLod');
    for (const t of [blurTmp, blurTex]) {
      g.bindTexture(g.TEXTURE_2D, t);
      g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, null);
      for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v);
    }
    g.bindFramebuffer(g.FRAMEBUFFER, fbo); g.viewport(0, 0, w, h);
    for (const [from, to, sx, sy, l] of [[tex, blurTmp, 1 / w, 0, Math.log2(imgW / w)], [blurTmp, blurTex, 0, 1 / h, 0]] as const) {
      g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, to, 0);
      g.bindTexture(g.TEXTURE_2D, from);
      g.uniform2f(step, sx, sy); g.uniform1f(lod, l);
      g.drawArrays(g.TRIANGLES, 0, 3);
    }
    g.bindFramebuffer(g.FRAMEBUFFER, null);
  }
  // bloom targets: the full scene, then two quarter-size glows
  const post = [gl.createTexture()!, gl.createTexture()!, gl.createTexture()!], postFbo = [gl.createFramebuffer()!, gl.createFramebuffer()!, gl.createFramebuffer()!];
  let postW = 0, postH = 0;
  function sizePost() {
    const g = gl!;
    if (postW === W && postH === H) return;
    postW = W; postH = H;
    post.forEach((t, i) => {
      g.bindTexture(g.TEXTURE_2D, t);
      g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, i ? Math.ceil(W / 4) : W, i ? Math.ceil(H / 4) : H, 0, g.RGBA, g.UNSIGNED_BYTE, null);
      for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v);
      g.bindFramebuffer(g.FRAMEBUFFER, postFbo[i]);
      g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0);
    });
    g.bindFramebuffer(g.FRAMEBUFFER, null);
  }
  function glow() {
    const g = gl!, w = Math.ceil(W / 4), h = Math.ceil(H / 4);
    const pass = (p: WebGLProgram, to: WebGLFramebuffer | null, from: WebGLTexture, vw: number, vh: number) => {
      g.useProgram(p); g.bindFramebuffer(g.FRAMEBUFFER, to); g.viewport(0, 0, vw, vh);
      g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, from);
      g.uniform1i(g.getUniformLocation(p, 'uSrc'), 0); g.uniform2f(g.getUniformLocation(p, 'uSize'), vw, vh);
    };
    pass(brightP, postFbo[1], post[0], w, h); g.drawArrays(g.TRIANGLES, 0, 3);
    for (const [from, to, sx, sy] of [[1, 2, 1.3 / w, 0], [2, 1, 0, 1.3 / h]]) {
      pass(blurP, postFbo[to], post[from], w, h);
      g.uniform2f(g.getUniformLocation(blurP, 'uStep'), sx, sy); g.uniform1f(g.getUniformLocation(blurP, 'uSrcLod'), 0);
      g.drawArrays(g.TRIANGLES, 0, 3);
    }
    pass(bloomP, null, post[0], W, H);
    g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, post[1]); g.uniform1i(g.getUniformLocation(bloomP, 'uGlow'), 1);
    g.drawArrays(g.TRIANGLES, 0, 3);
  }
  const U = (p: WebGLProgram, n: string) => gl.getUniformLocation(p, n);
  const gu = {
    sky: U(glassP, 'uSky'), blur: U(glassP, 'uBlur'), view: U(glassP, 'uView'), img: U(glassP, 'uImg'), lod: U(glassP, 'uLod'), bgLod: U(glassP, 'uBgLod'), res: U(glassP, 'uRes'), dpr: U(glassP, 'uDpr'), time: U(glassP, 'uTime'), light: U(glassP, 'uLight'), count: U(glassP, 'uCount'),
    rect: U(glassP, 'uRect'), shape: U(glassP, 'uShape'), opt: U(glassP, 'uOpt'), map: U(glassP, 'uMap'), clip: U(glassP, 'uClip'), turn: U(glassP, 'uTurn'), book: U(glassP, 'uBook'), stage: U(glassP, 'uStage'),
  };
  const bu = {
    sky: U(boxP, 'uSky'), blur: U(boxP, 'uBlur'), view: U(boxP, 'uView'), img: U(boxP, 'uImg'), bgLod: U(boxP, 'uBgLod'), res: U(boxP, 'uRes'), dpr: U(boxP, 'uDpr'), box: U(boxP, 'uBox'), k: U(boxP, 'uK'), rad: U(boxP, 'uRad'), fade: U(boxP, 'uFade'), cut: U(boxP, 'uCut'),
  };
  // keep in step with the selectors of "Crystal v7" at the end of crystal.css
  const BOXES = '.main :is(.glass.panel, .cr-hero, .card, .kcard, .opp-card, .page-card, .nft-card, .pcard, .proj-card, input.input, textarea.textarea, select.select, .routine, .idea-it, .now-card, .task-row, .aotd, .ha-quote, .stat, .fu-row, .tpl-row, .look-it, .def-box, .auto-build, .bk-drive, .acct-danger, .dropzone, .file-card, .bk-row, .month-grid)';
  type Slab = { x: number; y: number; w: number; h: number; r: number; cx0: number; cy0: number; cx1: number; cy1: number; side: number };
  type Part = 'flat' | 'hold' | 'live' | null;
  const partOf = (el: Element): Part => el.closest('.pf-flat') ? 'flat' : el.closest('.pf-hold') ? 'hold' : crystal.live?.contains(el) ? 'live' : null;
  /** 0 = whole pane, 1 = flat side of the fold, -1 = uncovered side, null = not visible now */
  const sideOf = (part: Part, holding: boolean): number | null => {
    if (!crystal.turning || !part) return 0;
    if (part === 'flat') return crystal.cut ? 1 : holding ? null : 0; // turning back, the sheet waits unseen over the old page
    if (part === 'hold') return crystal.cut ? -1 : 0;
    return crystal.cut && crystal.under === crystal.live ? -1 : null;
  };
  // speed: the element list and each radius are looked up once, and again only after the page changes
  let boxEls: { el: HTMLElement; clip: Element[]; r: number; part: Part }[] | null = null;
  let dirty = true; // the page changed: draw in the very next frame, so panes never lag behind their boxes
  const clippers = (el: Element) => { const out: Element[] = []; for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (s.overflowX !== 'visible' || s.overflowY !== 'visible') out.push(p); if (p.classList.contains('cb-scroll')) break; } return out; };
  /** every page box that is on screen, with the part of it that is visible inside the scroll area */
  function measureBoxes(): Slab[] {
    const fresh = !boxEls;
    boxEls ??= [...document.querySelectorAll<HTMLElement>(BOXES)].map((el) => ({ el, clip: clippers(el), r: parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, part: partOf(el) }));
    if (fresh) for (const { el } of boxEls) { ro.observe(el); const m = el.closest('.main'); if (m) ro.observe(m); }
    const out: Slab[] = [], areas = new Map<Element, DOMRect>();
    const holding = crystal.turning && boxEls.some((e) => e.part === 'hold' && e.el.isConnected);
    for (const { el, clip, r, part } of boxEls) {
      const side = sideOf(part, holding);
      if (side === null || (part && el.style.visibility === 'hidden')) continue;
      // inside a closed <details> (not its summary): hidden, yet the browser still reports a box → no glass
      if (el.parentElement?.closest('details:not([open])') && !el.closest('summary')) continue;
      // touch screens: boxes in scrolling content get CSS glass (WebGL lags one frame behind native scrolling = jitter)
      if (coarse && el.closest('.cb-scroll')) { if (!el.classList.contains('css-glass')) el.classList.add('css-glass'); continue; }
      const b = el.getBoundingClientRect();
      if (b.width < 8 || b.height < 8 || b.bottom < 0 || b.top > viewH) continue;
      let cx0 = Math.max(0, b.left), cy0 = Math.max(0, b.top), cx1 = Math.min(viewW, b.right), cy1 = Math.min(viewH, b.bottom);
      for (const c of clip) {
        let k = areas.get(c);
        if (!k) areas.set(c, (k = c.getBoundingClientRect()));
        cx0 = Math.max(cx0, k.left); cy0 = Math.max(cy0, k.top); cx1 = Math.min(cx1, k.right); cy1 = Math.min(cy1, k.bottom);
      }
      if (cx1 <= cx0 || cy1 <= cy0) continue;
      out.push({ x: b.left, y: b.top, w: b.width, h: b.height, r, cx0, cy0, cx1, cy1, side });
      if (out.length >= 240) break;
    }
    return out;
  }
  const rects = new Float32Array(MAX_SLABS * 4), shapes = new Float32Array(MAX_SLABS * 4), opts = new Float32Array(MAX_SLABS * 4), maps = new Float32Array(MAX_SLABS * 4), clips = new Float32Array(MAX_SLABS * 4);

  const coarse = matchMedia('(pointer: coarse)').matches;
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('simple');
  let dpr = 1, W = 0, H = 0, mobile = 0, viewW = innerWidth, viewH = innerHeight, lastW = innerWidth;
  // ekran uv (0..1, sol üst) → görsel uv:  iuv = uv * s + o   ("cover" + odak)
  let cs = { sx: 1, sy: 1, ox: 0, oy: 0 }, lodK = 0, bgLod = 0;
  function layout() {
    const vw = viewW, vh = viewH, va = vw / vh, ia = imgW / imgH;
    if (va > ia) { const sy = ia / va; cs = { sx: 1, sy, ox: 0, oy: (1 - sy) * 0.5 }; }
    else { const sx = va / ia; cs = { sx, sy: 1, ox: (1 - sx) * focusX(va), oy: 0 }; }
    const texPerCss = (imgW * cs.sx) / vw;                  // görselin 1 css px'e düşen doku sayısı
    bgLod = Math.max(0, Math.log2(texPerCss / dpr));        // küçültme varsa mip
    lodK = Math.max(0, Math.log2(texPerCss / 0.6));         // buzlanma genişliği önceki 0.6× gökyüzü dokusuyla aynı kalsın
  }
  // zooming (pinch or browser zoom) keeps the same layout and redraws the glass with more pixels, so edges and lights stay sharp
  const zoom = () => window.visualViewport?.scale ?? 1;
  function resize() {
    viewW = innerWidth;
    // normal view stays light (1.5 / 1.25); only zooming in buys more pixels, within a budget the GPU can hold
    const base = Math.min(window.devicePixelRatio || 1, coarse ? 1.25 : 1.5);
    const budget = Math.sqrt((coarse ? 3e6 : 4.5e6) / Math.max(1, innerWidth * Math.max(viewH, innerHeight)));
    dpr = zoom() > 1.001 ? Math.max(base, Math.min(base * zoom(), 2.5, budget)) : base;
    // dokunmatikte adres çubuğu kayarken innerHeight değişir: tuval ve görsel ölçeği en büyük yüksekliğe sabitlenir
    // (tuval yeniden boyutlanmaz, silinmez → zıplama/titreme/glitch olmaz)
    viewH = coarse && innerWidth === lastW ? Math.max(viewH, innerHeight) : innerHeight;
    lastW = innerWidth;
    W = Math.round(innerWidth * dpr); H = Math.round(viewH * dpr);
    if (canvas.width !== W) canvas.width = W;
    if (canvas.height !== H) canvas.height = H;
    canvas.style.height = `${viewH}px`;
    mobile = innerWidth < 761 ? 1 : 0;
    setFocus(); layout();
  }
  const image = new Image();
  image.decoding = 'async';
  image.onload = () => {
    const g = gl!;
    imgW = image.naturalWidth; imgH = image.naturalHeight;
    g.bindTexture(g.TEXTURE_2D, tex);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, image);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
    g.generateMipmap(g.TEXTURE_2D);
    bakeBlur();
    loaded = true; lastGood = curBg; calmSig = ''; layout(); wake();
  };
  // a broken custom URL (e.g. an expired link) never replaces a picture that is already showing; castle only if nothing loaded yet
  image.onerror = () => { if (custom) { if (!loaded) loadBg(null); else { curBg = lastGood; const r = document.documentElement, c = lastGood !== DEF; custom = c; r.classList.toggle('has-bg', c); if (c) r.style.setProperty('--bg-img', `url("${lastGood}")`); else r.style.removeProperty('--bg-img'); } return; } document.documentElement.classList.replace('gl', 'no-gl'); };
  const DEF = `${import.meta.env.BASE_URL}arkaplan.webp`;
  let curBg = '', lastGood = '';
  loadBg = (url) => {
    const want = url || DEF;
    if (want === curBg) return;
    curBg = want; custom = !!url; CASTLE = custom ? { x: 0.5, base: 0.66 } : CASTLE0;
    const root = document.documentElement;
    root.classList.toggle('has-bg', custom);
    if (custom) root.style.setProperty('--bg-img', `url("${want}")`); else root.style.removeProperty('--bg-img');
    image.crossOrigin = custom ? 'anonymous' : null;
    image.src = want; setFocus();
  };
  if (pendingBg !== undefined) loadBg(pendingBg);
  // custom background expected: wait for it; castle only if none arrived (module-level pendingBg, so a re-mounted scene can't override it)
  else if (getPref('bgCustom', '0') === '1') setTimeout(() => { if (running && pendingBg === undefined) loadBg(null); }, 3500);
  else loadBg(null);

  // ışık: fareyi yumuşakça izler; dokunmatikte yavaşça döner
  const light = { x: innerWidth * 0.25, y: -80, tx: innerWidth * 0.25, ty: -80 };
  const onMove = () => { lastInput = performance.now(); /* light stays fixed: following the mouse painted a milky glow over the buttons */ };
  addEventListener('pointermove', onMove, { passive: true });
  for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart']) addEventListener(ev, () => { lastInput = performance.now(); wake(); }, { passive: true, capture: true });

  let scrollUntil = 0, raf = 0, lastFrame = 0, running = true, ready = false, lastInput = performance.now();
  const t0 = performance.now();
  let shownT = 0, calmSig = '';

  // computer screens in the reference layout: the whole notebook is one drawing (keep in step with crystal.css "reference geometry")
  const wide = matchMedia('(min-width: 761px)');
  // html.crys = the crystal notebook (no picture): same stage and layout, but the cover/page/spine are drawn as live glass slabs
  const crys = () => document.documentElement.classList.contains('crys');
  const staged = () => wide.matches && document.documentElement.classList.contains('ref');
  const bookOn = () => staged() && !crys();
  // phones draw the picture notebook too, so its cover and page slabs are skipped
  const pictured = () => !crys() && (bookOn() || (document.documentElement.classList.contains('pbook') && document.documentElement.classList.contains('ref')));
  const IN_BOOK = new Set(['cover', 'page', 'left', 'spine']);

  /** screen px per layout px of the notebook */
  const bookS = () => (document.documentElement.classList.contains('pbook') ? 1 : isTall() ? innerWidth / TALL_W : stage()[2] / 1672);
  /** the crystal notebook's glass parts [kind, x, y, w, h] around the laid-out pages (screen px) */
  function crystalBook(): [string, number, number, number, number][] | null {
    const R = document.querySelector('.cb-right')?.getBoundingClientRect();
    if (!R || R.width < 2) return null;
    const L = document.querySelector('.cb-left')?.getBoundingClientRect();
    const s = bookS(), p = 30 * s, P = 16 * s;
    const out: [string, number, number, number, number][] = [];
    const top = R.top - p, bot = R.bottom + p;
    if (L && L.width > 2) {
      const lt = Math.min(L.top, R.top) - p, lb = Math.max(L.bottom, R.bottom) + p;
      const mid0 = L.right + p, mid1 = R.left - p;
      out.push(['cover', L.left - p - P, lt - P, R.right + p + P - (L.left - p - P), lb - lt + 2 * P]);
      out.push(['left', L.left - p, lt, Math.max(mid0, (L.right + R.left) / 2 - 8 * s) - (L.left - p), lb - lt]);
      // no separate spine pane: three panes met under the rings and stacked their rims into a blurred band
      out.push(['page', Math.min(mid1, (L.right + R.left) / 2 + 8 * s), lt, R.right + p - Math.min(mid1, (L.right + R.left) / 2 + 8 * s), lb - lt]);
    } else if (document.documentElement.classList.contains('pbook')) {
      // phone: the cover fills the notebook's place (the picture's box, clear of the index tabs), the page sits inside it
      const A = document.querySelector('.cb-art')?.getBoundingClientRect();
      const q = 8;
      if (A && A.width > 2) out.push(['cover', A.left + 2, A.top + 2, A.width - 6, A.height - 4]);
      out.push(['spine', (A?.left ?? 0) + 8, R.top + 24, Math.max(R.left - q - (A?.left ?? 0) - 10, 6), R.height - 48]);
      out.push(['page', R.left - q, R.top - q, R.width + 2 * q, R.height + 2 * q]);
    } else {
      out.push(['cover', R.left - p - P, top - P, R.width + 2 * (p + P), bot - top + 2 * P]);
      out.push(['page', R.left - p, top, R.width + 2 * p, bot - top]);
    }
    return out;
  }
  /** where the notebook sits: the reference picture's proportions, as large as fits, centred (CSS: --sw / --sh) */
  const stage = () => { const T = bookTop(); if (isTall()) return [0, T, innerWidth, innerHeight - T] as const; const w = Math.min(innerWidth, ((innerHeight - T) * 1672) / 941) * BOOK_FIT, h = (w * 941) / 1672; return [(innerWidth - w) / 2, T + (innerHeight - T - h) / 2, w, h] as const; };
  function measure() {
    const asBook = bookOn() && !!document.querySelector('.cb-book');
    const els = document.querySelectorAll<HTMLElement>('[data-glass]');
    let n = 0;
    // crystal notebook (no picture): cover, left page, spine and right page drawn as one joined notebook around the
    // laid-out pages; the pages reach a little past their content so no box ever touches the page glass
    const drawnBook = crys() && (staged() || document.documentElement.classList.contains('pbook')) ? crystalBook() : null;
    if (drawnBook) for (const [kind, x, y, w, h] of drawnBook) {
      const k = KINDS[kind]; if (!k) continue;
      rects.set([x, y, w, h], n * 4); clips.set([-1e5, -1e5, 1e5, 1e5], n * 4); maps.set([0, 0, 0, 0], n * 4);
      shapes.set([k.r * bookS(), k.bevel * 0.6 * bookS() * (mobile ? 0.8 : 1), k.frost, k.milk], n * 4);
      opts.set([k.thick * bookS() * (mobile ? 0.75 : 1), k.shadow, k.rim, k.irid], n * 4);
      n++;
    }
    for (const el of els) {
      if (n >= MAX_SLABS) break;
      const k = KINDS[el.dataset.glass!];
      if (!k || ((asBook || drawnBook || (pictured() && !!el.closest('.cb-book'))) && IN_BOOK.has(el.dataset.glass!))) continue;
      // dokunmatikte kayan içerikteki cam (ör. ana sayfa penceresi) CSS ile çizilir: iOS kaydırması JS'ten önde gider, WebGL levha titrerdi
      if (coarse && el.closest('.cb-scroll')) { if (!el.classList.contains('css-glass')) el.classList.add('css-glass'); continue; }
      const b = el.getBoundingClientRect();
      if (b.width < 2 || b.height < 2 || !el.getClientRects().length) continue;
      // scrolled far off screen: not drawn (an off-screen slab left stray lines on the page)
      if (b.bottom < -40 || b.top > viewH + 40) continue;
      const css = getComputedStyle(el);
      const rad = parseFloat(css.borderTopLeftRadius) || k.r;
      rects.set([b.left, b.top, b.width, b.height], n * 4);
      const sc = el.closest('.cb-scroll');
      if (sc) { const c = sc.getBoundingClientRect(); clips.set([c.left, c.top, c.right, c.bottom], n * 4); }
      else clips.set([-1e5, -1e5, 1e5, 1e5], n * 4);
      shapes.set([rad, k.bevel * (mobile ? 0.8 : 1), k.frost, k.milk], n * 4);
      opts.set([k.thick * (mobile ? 0.75 : 1), k.shadow, k.rim, k.irid], n * 4);
      if (el.dataset.glass === 'window') {
        // pencere oranında, görseldeki şato + ufku çerçeveleyen bölge (görsel uv → ekran css px)
        const ar = (b.width / b.height) * (imgH / imgW);                 // pencere en/boy oranı, görsel uv biriminde
        let hh = mobile ? 0.6 : 0.62, ww = hh * ar;
        if (ww > 0.98) { ww = 0.98; hh = ww / ar; }
        const left = Math.min(Math.max(CASTLE.x - ww * (mobile ? 0.5 : 0.8), 0), 1 - ww), top = Math.min(Math.max(CASTLE.base - hh * 0.86, 0), 1 - hh);
        maps.set([((left - cs.ox) / cs.sx) * viewW, ((top - cs.oy) / cs.sy) * viewH, (ww / cs.sx) * viewW, (hh / cs.sy) * viewH], n * 4);
      } else maps.set([0, 0, 0, 0], n * 4);
      n++;
    }
    return n;
  }

  function frame(now: number, force = false) {
    raf = 0;
    if (!running || lost) return;
    const still = reduce();
    // etkileşim yokken (8 sn) kare hızı yarıya iner: pil ve ısı tasarrufu
    const fps = coarse ? 24 : 30;
    // düzenleme modunda sahne donar: ışık ve parıltı durur, yalnız bir cam yer/boyut değiştirince aynı karede yeniden çizilir
    const calm = document.documentElement.classList.contains('editing');
    if (!still && !force && !calm && !dirty && !crystal.turning && now >= scrollUntil && now - lastFrame < 1000 / fps - 2) { raf = requestAnimationFrame(frame); return; }
    lastFrame = now;
    if (!loaded) return;
    dirty = false;
    if (!calm) { shownT = (now - t0) / 1000; light.x += (light.tx - light.x) * 0.12; light.y += (light.ty - light.y) * 0.12; }
    const t = shownT;
    // (no automatic light drift on touch screens: the glass rests when nothing moves → smooth, cool, long battery)
    const g = gl!;
    // cam
    const n = measure();
    const boxes = measureBoxes();
    if (calm) {
      const sig = `${boxes.map((s) => [s.x, s.y, s.w, s.h].join()).join(';')}|${n}|${W}x${H}|${curBg}|${rects.subarray(0, n * 4).join()}|${clips.subarray(0, n * 4).join()}|${maps.subarray(0, n * 4).join()}`;
      if (!force && sig === calmSig) { raf = requestAnimationFrame(frame); return; }
      calmSig = sig;
    } else calmSig = '';
    sizePost();
    g.bindFramebuffer(g.FRAMEBUFFER, postFbo[0]);
    g.viewport(0, 0, W, H);
    g.useProgram(glassP);
    g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, blurTex); g.uniform1i(gu.blur, 1);
    g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, tex); g.uniform1i(gu.sky, 0);
    g.uniform2f(gu.view, viewW, viewH); g.uniform4f(gu.img, cs.sx, cs.sy, cs.ox, cs.oy); g.uniform1f(gu.lod, lodK); g.uniform1f(gu.bgLod, bgLod);
    g.uniform2f(gu.res, W, H); g.uniform1f(gu.dpr, dpr); g.uniform1f(gu.time, still ? 12 : t);
    g.uniform2f(gu.light, light.x, light.y); g.uniform1i(gu.count, n);
    g.uniform4fv(gu.rect, rects); g.uniform4fv(gu.shape, shapes); g.uniform4fv(gu.opt, opts); g.uniform4fv(gu.map, maps); g.uniform4fv(gu.clip, clips);
    g.uniform4f(gu.turn, 0, 0, 1, 0);
    const asBook = bookOn() && !!document.querySelector('.cb-book');
    g.uniform1f(gu.book, asBook ? 1 : 0); g.uniform4f(gu.stage, ...stage());
    g.drawArrays(g.TRIANGLES, 0, 3);
    if (boxes.length) {
      g.useProgram(boxP);
      g.uniform1i(bu.sky, 0); g.uniform1i(bu.blur, 1); g.uniform2f(bu.view, viewW, viewH); g.uniform4f(bu.img, cs.sx, cs.sy, cs.ox, cs.oy); g.uniform1f(bu.bgLod, bgLod);
      g.uniform2f(bu.res, W, H); g.uniform1f(bu.dpr, dpr);
      const k = staged() ? stage()[2] / (isTall() ? TALL_W : 1672) : 1; g.uniform1f(bu.k, k);
      g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.enable(g.SCISSOR_TEST);
      for (const s of boxes) {
        g.scissor(Math.floor(s.cx0 * dpr), Math.floor(H - s.cy1 * dpr), Math.ceil((s.cx1 - s.cx0) * dpr), Math.ceil((s.cy1 - s.cy0) * dpr));
        g.uniform2f(bu.fade, s.y < s.cy0 - 1 ? s.cy0 : -1e5, s.y + s.h > s.cy1 + 1 ? s.cy1 : 1e5);
        g.uniform4f(bu.box, s.x, s.y, s.w, s.h); g.uniform1f(bu.rad, s.r * k);
        const c = s.side ? crystal.cut! : null;
        if (c) g.uniform3f(bu.cut, c[0] * s.side, c[1] * s.side, c[2] * s.side); else g.uniform3f(bu.cut, 0, 0, 1);
        g.drawArrays(g.TRIANGLES, 0, 3);
      }
      g.disable(g.SCISSOR_TEST); g.disable(g.BLEND);
    }
    glow();
    if (!ready) { ready = true; requestAnimationFrame(() => document.documentElement.classList.add('gl-ready')); }
    const settling = Math.abs(light.tx - light.x) + Math.abs(light.ty - light.y) > 0.5;
    const active = performance.now() - lastInput < 2500;
    if (calm || (!still && active) || crystal.turning || settling) raf = requestAnimationFrame(frame);
  }
  wake = () => { if (!raf && running) raf = requestAnimationFrame(frame); };
  // draw now (not next frame): used by the page turn
  redraw = () => {
    lastInput = performance.now();
    if (!loaded || !running || lost) return wake();
    if (!crystal.cut) boxEls = null;
    cancelAnimationFrame(raf); frame(lastInput, true); wake();
  };

  // boyut değişince tuval silinir: aynı görevde hemen yeniden çiz (boş kare görünmesin)
  const onResize = () => { boxEls = null; resize(); if (loaded && running) { cancelAnimationFrame(raf); frame(performance.now(), true); } else wake(); };
  // a picture arriving can move boxes without resizing them
  document.addEventListener('load', () => wake(), { capture: true });
  const onVis = () => { running = !document.hidden; if (running) wake(); };
  // düzen değişince (sayfa geçişi, menü açılması) yeniden ölç
  const ro = new ResizeObserver(() => wake());
  const mo = new MutationObserver(() => { boxEls = null; dirty = true; for (const el of document.querySelectorAll('[data-glass]')) ro.observe(el); wake(); });
  mo.observe(document.body, { childList: true, subtree: true });
  const modeObs = new MutationObserver(() => { boxEls = null; wake(); });
  modeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  // kaydırırken kare hızı sınırı yok: cam levhalar DOM ile aynı karede ölçülür/çizilir (60 fps içerik, 30 fps cam titremesi olmaz)
  // touch: nothing drawn by WebGL moves with the page, so scrolling needs no extra frames (keeps native scrolling smooth)
  const onScroll = () => { lastInput = performance.now(); if (!coarse) scrollUntil = lastInput + 220; wake(); };
  document.addEventListener('scroll', onScroll, { capture: true, passive: true });
  addEventListener('resize', onResize);
  // tarayıcı menüsünden yakınlaştırma: devicePixelRatio değişince de tuvali yeniden kur
  const vv = window.visualViewport;
  // wait until the fingers stop: resizing the canvas during the gesture would stutter
  let zoomT = 0;
  const onZoom = () => { clearTimeout(zoomT); zoomT = window.setTimeout(onResize, 180); };
  vv?.addEventListener('resize', onZoom);
  // yakınlaştırmada cam hiç değişmez (CSS yedeğine geçilmez); WebGL yalnız bağlam kaybında kapanır
  let lost = false;
  document.addEventListener('visibilitychange', onVis);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; running = false; document.documentElement.classList.replace('gl', 'no-gl'); });
  resize(); wake();
  return () => {
    running = false; cancelAnimationFrame(raf);
    removeEventListener('pointermove', onMove); removeEventListener('resize', onResize); clearTimeout(zoomT); vv?.removeEventListener('resize', onZoom);
    document.removeEventListener('visibilitychange', onVis); document.removeEventListener('scroll', onScroll, true); document.removeEventListener('touchmove', onScroll, true); ro.disconnect(); mo.disconnect(); modeObs.disconnect();
  };
}
