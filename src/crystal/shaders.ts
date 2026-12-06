// Kristal defter shader'ları (WebGL2).
// Arkaplan: public/arkaplan.webp (masalsı şato manzarası) tek doku olarak yüklenir, "cover" ile ekrana oturur; mipmap → buzlu cam bulanıklığı için ücretsiz LOD.
// GLASS: tam çözünürlükte, DOM'dan ölçülen cam levhaların (kapak, sayfalar, cilt, dok) fiziksel görünümü:
//    yuvarlatılmış kalın kenar profili, Snell kırılması (RGB ayrı kırılma indisi = dağılma), Fresnel, speküler,
//    inci yanardönerliği, buzlanma (mip LOD), süt beyazı okunurluk katmanı, iç kostik çizgi, yere düşen gölge.

export const VERT = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

export const MAX_SLABS = 8;

// Liquid glass optics, adapted from iyinchao/liquid-glass-studio (MIT, (c) 2024 Charles Yin):
// Snell lens on a thick rounded edge, soft gaussian body, Fresnel and two-sided glare that brighten the
// colour behind (perceptual space) instead of painting white over it. No colour dispersion.
const LIQUID = `
uniform sampler2D uBlur;  // the picture, gaussian-blurred once when it loads
float sq(float v) { return v * v; }
vec3 toOk(vec3 c) {
  c = pow(max(c, 0.0), vec3(2.2));
  vec3 l = pow(vec3(dot(c, vec3(0.4122, 0.5363, 0.0514)), dot(c, vec3(0.2119, 0.6807, 0.1074)), dot(c, vec3(0.0883, 0.2817, 0.6300))), vec3(1.0 / 3.0));
  return vec3(dot(l, vec3(0.2105, 0.7936, -0.0041)), dot(l, vec3(1.9780, -2.4286, 0.4506)), dot(l, vec3(0.0259, 0.7828, -0.8087)));
}
vec3 fromOk(vec3 k) {
  vec3 l = vec3(k.x + 0.3963 * k.y + 0.2158 * k.z, k.x - 0.1056 * k.y - 0.0639 * k.z, k.x - 0.0895 * k.y - 1.2915 * k.z);
  l = l * l * l;
  vec3 c = vec3(dot(l, vec3(4.0767, -3.3077, 0.2310)), dot(l, vec3(-1.2684, 2.6098, -0.3413)), dot(l, vec3(-0.0042, -0.7034, 1.7076)));
  return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
}
// how far a ray is thrown sideways at distance e from the rim of a slab with edge width B (index 1.5)
float lensK(float e, float B) {
  float x = clamp(1.0 - e / B, 0.0, 1.0);
  float ti = asin(x * x);
  return tan(ti - asin(sin(ti) / 1.5));
}
// reading surface: soft liquid body, dark / light swings eased, hue kept (never a white face)
vec3 liquidBody(vec2 uv, float target, float amount) {
  vec3 c = textureLod(uBlur, clamp(uv, 0.0005, 0.9995), 0.0).rgb;
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  return clamp(vec3(mix(l, target, amount)) + (c - vec3(l)) * 1.2, 0.0, 1.0);
}
// g: outward edge direction (screen px, y down). Light from the top left, answered at the bottom right.
vec3 liquidLight(vec3 col, vec2 g, float e, float B) {
  float facing = dot(g, vec2(-0.6, -0.8));
  float key = pow(max(facing, 0.0), 2.0), back = pow(max(-facing, 0.0), 2.0) * 0.75;
  float lit = key + back;
  vec3 k = toOk(col);
  // Fresnel: the steep rim gathers light, keeping the colour behind it
  k.x += pow(clamp(1.0 - e / (B * 0.55), 0.0, 1.0), 3.0) * 0.10;
  // wide soft glare inside the bevel
  float soft = lit * pow(clamp(1.0 - e / (B * 0.7), 0.0, 1.0), 2.0);
  k.x += soft * 0.20; k.yz *= 1.0 + soft * 0.35;
  // thickness: the sides turned away from the light are a touch deeper
  k.x -= (1.0 - min(lit, 1.0)) * exp(-pow((e - B * 0.22) / (B * 0.16), 2.0)) * 0.07;
  col = fromOk(vec3(min(k.x, 1.05), k.yz));
  // one hairline where the glass ends: brilliant towards the light, faint elsewhere
  float hair = exp(-sq((e - 0.8) / 0.85));
  return mix(col, vec3(1.0), clamp(hair * (0.32 + 0.68 * lit) + exp(-e / 2.6) * lit * 0.35, 0.0, 1.0));
}
// rosy pearl body: strong colours behind are calmed and turned towards pink-lilac, with a slow silk sheen
vec3 rosePearl(vec3 col, vec2 p, float amount) {
  float l = dot(col, vec3(0.299, 0.587, 0.114));
  vec3 rose = mix(vec3(0.87, 0.87, 0.87), vec3(0.99, 0.99, 0.99), smoothstep(0.25, 0.9, l));
  rose = mix(rose, vec3(0.95, 0.95, 0.95), 0.22 * (0.5 + 0.5 * sin(p.x * 0.0046 + p.y * 0.0061)));
  float silk = pow(0.5 + 0.5 * sin(p.x * 0.0052 - p.y * 0.0087 + 1.3), 9.0);
  return mix(mix(col, rose, amount), vec3(0.99, 0.99, 0.99), silk * 0.16);
}
// soft blooms of light resting on a rim, like the shine on polished crystal
vec3 rimBloom(vec3 col, vec2 p, vec2 c, vec2 h, float d) {
  vec2 at[5] = vec2[5](vec2(-0.42, -1.0), vec2(0.36, -1.0), vec2(-1.0, -0.18), vec2(1.0, 0.46), vec2(0.12, 1.0));
  float a = 0.0;
  for (int i = 0; i < 5; i++) {
    vec2 q = p - (c + at[i] * h);
    a += exp(-dot(q, q) / 520.0) * 0.55 + exp(-q.y * q.y / 2.0 - abs(q.x) / 26.0) * 0.8 + exp(-q.x * q.x / 2.0 - abs(q.y) / 18.0) * 0.6;
  }
  return clamp(col + vec3(0.98, 0.98, 0.98) * a * exp(-abs(d) / 16.0), 0.0, 1.0);
}
// the room the chrome reflects: pearl pink and lilac walls, two soft boxes, a deep plum horizon
vec3 studio(vec3 R, vec2 p) {
  float y = R.y, x = R.x;
  vec3 c = mix(vec3(0.97, 0.84, 0.95), vec3(0.86, 0.62, 0.82), smoothstep(-0.5, 0.7, y));
  c = mix(c, vec3(0.74, 0.76, 1.0), smoothstep(0.1, 0.95, x) * 0.7);
  c = mix(c, vec3(0.42, 0.20, 0.42), exp(-sq((y - 0.22) / 0.17)) * 0.85);
  c = mix(c, vec3(0.55, 0.30, 0.56), exp(-sq((x - 0.52) / 0.10)) * 0.55);
  c = mix(c, vec3(1.0), clamp(exp(-sq((y + 0.62) / 0.20)) + exp(-sq((x + 0.78) / 0.13)) * 0.9, 0.0, 1.0));
  return mix(c, vec3(1.0, 0.90, 0.86), exp(-sq((y - 0.80) / 0.16)) * 0.9);
}
// the clear glass mirrors the picture around it, so it takes its colours from there
vec3 mirrored(vec3 R, vec2 p) {
  vec2 uv = ((p + gO + R.xy * 340.0) / uView) * uImg.xy + uImg.zw;
  vec3 c = mix(textureLod(uBlur, clamp(uv, 0.0005, 0.9995), 0.0).rgb, vec3(1.0), 0.28);
  c *= 1.0 - exp(-sq((R.y - 0.22) / 0.17)) * 0.40;
  return mix(c, vec3(1.0), clamp(exp(-sq((R.y + 0.62) / 0.20)) + exp(-sq((R.x + 0.78) / 0.13)) * 0.9 + exp(-sq((R.y - 0.80) / 0.16)) * 0.7, 0.0, 1.0));
}
// shade a round polished rod: n = normal across the rod (xy on screen)
vec3 chromeLit(vec3 col, vec2 p, vec3 N, float amount) {
  vec3 R = vec3(2.0 * N.z * N.xy, 2.0 * N.z * N.z - 1.0);
  R.xy += vec2(sin(p.x * 0.013 + p.y * 0.007), sin(p.y * 0.019 - p.x * 0.0093)) * 0.30;
  vec3 m = mirrored(R, p);   // owner (6 Dec 2026): chrome and glass reflect the background, never a pink studio
  float fres = sq(1.0 - N.z);
  vec3 c = mix(col, m, amount * (0.62 + 0.38 * fres));
  float s1 = pow(max(dot(N, normalize(vec3(-0.42, -0.72, 0.55))), 0.0), 34.0);
  float s2 = pow(max(dot(N, normalize(vec3(0.55, 0.62, 0.56))), 0.0), 60.0);
  return clamp(c + vec3(s1 * 0.95) + vec3(0.97, 0.97, 0.97) * s2 * 0.7, 0.0, 1.0);
}
// real glass: a thick slab with a rounded edge. g = outward direction, e = distance in from the edge,
// B = width of the rounded edge, T = thickness (px), frost = blur of the flat face. Colour comes only from behind.
vec3 glassSlab(vec3 under, vec2 p, vec2 g, float e, float B, float T, float frost) {
  float x = clamp(e / B, 0.0, 1.0), u = 1.0 - x;
  float h = sqrt(max(1.0 - u * u, 0.0));
  float slope = min(u / max(h, 0.001), 5.0);
  vec3 N = normalize(vec3(g * slope, 1.0));
  vec3 R = refract(vec3(0.0, 0.0, -1.0), N, 0.667);
  vec2 off = R.xy / max(-R.z, 0.25) * T * (0.55 + 0.45 * h);
  vec3 bent = skyAt(p + off, uBgLod + 0.15);
  vec3 face = mix(under, skyAt(p + off, uBgLod + 1.0 + frost * 2.2), 0.55 * frost + 0.25 * step(0.001, frost));
  vec3 c = mix(bent, face, smoothstep(0.45, 1.0, x));
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = clamp(vec3(l) + (c - vec3(l)) * 1.18, 0.0, 1.0);
  c = mix(c, vec3(1.0), frost * 0.30 * smoothstep(0.35, 1.0, x));          // soft milk keeps writing readable
  vec2 key = vec2(-0.55, -0.83);
  float lit = max(dot(g, key), 0.0), back = max(-dot(g, key), 0.0);
  // inside a thick edge: a dark band of trapped light, then a bright one where it leaves again
  c *= 1.0 - exp(-sq((x - 0.24) / 0.11)) * (0.30 - 0.20 * lit);
  c = mix(c, vec3(1.0), exp(-sq((x - 0.62) / 0.075)) * (0.16 + 0.45 * back + 0.22 * lit));
  float F = clamp(0.05 + 1.35 * pow(max(1.0 - N.z, 0.0), 1.6), 0.0, 0.92);           // Fresnel
  c = mix(c, mirrored(reflect(vec3(0.0, 0.0, -1.0), N), p), F);
  float s1 = pow(max(dot(N, normalize(vec3(-0.45, -0.70, 0.55))), 0.0), 55.0);
  float s2 = pow(max(dot(N, normalize(vec3(0.50, 0.66, 0.56))), 0.0), 80.0);
  c += vec3(s1 * 0.85 + s2 * 0.6);
  c = mix(c, vec3(1.0), exp(-sq((e - 0.9) / 0.9)) * (0.45 + 0.55 * lit));
  c = mix(c, vec3(1.0), exp(-sq((x - 1.02) / 0.05)) * 0.30);
  return clamp(c, 0.0, 1.0);
}
// light focused by the glass onto what lies just outside it, and its soft shadow
vec3 glassCast(vec3 col, float d) {
  col *= 1.0 - 0.24 * exp(-max(d, 0.0) / 5.0) * step(0.0, d);
  return col + vec3(0.10) * exp(-sq((d - 7.0) / 3.0)) * step(0.0, d);
}
// a rod running along a rim: centre c and radius rad, measured inwards (e) from the edge
vec3 tube(vec3 col, vec2 p, vec2 g, float e, float c, float rad, float amount) {
  float s = (e - c) / rad;
  if (abs(s) > 1.7) return col;
  col *= 1.0 - vec3(0.12, 0.26, 0.10) * exp(-sq((abs(s) - 1.18) / 0.2)) * amount;
  float k = clamp(s, -0.985, 0.985);
  vec3 N = vec3(-g * k, sqrt(1.0 - k * k));
  return mix(col, chromeLit(col, p, N, amount), smoothstep(1.08, 0.88, abs(s)));
}
// crystal-chrome frame: a thick polished rod, clear glass, then a fine inner rod
vec3 crystalFrame(vec3 col, vec2 p, vec2 g, float e) {
  col = tube(col, p, g, e, 3.2, 3.3, 0.96);
  col = tube(col, p + 37.0, g, e, 10.8, 2.0, 0.86);
  col = mix(col, mirrored(vec3(-g * 0.6, 0.5), p), exp(-sq((e - 15.0) / 3.5)) * 0.16);
  float star = pow(max(sin(p.x * 0.017 + p.y * 0.006 + g.y * 1.7), 0.0), 48.0);
  col += vec3(0.99, 0.99, 0.99) * star * exp(-e / 8.0) * (0.35 + 0.65 * max(-g.y, 0.0)) * 0.95;
  float gloss = pow(0.5 + 0.5 * sin(p.x * 0.0085 - p.y * 0.012 + g.x * 2.3 - g.y), 5.0);
  col = mix(col, vec3(1.0), gloss * (exp(-sq((e - 2.0) / 1.5)) * 0.6 + exp(-sq((e - 7.5) / 3.6)) * 0.34));
  return clamp(col, 0.0, 1.0);
}
// small four-point lights caught here and there along a rim (fixed in place, they do not flicker)
float h21(vec2 v) { v = fract(v * vec2(233.34, 851.73)); v += dot(v, v + 23.45); return fract(v.x * v.y); }
float star4(vec2 q, float len);
vec3 rimSparkle(vec3 col, vec2 p, float e) {
  if (e > 22.0) return col;
  vec2 cell = floor(p / 64.0);
  float h = h21(cell);
  if (h < 0.62) return col;
  vec2 at = (cell + 0.25 + 0.5 * vec2(h21(cell + 3.1), h21(cell + 7.7))) * 64.0;
  float s = star4(p - at, 4.0 + 14.0 * (h - 0.62)) * exp(-e / 9.0) * min((h - 0.62) * 3.6, 1.0);
  return clamp(col + vec3(0.99, 0.99, 0.99) * s, 0.0, 1.0);
}
// the book's cover: further fine chrome lines inside the frame, like stacked sheets of crystal
vec3 stackedEdges(vec3 col, vec2 p, float e) {
  float t = 0.5 + 0.5 * sin(p.x * 0.013 - p.y * 0.019);
  vec3 pearl = mix(vec3(0.94, 0.94, 0.94), vec3(0.78, 0.84, 1.0), t);
  col = mix(col, pearl * 0.7, exp(-(e - 19.0) * (e - 19.0) / 1.0) * 0.45);
  col = mix(col, vec3(1.0), exp(-(e - 20.6) * (e - 20.6) / 0.7) * 0.9);
  col = mix(col, pearl * 0.76, exp(-(e - 26.0) * (e - 26.0) / 0.8) * 0.35);
  return mix(col, mix(pearl, vec3(1.0), 0.6), exp(-(e - 27.4) * (e - 27.4) / 0.6) * 0.8);
}
// bright bloom where the glass turns the corner, and a four-point star on the two lit corners
float star4(vec2 q, float len) {
  q = abs(q);
  return exp(-q.x * q.x / 1.3 - q.y / len) + exp(-q.y * q.y / 1.3 - q.x / len) + exp(-dot(q, q) / 7.0);
}
vec3 crystalGlints(vec3 col, vec2 p, vec2 c, vec2 h, float r, float e) {
  if (min(h.x, h.y) < 40.0) return col;
  vec2 d = p - c, q = abs(d) - (h - r);
  float corner = smoothstep(-r, 0.0, q.x) * smoothstep(-r, 0.0, q.y);   // soft: a hard step left a square block on the rim
  float lit = d.x * d.y > 0.0 ? 1.0 : 0.55;                   // top left and bottom right shine most
  col = mix(col, vec3(1.0), corner * lit * exp(-(e - 4.0) * (e - 4.0) / 28.0) * 0.55);
  float off = r * 0.2929 + 2.5;
  float s = star4(d + h - vec2(off), 7.0) + star4(d - h + vec2(off), 6.0) * 0.8 + star4(d - vec2(h.x * 0.46, -h.y + 2.5), 5.0) * 0.55;
  return clamp(col + vec3(0.99, 0.99, 0.99) * s, 0.0, 1.0);
}
`;

// Computer screens: the notebook itself is a picture (public/crystal/notebook.png) laid over this canvas;
// here only its two pages are given a faint clear glass (reference coordinates 1672x941).
const BOOK = `
uniform vec4 uStage;   // x, y, w, h of the notebook on screen
uniform float uBook;
vec3 book(vec3 col, vec2 p) {
  vec2 s = uStage.zw / vec2(1672.0, 941.0), q = p / s;
  // no frosted pane anywhere (it read as a stray opaque rectangle): only a soft, edgeless veil keeps the menu readable
  float left = sdRound(q, vec2(280.0, 450.0), vec2(112.0, 374.0), 60.0);
  return col + 0.0 * left; // owner: no veil at all (low-res blur showed as square pixels / opaque band)
}
`;

export const BLUR = `#version 300 es
precision highp float;
uniform sampler2D uSrc;
uniform vec2 uStep;   // one texel of the target along the blur axis
uniform vec2 uSize;   // target size
uniform float uSrcLod;
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / uSize;
  vec3 c = vec3(0.0);
  float sum = 0.0;
  for (int i = -10; i <= 10; i++) {
    float w = exp(-float(i * i) / 24.0);
    c += textureLod(uSrc, uv + uStep * float(i), uSrcLod).rgb * w;
    sum += w;
  }
  o = vec4(c / sum, 1.0);
}`;

// bloom: keep only the brightest crystal light (quarter size), blur it, lay it back over the scene
export const BRIGHT = `#version 300 es
precision highp float;
uniform sampler2D uSrc; uniform vec2 uSize; out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / uSize, t = 0.25 / uSize;
  vec3 c = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    vec3 s = texture(uSrc, uv + t * vec2(i < 2 ? -1.0 : 1.0, i == 0 || i == 2 ? -1.0 : 1.0)).rgb;
    c += s * smoothstep(0.90, 1.0, dot(s, vec3(0.299, 0.587, 0.114)));
  }
  o = vec4(c * 0.25, 1.0);
}`;

export const BLOOM = `#version 300 es
precision highp float;
uniform sampler2D uSrc; uniform sampler2D uGlow; uniform vec2 uSize; out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / uSize;
  vec3 c = texture(uSrc, uv).rgb, g = texture(uGlow, uv).rgb;
  o = vec4(1.0 - (1.0 - c) * (1.0 - clamp(g * vec3(0.97, 0.97, 0.97) * 0.95, 0.0, 1.0)), 1.0);
}`;

export const GLASS = `#version 300 es
precision highp float;
uniform sampler2D uSky;   // arkaplan görseli (mipmap'li)
uniform vec2 uView;       // görsel eşlemesinin dayandığı görünüm boyutu (css px; mobilde adres çubuğuna karşı sabit)
uniform vec4 uImg;        // ekran uv → görsel uv: (ölçek x, ölçek y, kayma x, kayma y) (cover + odak)
uniform float uLod;       // buzlanma LOD'una eklenen, görsel çözünürlüğüne göre düzeltme
uniform float uBgLod;     // arkaplanın kendi LOD'u (küçültme kaynaklı)
uniform vec2 uRes;        // tuval (cihaz px)
uniform float uDpr;
uniform float uTime;
uniform vec2 uLight;      // ışık (css px)
uniform int uCount;
uniform vec4 uRect[${MAX_SLABS}];   // x, y, w, h (css px, sol üst köken)
uniform vec4 uShape[${MAX_SLABS}];  // yarıçap, kenar genişliği, buzlanma LOD, süt
uniform vec4 uOpt[${MAX_SLABS}];    // kalınlık, gölge, kenar parlaklığı, yanardöner
uniform vec4 uMap[${MAX_SLABS}];    // sihirli pencere: levhanın içine sahnenin hangi bölgesi çizilecek (x,y,w,h css px; w=0 → doğrudan arka)
uniform vec4 uClip[${MAX_SLABS}];   // kaydırma kabı sınırı (x0, y0, x1, y1)
uniform vec4 uTurn;       // x: ilerleme 0..1, y: genlik, z: yön
out vec4 o;

float sdRound(vec2 p, vec2 c, vec2 h, float r) {
  vec2 q = abs(p - c) - h + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec2 gO = vec2(0.0);   // origin of the notebook stage while it is drawn
vec3 skyAt(vec2 css, float lod) {
  vec2 iuv = ((css + gO) / uView) * uImg.xy + uImg.zw;
  return textureLod(uSky, clamp(iuv, 0.0005, 0.9995), lod).rgb;
}
float ang0(vec2 p, vec2 c) { return atan(p.y - c.y, p.x - c.x); }
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
${LIQUID}
${BOOK}
void main() {
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uDpr;
  vec3 col = skyAt(p, uBgLod);
  if (uBook > 0.5) { gO = uStage.xy; col = book(col, p - uStage.xy); gO = vec2(0.0); }
  vec2 L2 = normalize(uLight - p + 0.001);

  for (int i = 0; i < ${MAX_SLABS}; i++) {
    if (i >= uCount) break;
    vec4 R = uRect[i]; vec4 S = uShape[i]; vec4 O = uOpt[i]; vec4 M = uMap[i]; vec4 K = uClip[i];
    if (p.x < K.x || p.y < K.y || p.x > K.z || p.y > K.w) continue;
    vec2 c = R.xy + R.zw * 0.5, h = R.zw * 0.5;
    float r = min(S.x, min(h.x, h.y));
    float tilt = (S.y > 26.0 && R.z > uView.x * 0.6) ? clamp((p.x - c.x) / h.x, -1.0, 1.0) * 7.0 * step(p.y, c.y) : 0.0;
    float d = sdRound(p - vec2(0.0, tilt), c, h, r);

    // the book's cover: two more crystal sheets peeking out at the sides, and its bright reflection on the table
    if (false) {
      for (int k = 2; k >= 1; k--) {   // extra sheets peeking out removed: they overlapped the frame as square strips
        float f = float(k);
        float ds = sdRound(p - vec2(0.0, f * 3.0 + tilt), c, h + vec2(f * 11.0, f * 1.0 - 4.0), r + f * 5.0);
        float in_ = smoothstep(1.0, -1.0, ds);
        col = mix(col, mix(col, vec3(0.97, 0.97, 0.97), 0.55), in_);
        col = mix(col, vec3(0.67, 0.67, 0.67), exp(-(ds + 3.4) * (ds + 3.4) / 1.4) * 0.5);
        col = mix(col, vec3(1.0), exp(-(ds + 1.3) * (ds + 1.3) / 1.2) * 0.95);
        col = mix(col, vec3(0.80, 0.84, 1.0), exp(-(ds + 6.5) * (ds + 6.5) / 2.5) * 0.6);
      }
      float under = p.y - (c.y + h.y);
      if (under > 0.0) {
        float across = smoothstep(h.x + 20.0, h.x - 90.0, abs(p.x - c.x));
        col = mix(col, vec3(0.99, 0.99, 0.99), across * (exp(-under / 16.0) * 0.55 + exp(-sq((under - 13.0) / 1.6)) * 0.5));
      }
    }
    // yere düşen yumuşak gölge + gölgede ışık toplayan pembe kostik
    if (O.y > 0.0 && d > 0.0) {
      float ds = sdRound(p - vec2(0.0, 18.0), c, h, r);
      float sh = (1.0 - smoothstep(-12.0, 46.0, ds)) * O.y;
      col = mix(col, col * vec3(0.71, 0.71, 0.71), sh * 0.55);
      float ca = exp(-sq((ds - 6.0) / 7.0)) * O.y;
      col += vec3(0.93, 0.93, 0.93) * ca * 0.10;
    }
    float aa = 0.9 / uDpr;
    if (d > aa) continue;

    float e = max(-d, 0.0);
    float B = S.y;
    float tt = clamp(e / B, 0.0, 1.0);
    // gradyan (dışa doğru)
    vec2 eps = vec2(0.75, 0.0);
    vec2 g = vec2(sdRound(p + eps.xy, c, h, r) - sdRound(p - eps.xy, c, h, r), sdRound(p + eps.yx, c, h, r) - sdRound(p - eps.yx, c, h, r));
    g = length(g) > 0.01 ? normalize(g) : vec2(0.0, -1.0);   // middle axis: no direction (was a black line on some GPUs)
    // çeyrek daire kenar profili → eğim
    float u = 1.0 - tt;
    float slope = clamp(u / sqrt(max(1.0 - u * u, 0.0004)), 0.0, 7.0);
    vec3 N = normalize(vec3(g * slope, 1.0));
    float thick = O.x;

    // real thick crystal: the picture bends only on the rounded edge (the face stays still)
    vec2 bendE = M.z > 0.0 ? vec2(0.0) : -g * lensK(e, B) * min(thick, B) * 0.6;   // gentle: a strong bend smeared the picture into a blurred band
    vec2 offR = bendE, offG = bendE, offB = bendE, mag = vec2(0.0);
    vec2 base = p;
    if (M.z > 0.0) base = M.xy + (p - R.xy) * (M.zw / R.zw);
    float sm = smoothstep(0.0, 1.0, tt);
    float lod = uBgLod + S.z * sm + uLod * min(S.z, 1.0) * sm;
    vec3 refr = vec3(skyAt(base + offR + mag, lod).r, skyAt(base + offG + mag, lod).g, skyAt(base + offB + mag, lod).b);

    // face stays clear glass: no blurred, whitened body (owner: the white blurry opacity must go)
    if (M.z > 0.0) { refr = mix(vec3(dot(refr, vec3(0.333))), refr, 1.3); refr = (refr - 0.5) * 1.14 + 0.47; }
    // süt beyazı okunurluk katmanı (kenarda berrak, içte buzlu)
    float milk = S.w * 0.82 * smoothstep(0.15, 1.0, tt);
    vec3 glass = mix(refr * vec3(1.02, 1.02, 1.02), vec3(0.99, 0.99, 0.99), milk);

    glass = liquidLight(glass, g, e, B * 1.25);
    if (M.z <= 0.0) {
      // pink pearl in the body of the thicker panes
      glass = rosePearl(glass, p, clamp(S.w * 0.9, 0.0, 0.3) * smoothstep(0.02, 0.5, tt));   // clear panes: no milky film (stacked panes made opaque bands)
      glass = crystalFrame(glass, p - c, g, e * 0.85);
      if (B > 14.0) { glass = stackedEdges(glass, p, e); glass = crystalGlints(glass, p, c, h, r, e); glass = rimSparkle(glass, p, e); glass = rimBloom(glass, p, c, h, d); }
    }
    // sayfa çevirme: cam sayfa boyunca kayan ışık bandı
    float tu = (p.x - R.x) / R.z;
    float tb = uTurn.z > 0.0 ? tu : 1.0 - tu;
    glass += vec3(0.98, 0.98, 0.98) * exp(-sq((tb - uTurn.x) / 0.07)) * uTurn.y * step(B, e) * 0.35;

    float cov = smoothstep(aa, -aa, d);
    col = mix(col, glass, cov);
  }
  // çok hafif film greni (banding'i önler)
  col += (hash(p + fract(uTime)) - 0.5) / 255.0;
  o = vec4(col, 1.0);
}`;

// One quad per page box (scissored, so any number of boxes stays cheap): a thick clear crystal slab that
// really bends the picture behind it - strong lens along the bevel, gentle magnification inside. No colour splitting.
export const BOX = `#version 300 es
precision highp float;
uniform sampler2D uSky;
uniform vec2 uView;
uniform vec4 uImg;
uniform float uBgLod;
uniform vec2 uRes;
uniform float uDpr;
uniform vec4 uBox;     // x, y, w, h (css px)
uniform float uRad;
uniform float uK;       // notebook scale (1 outside the picture layout)
uniform vec2 uFade;    // scroll area top / bottom edge: glass dissolves there instead of being sliced
uniform vec3 uCut;     // page turn: pane drawn only where dot(p, uCut.xy) <= uCut.z (0 = whole)
out vec4 o;
float sdRound(vec2 p, vec2 c, vec2 h, float r) {
  vec2 q = abs(p - c) - h + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec2 gO = vec2(0.0);
vec3 bg(vec2 css, float lod) {
  return textureLod(uSky, clamp((css / uView) * uImg.xy + uImg.zw, 0.0005, 0.9995), lod).rgb;
}
vec3 skyAt(vec2 css, float lod) { return bg(css, lod); }
${LIQUID}void main() {
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uDpr;
  vec2 h = uBox.zw * 0.5, c = uBox.xy + h;
  if (dot(p, uCut.xy) > uCut.z) discard;
  float r = min(uRad, min(h.x, h.y));
  float d = sdRound(p, c, h, r);
  float aa = 0.9 / uDpr;
  if (d > aa) discard;
  float e = max(-d, 0.0);
  // Liquid glass: a thick rounded edge pulls the picture in from inside like a drop of water; the face is a
  // soft, vivid lens over it (anchored to the screen picture, so nothing swims while scrolling). No colour splitting.
  float B = min(36.0, min(h.x, h.y) * 0.62);
  float lr = min(max(r, B), min(h.x, h.y));
  vec2 q = vec2(0.75, 0.0);
  vec2 g = vec2(sdRound(p + q.xy, c, h, lr) - sdRound(p - q.xy, c, h, lr), sdRound(p + q.yx, c, h, lr) - sdRound(p - q.yx, c, h, lr));
  g = length(g) > 0.01 ? normalize(g) : vec2(0.0, -1.0);
  float fk = clamp(min(h.x, h.y) / (62.0 * uK), 0.55, 1.4) * uK;
  float Bg = min(24.0 * uK, min(h.x, h.y) * 0.5);
  // the face is a gentle lens: the picture behind is magnified a little around the box centre (real glass bends it)
  vec3 under = bg(c + (p - c) * 0.94, uBgLod);
  vec3 col = glassSlab(under, p, g, e, Bg, Bg * 2.6, 0.0);
  col = crystalFrame(col, p - c, g, e / fk);
  col = crystalGlints(col, p, c, h, r, e);
  col = rimSparkle(col, p, e);
  float a = smoothstep(aa, -aa, d);
  if (uFade.x > -1e4) a *= smoothstep(uFade.x, uFade.x + 22.0 * uK, p.y);
  if (uFade.y < 1e4) a *= 1.0 - smoothstep(uFade.y - 22.0 * uK, uFade.y, p.y);
  o = vec4(col * a, a);
}`;
