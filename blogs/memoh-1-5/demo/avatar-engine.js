/* avatar-engine.js: Memoh's Bot avatar engine, bundled unchanged as one script.
 *
 * Source: https://github.com/felinics/Memoh, branch v2, commit 8933c8b82d24338921e5259e21b28a406842476e
 *   packages/portal/src/features/auth/avatarEngine.ts
 *   packages/portal/src/features/auth/avatarPalettes.ts
 * License: AGPLv3, as stated by upstream (README on main, and the About page of the v2 portal).
 *   Full text: demo-app/LICENSE in this repository.
 *
 * Built with esbuild 0.28.2:
 *   esbuild entry.ts --bundle --format=iife --global-name=MemohAvatarEngine
 * where entry.ts is
 *   export * from './avatarEngine';
 *   export { AVATAR_ART_COLORS, AVATAR_PALETTES, PALETTE_MAP } from './avatarPalettes';
 * Geometry, palettes, gaze, blink and poke motion all come from here.
 * Do not edit by hand; rebuild from the source files. */
var MemohAvatarEngine = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // entry.ts
  var entry_exports = {};
  __export(entry_exports, {
    AVATAR_ART_COLORS: () => AVATAR_ART_COLORS,
    AVATAR_EYES: () => AVATAR_EYES,
    AVATAR_FACES: () => AVATAR_FACES,
    AVATAR_HEADWEARS: () => AVATAR_HEADWEARS,
    AVATAR_MOUTHS: () => AVATAR_MOUTHS,
    AVATAR_PALETTES: () => AVATAR_PALETTES,
    AVATAR_SHAPES: () => AVATAR_SHAPES,
    DEFAULT_NEW_BOT_AVATAR: () => DEFAULT_NEW_BOT_AVATAR,
    MEMOH_EYE_PATH: () => MEMOH_EYE_PATH,
    PALETTE_MAP: () => PALETTE_MAP,
    REST_GAZE: () => REST_GAZE,
    REST_POSE: () => REST_POSE,
    alignContourRotation: () => alignContourRotation,
    createGazeMotion: () => createGazeMotion,
    getShapeGeom: () => getShapeGeom,
    lerpContour: () => lerpContour,
    ptsToPath: () => ptsToPath,
    randomAvatarConfig: () => randomAvatarConfig,
    resolveDeterministicAvatarConfig: () => resolveDeterministicAvatarConfig,
    stepAvatarSpring: () => stepAvatarSpring,
    subscribeVisibleAvatarTick: () => subscribeVisibleAvatarTick,
    validateBotAvatarConfig: () => validateBotAvatarConfig
  });

  // avatarPalettes.ts
  var AVATAR_ART_COLORS = {
    visorLight: "#ffffff",
    blush: "#ff7fa3",
    hatInk: "#2b2838",
    hatInkLight: "#433f54",
    sproutStem: "#3aa860",
    sproutLeafLight: "#7be08e",
    sproutLeafDark: "#35a65b",
    haloOuter: "#ebae24",
    haloInner: "#fff0b5",
    beanieRim: "#f2eff8",
    bowTail: "#e35277",
    bowWing: "#ff6b91",
    bowKnot: "#d93f68",
    catInnerEar: "#ffffff"
  };
  var AVATAR_PALETTES = [
    {
      id: "purple",
      light: { a: "#b86bff", b: "#6b42f5", main: "#8a58ff", ink: "#4d26bd" },
      dark: { a: "#ad6cf5", b: "#6945e0", main: "#8558eb", softVisor: "#e2dcf4", softInk: "#271a4a" },
      ui: { dot: "#8b62f5", send: "#7b52e8", mineDark: "#6544be", mineLight: "#764ee0" }
    },
    {
      id: "blue",
      light: { a: "#5cb0ff", b: "#2f5ef0", main: "#427cf5", ink: "#1d3fa3" },
      dark: { a: "#62aef5", b: "#3963e0", main: "#4a80eb", softVisor: "#dbe5f4", softInk: "#162752" },
      ui: { dot: "#3e7bfa", send: "#2f78e4", mineDark: "#2864be", mineLight: "#2f6fe8" }
    },
    {
      id: "teal",
      light: { a: "#4ce0c0", b: "#1e90a3", main: "#32b8ab", ink: "#105c5c" },
      dark: { a: "#52d1b6", b: "#268d9e", main: "#3bb5a8", softVisor: "#daecea", softInk: "#123838" },
      ui: { dot: "#4fae9b", send: "#2e8b77", mineDark: "#2c7e6d", mineLight: "#2c8d79" }
    },
    {
      id: "lime",
      light: { a: "#a4e642", b: "#43b34b", main: "#72c936", ink: "#295c0f" },
      dark: { a: "#9bd948", b: "#48ab50", main: "#76c441", softVisor: "#e3edd9", softInk: "#1c380e" },
      ui: { dot: "#6ab82e", send: "#569c22", mineDark: "#47821b", mineLight: "#569c22" }
    },
    {
      id: "amber",
      light: { a: "#ffd042", b: "#eb8023", main: "#f2a329", ink: "#7a4204" },
      dark: { a: "#f2c446", b: "#de7d28", main: "#e69f32", softVisor: "#f0e8d8", softInk: "#3d2308" },
      ui: { dot: "#df9928", send: "#c78016", mineDark: "#a6690f", mineLight: "#c78016" }
    },
    {
      id: "orange",
      light: { a: "#ff9d4a", b: "#e64d42", main: "#f27438", ink: "#852e0d" },
      dark: { a: "#f59950", b: "#d9554a", main: "#e67840", softVisor: "#f1e3da", softInk: "#421a0c" },
      ui: { dot: "#e67439", send: "#cc5e25", mineDark: "#a84c1d", mineLight: "#cc5e25" }
    },
    {
      id: "coral",
      light: { a: "#ff8075", b: "#de3b6b", main: "#f0565c", ink: "#8a1a2d" },
      dark: { a: "#f5847a", b: "#d14770", main: "#e65e64", softVisor: "#f0e0e2", softInk: "#42131d" },
      ui: { dot: "#e5484d", send: "#d13b40", mineDark: "#ad3236", mineLight: "#d93d43" }
    },
    {
      id: "pink",
      light: { a: "#ff87be", b: "#c744b5", main: "#e65c9c", ink: "#7d1d56" },
      dark: { a: "#f28ab9", b: "#bd50ad", main: "#de669e", softVisor: "#f0dfe8", softInk: "#401430" },
      ui: { dot: "#df5c97", send: "#c4437e", mineDark: "#a13466", mineLight: "#c4437e" }
    },
    {
      id: "indigo",
      light: { a: "#9e7aff", b: "#495eeb", main: "#6966ed", ink: "#262b8c" },
      dark: { a: "#987af2", b: "#5164de", main: "#716ee6", softVisor: "#e0e0f4", softInk: "#1b1d4d" },
      ui: { dot: "#6765e6", send: "#504dc9", mineDark: "#413ea6", mineLight: "#504dc9" }
    },
    {
      id: "sky",
      light: { a: "#4fd4ff", b: "#297deb", main: "#389ef0", ink: "#104a8a" },
      dark: { a: "#59cbf0", b: "#3684de", main: "#44a0e6", softVisor: "#dbe9f4", softInk: "#122e4d" },
      ui: { dot: "#3898e6", send: "#227cc7", mineDark: "#1c65a3", mineLight: "#227cc7" }
    },
    {
      id: "brown",
      light: { a: "#dea168", b: "#9e5840", main: "#b8764f", ink: "#522c17" },
      dark: { a: "#d49b68", b: "#9c5d47", main: "#b57b57", softVisor: "#ece3dc", softInk: "#361f11" },
      ui: { dot: "#a8744e", send: "#8f5e39", mineDark: "#754b2c", mineLight: "#8f5e39" }
    },
    {
      id: "slate",
      light: { a: "#a4aec7", b: "#687591", main: "#828ba3", ink: "#363c4f" },
      dark: { a: "#a0aabf", b: "#69758f", main: "#848da3", softVisor: "#e0e2eb", softInk: "#222633" },
      ui: { dot: "#7a7d8c", send: "#636675", mineDark: "#505361", mineLight: "#636675" }
    }
  ];
  function buildPaletteMap(palettes) {
    const byId = /* @__PURE__ */ new Map();
    for (const palette of palettes) {
      byId.set(palette.id, palette);
    }
    const get = (id) => {
      const entry = byId.get(id);
      if (!entry) {
        throw new Error(`Missing avatar palette: ${id}`);
      }
      return entry;
    };
    return {
      purple: get("purple"),
      teal: get("teal"),
      coral: get("coral"),
      blue: get("blue"),
      lime: get("lime"),
      amber: get("amber"),
      orange: get("orange"),
      pink: get("pink"),
      indigo: get("indigo"),
      sky: get("sky"),
      brown: get("brown"),
      slate: get("slate")
    };
  }
  var PALETTE_MAP = buildPaletteMap(AVATAR_PALETTES);

  // avatarEngine.ts
  var AVATAR_SHAPES = [
    "memoh",
    "star",
    "spark",
    "hex",
    "pentagon",
    "triangle",
    "drop",
    "clover",
    "puff",
    "ghost",
    "scallop",
    "shield"
  ];
  var AVATAR_EYES = ["tilt", "oval", "dot", "shiny", "happy", "wink", "star", "heart"];
  var AVATAR_MOUTHS = ["memoh", "smile", "grin", "cat", "o", "none"];
  var AVATAR_FACES = ["none", "blush", "freckle", "whisker"];
  var AVATAR_HEADWEARS = [
    "none",
    "ant-memoh",
    "ant-ball",
    "ant-one",
    "ahoge",
    "sprout",
    "halo",
    "phones",
    "beret",
    "beanie",
    "bow",
    "cat-ears"
  ];
  var DEFAULT_NEW_BOT_AVATAR = {
    shape: "memoh",
    color: "purple",
    eyes: "tilt",
    mouth: "memoh",
    face: "none",
    hw: "ant-memoh"
  };
  function fnv1a(input) {
    let hash = 2166136261;
    for (let i = 0; i < input.length; i += 1) {
      hash ^= input.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }
  function randomAvatarConfig() {
    const shape = AVATAR_SHAPES[Math.floor(Math.random() * AVATAR_SHAPES.length)] ?? "memoh";
    const color = AVATAR_PALETTES[Math.floor(Math.random() * AVATAR_PALETTES.length)]?.id ?? "purple";
    const eyes = AVATAR_EYES[Math.floor(Math.random() * 6)] ?? "tilt";
    const mouth = AVATAR_MOUTHS[Math.floor(Math.random() * 4)] ?? "memoh";
    const face = Math.random() < 0.25 ? "blush" : "none";
    const hwPool = ["none", "ant-memoh", "sprout", "halo", "beret", "bow", "ahoge"];
    const hw = shape === "memoh" ? "ant-memoh" : hwPool[Math.floor(Math.random() * hwPool.length)] ?? "none";
    return { shape, color, eyes, mouth, face, hw };
  }
  function resolveDeterministicAvatarConfig(seed, preferredColor) {
    const normalizedColor = preferredColor && Object.hasOwn(PALETTE_MAP, preferredColor) ? preferredColor : void 0;
    const trimmed = seed.trim();
    if (!trimmed) {
      return normalizedColor ? { ...DEFAULT_NEW_BOT_AVATAR, color: normalizedColor } : { ...DEFAULT_NEW_BOT_AVATAR };
    }
    const shape = AVATAR_SHAPES[fnv1a(`shape:${trimmed}`) % AVATAR_SHAPES.length] ?? "memoh";
    const color = normalizedColor ?? AVATAR_PALETTES[fnv1a(trimmed) % AVATAR_PALETTES.length]?.id ?? "purple";
    const eyes = shape === "memoh" ? "tilt" : ["tilt", "oval"][fnv1a(`eyes:${trimmed}`) % 2] ?? "oval";
    const mouth = shape === "memoh" ? "memoh" : ["memoh", "smile"][fnv1a(`mouth:${trimmed}`) % 2] ?? "smile";
    return {
      shape,
      color,
      eyes,
      mouth,
      face: "none",
      hw: shape === "memoh" ? "ant-memoh" : "none"
    };
  }
  function findInList(list, value) {
    if (typeof value !== "string") return null;
    for (const item of list) {
      if (item === value) return item;
    }
    return null;
  }
  function readProp(obj, key) {
    if (!Object.hasOwn(obj, key)) return void 0;
    return Reflect.get(obj, key);
  }
  function validateBotAvatarConfig(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const shape = findInList(AVATAR_SHAPES, readProp(raw, "shape"));
    const colorEntry = AVATAR_PALETTES.find((palette) => palette.id === readProp(raw, "color"));
    const eyes = findInList(AVATAR_EYES, readProp(raw, "eyes"));
    const mouth = findInList(AVATAR_MOUTHS, readProp(raw, "mouth"));
    const face = findInList(AVATAR_FACES, readProp(raw, "face"));
    const hw = findInList(AVATAR_HEADWEARS, readProp(raw, "hw"));
    if (!shape || !colorEntry || !eyes || !mouth || !face || !hw) return null;
    return {
      shape,
      color: colorEntry.id,
      eyes,
      mouth,
      face,
      hw
    };
  }
  var DEG = Math.PI / 180;
  var TAU = Math.PI * 2;
  var BODY_CONTOUR_SAMPLES = 96;
  var VISOR_CONTOUR_SAMPLES = 64;
  var r2 = (n) => Math.round(n * 100) / 100;
  var P = (p) => `${r2(p[0])},${r2(p[1])}`;
  function signedArea(pts) {
    let s = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      s += a[0] * b[1] - b[0] * a[1];
    }
    return s / 2;
  }
  function ensureCW(pts) {
    return signedArea(pts) < 0 ? pts.toReversed() : pts.slice();
  }
  function bbox(pts) {
    let x0 = 1e9;
    let y0 = 1e9;
    let x1 = -1e9;
    let y1 = -1e9;
    for (const [x, y] of pts) {
      if (x < x0) x0 = x;
      if (y < y0) y0 = y;
      if (x > x1) x1 = x;
      if (y > y1) y1 = y;
    }
    return [x0, y0, x1, y1];
  }
  function ptsToPath(pts) {
    const n = pts.length;
    if (n === 0) return "";
    let d = `M${P(pts[0])}`;
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n];
      const p1 = pts[i];
      const p2 = pts[(i + 1) % n];
      const p3 = pts[(i + 2) % n];
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += `C${P(c1)} ${P(c2)} ${P(p2)}`;
    }
    return d + "Z";
  }
  function canonicalizeContour(pts, count) {
    const uniform = resampleClosed(pts, count);
    let cx = 0;
    let cy = 0;
    for (const [x, y] of uniform) {
      cx += x;
      cy += y;
    }
    cx /= uniform.length;
    cy /= uniform.length;
    let bestIdx = 0;
    let bestDelta = Infinity;
    for (let i = 0; i < uniform.length; i++) {
      const p = uniform[i];
      const ang = Math.atan2(p[1] - cy, p[0] - cx);
      let delta = Math.abs(ang + Math.PI / 2);
      if (delta > Math.PI) delta = TAU - delta;
      if (delta < bestDelta) {
        bestDelta = delta;
        bestIdx = i;
      }
    }
    if (bestIdx === 0) return uniform;
    return [...uniform.slice(bestIdx), ...uniform.slice(0, bestIdx)];
  }
  function alignContourRotation(from, to) {
    const n = from.length;
    if (n === 0 || to.length !== n) return to.slice();
    let bestShift = 0;
    let bestCost = Infinity;
    for (let shift = 0; shift < n; shift++) {
      let cost = 0;
      for (let i = 0; i < n; i++) {
        const a = from[i];
        const b = to[(i + shift) % n];
        const dx = a[0] - b[0];
        const dy = a[1] - b[1];
        cost += dx * dx + dy * dy;
        if (cost >= bestCost) break;
      }
      if (cost < bestCost) {
        bestCost = cost;
        bestShift = shift;
      }
    }
    if (bestShift === 0) return to.slice();
    return [...to.slice(bestShift), ...to.slice(0, bestShift)];
  }
  function lerpContour(from, to, t) {
    const n = Math.min(from.length, to.length);
    return Array.from({ length: n }, (_, i) => {
      const a = from[i];
      const b = to[i];
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    });
  }
  function superellipsePts(a, b, exp, n = 128) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const t = i / n * TAU;
      const c = Math.cos(t);
      const s = Math.sin(t);
      pts.push([a * Math.sign(c) * Math.abs(c) ** (2 / exp), b * Math.sign(s) * Math.abs(s) ** (2 / exp)]);
    }
    return ensureCW(pts);
  }
  function polarPts(fn, n = 160, sx = 1, sy = 1, rot = 0) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const t = i / n * TAU;
      const r = fn(t);
      pts.push([Math.cos(t + rot) * r * sx, Math.sin(t + rot) * r * sy]);
    }
    return ensureCW(pts);
  }
  function roundedPolyPts(V, radius, perSeg = 14) {
    const n = V.length;
    const corners = V.map((v, i) => {
      const pv = V[(i - 1 + n) % n];
      const nx = V[(i + 1) % n];
      const d1 = Math.hypot(pv[0] - v[0], pv[1] - v[1]);
      const d2 = Math.hypot(nx[0] - v[0], nx[1] - v[1]);
      const rr = Math.min(radius, d1 * 0.46, d2 * 0.46);
      return {
        inP: [v[0] + (pv[0] - v[0]) * rr / d1, v[1] + (pv[1] - v[1]) * rr / d1],
        outP: [v[0] + (nx[0] - v[0]) * rr / d2, v[1] + (nx[1] - v[1]) * rr / d2],
        v
      };
    });
    const out = [];
    for (let i = 0; i < n; i++) {
      const k = corners[i];
      const nk = corners[(i + 1) % n];
      for (let j = 0; j < perSeg; j++) {
        const t = j / perSeg;
        const u = 1 - t;
        out.push([
          u * u * k.inP[0] + 2 * u * t * k.v[0] + t * t * k.outP[0],
          u * u * k.inP[1] + 2 * u * t * k.v[1] + t * t * k.outP[1]
        ]);
      }
      const edgeSteps = Math.max(4, Math.round(perSeg * 0.5));
      for (let j = 0; j < edgeSteps; j++) {
        const t = j / edgeSteps;
        out.push([k.outP[0] + (nk.inP[0] - k.outP[0]) * t, k.outP[1] + (nk.inP[1] - k.outP[1]) * t]);
      }
    }
    return ensureCW(out);
  }
  function resampleClosed(pts, count = 160) {
    const n = pts.length;
    const dists = [0];
    let total = 0;
    for (let i = 0; i < n; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % n];
      total += Math.hypot(b[0] - a[0], b[1] - a[1]);
      dists.push(total);
    }
    const out = [];
    let idx = 0;
    for (let i = 0; i < count; i++) {
      const target = i / count * total;
      while (idx < n - 1 && dists[idx + 1] < target) idx++;
      const segLen = dists[idx + 1] - dists[idx] || 1;
      const t = (target - dists[idx]) / segLen;
      const a = pts[idx];
      const b = pts[(idx + 1) % n];
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
    return ensureCW(out);
  }
  function smoothClosed(pts, iters = 2, alpha = 0.25) {
    let cur = pts;
    for (let k = 0; k < iters; k++) {
      const n = cur.length;
      const nxt = [];
      for (let i = 0; i < n; i++) {
        const p = cur[(i - 1 + n) % n];
        const c = cur[i];
        const q = cur[(i + 1) % n];
        nxt.push([c[0] * (1 - alpha) + (p[0] + q[0]) * 0.5 * alpha, c[1] * (1 - alpha) + (p[1] + q[1]) * 0.5 * alpha]);
      }
      cur = nxt;
    }
    return cur;
  }
  function unionCirclesPts(circles, n = 180, sy = 1, smoothIters = 4) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const t = i / n * TAU;
      const ux = Math.cos(t);
      const uy = Math.sin(t);
      let best = 0;
      for (const [cx, cy, R] of circles) {
        const b = ux * cx + uy * cy;
        const disc = b * b - (cx * cx + cy * cy) + R * R;
        if (disc >= 0) best = Math.max(best, b + Math.sqrt(disc));
      }
      pts.push([ux * best, uy * best * sy]);
    }
    return smoothClosed(resampleClosed(pts, 160), smoothIters, 0.3);
  }
  function makeStarPts(points, outerR, innerR, cornerR) {
    const V = [];
    for (let i = 0; i < points * 2; i++) {
      const ang = i * Math.PI / points - Math.PI / 2;
      const r = i % 2 === 0 ? outerR : innerR;
      V.push([Math.cos(ang) * r, Math.sin(ang) * r]);
    }
    return roundedPolyPts(V, cornerR, 10);
  }
  function makeDropPts() {
    const pts = [];
    const n = 160;
    for (let i = 0; i < n; i++) {
      const t = i / n * TAU;
      const s = Math.sin(t);
      const c = Math.cos(t);
      const taper = 0.66 + 0.38 * ((1 - c) * 0.5) ** 0.8;
      const x = s * taper * 0.94;
      const y = -c * 1.03 + 0.05 * (1 - c * c);
      pts.push([x, y]);
    }
    return smoothClosed(resampleClosed(pts, 160), 1, 0.22);
  }
  function makeCloverPts() {
    return unionCirclesPts(
      [
        [-0.44, -0.44, 0.54],
        [0.44, -0.44, 0.54],
        [0.44, 0.44, 0.54],
        [-0.44, 0.44, 0.54]
      ],
      200,
      1,
      1
    );
  }
  function makePuffPts() {
    return unionCirclesPts(
      [
        [-0.58, 0.12, 0.42],
        [0, -0.22, 0.52],
        [0.58, 0.12, 0.42],
        [-0.19, 0.24, 0.37],
        [0.19, 0.24, 0.37]
      ],
      200,
      1.06,
      1
    );
  }
  function makeGhostPts() {
    const pts = [];
    for (let i = 0; i <= 48; i++) {
      const t = Math.PI + i / 48 * Math.PI;
      const c = Math.cos(t);
      const s = Math.sin(t);
      pts.push([0.9 * Math.sign(c) * Math.abs(c) ** 0.9, 0.86 * Math.sign(s) * Math.abs(s) ** 0.9 - 0.14]);
    }
    for (let i = 1; i <= 12; i++) pts.push([0.9, -0.14 + i / 12 * 0.9]);
    for (let i = 1; i <= 60; i++) {
      const u = i / 60;
      pts.push([0.9 - u * 1.8, 0.76 + Math.abs(Math.sin(u * Math.PI * 3)) * 0.18]);
    }
    for (let i = 1; i < 12; i++) pts.push([-0.9, 0.76 - i / 12 * 0.9]);
    return smoothClosed(resampleClosed(pts, 160), 1, 0.2);
  }
  function makeScallopPts() {
    return polarPts((t) => 0.84 + 0.16 * Math.cos(6 * t), 180, 1, 1, -Math.PI / 2);
  }
  function makeShieldPts() {
    const V = [
      [-0.84, -0.8],
      [0, -0.89],
      [0.84, -0.8],
      [0.86, 0.08],
      [0, 0.98],
      [-0.86, 0.08]
    ];
    return roundedPolyPts(V, 0.22, 10);
  }
  function makeMemohHeadPts() {
    const pts = superellipsePts(1.1, 0.88, 3.95, 160);
    return ensureCW(pts.map(([x, y]) => [x * (1 + 0.02 * y), y]));
  }
  var MEMOH_EYE_PATH = "M-1.05,5.15c2.44-.14,4.45-1.96,4.84-4.37l.4-2.44c.31-1.9-1.22-3.59-3.14-3.48-2.44.14-4.45,1.96-4.84,4.37l-.4,2.44c-.31,1.9,1.22,3.59,3.14,3.48Z";
  var TARGET_BODY_AREA = Math.PI * 38.5 * 38.5;
  var REST_POSE = { yaw: 24, pitch: -11, roll: -4.5 };
  var REST_GAZE = { x: 0.42, y: -0.2 };
  var GEOM_CACHE = /* @__PURE__ */ new Map();
  function getShapeGeom(kind) {
    const hit = GEOM_CACHE.get(kind);
    if (hit) return hit;
    let raw;
    const aspectScale = [1, 1];
    let areaMul = 1;
    let visorRxFrac = 0.27;
    let visorRyFrac = 0.25;
    let visorExp = 2.15;
    let visorDy = 0;
    let faceDy = 0;
    let faceScale = 0.84;
    const faceRot = 0;
    let gaze = { rx: 4.5, ry: 3.5 };
    let spreadFrac = 0.26;
    let angL = -13;
    let angR = 13;
    let antLenL = 11.2;
    let antLenR = 11.2;
    let bodyCy = 51.5;
    switch (kind) {
      case "memoh":
        raw = makeMemohHeadPts();
        areaMul = 0.98;
        visorRxFrac = 0.295;
        visorRyFrac = 0.265;
        visorExp = 2.95;
        visorDy = 0.4;
        faceDy = 0.4;
        faceScale = 0.86;
        gaze = { rx: 4.8, ry: 3.6 };
        spreadFrac = 0.27;
        angL = -13;
        angR = 13;
        antLenL = 11.4;
        antLenR = 11.4;
        bodyCy = 54.5;
        break;
      case "star":
        raw = makeStarPts(5, 1, 0.52, 0.17);
        areaMul = 0.96;
        visorRxFrac = 0.235;
        visorRyFrac = 0.22;
        visorExp = 2.5;
        visorDy = 2.8;
        faceDy = 2.8;
        faceScale = 0.78;
        gaze = { rx: 4, ry: 3.2 };
        spreadFrac = 0.22;
        break;
      case "spark":
        raw = makeStarPts(4, 1.05, 0.5, 0.18);
        areaMul = 0.96;
        visorRxFrac = 0.23;
        visorRyFrac = 0.22;
        visorExp = 2.5;
        faceScale = 0.78;
        gaze = { rx: 4, ry: 3.2 };
        break;
      case "hex":
        raw = roundedPolyPts(
          Array.from({ length: 6 }, (_, i) => [Math.cos(i * 60 * DEG), Math.sin(i * 60 * DEG)]),
          0.19,
          10
        );
        areaMul = 1.02;
        visorRxFrac = 0.27;
        visorRyFrac = 0.255;
        visorExp = 2.75;
        faceScale = 0.84;
        gaze = { rx: 4.6, ry: 3.6 };
        break;
      case "pentagon":
        raw = roundedPolyPts(
          Array.from({ length: 5 }, (_, i) => [Math.cos((i * 72 - 90) * DEG), Math.sin((i * 72 - 90) * DEG)]),
          0.19,
          10
        );
        areaMul = 1;
        visorRxFrac = 0.265;
        visorRyFrac = 0.25;
        visorExp = 2.75;
        visorDy = 3;
        faceDy = 3;
        faceScale = 0.82;
        gaze = { rx: 4.4, ry: 3.4 };
        break;
      case "triangle":
        raw = roundedPolyPts(
          Array.from({ length: 3 }, (_, i) => [Math.cos((i * 120 - 90) * DEG), Math.sin((i * 120 - 90) * DEG)]),
          0.24,
          12
        );
        areaMul = 0.98;
        visorRxFrac = 0.235;
        visorRyFrac = 0.215;
        visorExp = 2.55;
        visorDy = 6.8;
        faceDy = 6.8;
        faceScale = 0.76;
        gaze = { rx: 3.8, ry: 3 };
        break;
      case "drop":
        raw = makeDropPts();
        areaMul = 1;
        visorRxFrac = 0.27;
        visorRyFrac = 0.24;
        visorExp = 2.5;
        visorDy = 5.6;
        faceDy = 5.6;
        faceScale = 0.8;
        gaze = { rx: 4.2, ry: 3.2 };
        break;
      case "clover":
        raw = makeCloverPts();
        areaMul = 1;
        visorRxFrac = 0.26;
        visorRyFrac = 0.25;
        visorExp = 2.55;
        faceScale = 0.82;
        gaze = { rx: 4.4, ry: 3.5 };
        break;
      case "puff":
        raw = makePuffPts();
        areaMul = 0.96;
        visorRxFrac = 0.28;
        visorRyFrac = 0.245;
        visorExp = 2.65;
        visorDy = 3.2;
        faceDy = 3.4;
        faceScale = 0.82;
        gaze = { rx: 4.6, ry: 3.2 };
        spreadFrac = 0.22;
        break;
      case "ghost":
        raw = makeGhostPts();
        areaMul = 1.02;
        visorRxFrac = 0.26;
        visorRyFrac = 0.235;
        visorExp = 2.7;
        visorDy = -4.5;
        faceDy = -4.5;
        faceScale = 0.78;
        gaze = { rx: 4, ry: 3.2 };
        break;
      case "scallop":
        raw = makeScallopPts();
        areaMul = 1;
        visorRxFrac = 0.255;
        visorRyFrac = 0.245;
        visorExp = 2.55;
        faceScale = 0.82;
        gaze = { rx: 4.4, ry: 3.5 };
        break;
      case "shield":
        raw = makeShieldPts();
        areaMul = 1;
        visorRxFrac = 0.27;
        visorRyFrac = 0.25;
        visorExp = 2.75;
        visorDy = -3.4;
        faceDy = -3.4;
        faceScale = 0.82;
        gaze = { rx: 4.4, ry: 3.4 };
        break;
      default:
        raw = makeMemohHeadPts();
        break;
    }
    const shaped = ensureCW(raw.map(([x, y]) => [x * aspectScale[0], y * aspectScale[1]]));
    const [rx0, ry0, rx1, ry1] = bbox(shaped);
    const rcx = (rx0 + rx1) / 2;
    const rcy = (ry0 + ry1) / 2;
    const centered = shaped.map(([x, y]) => [x - rcx, y - rcy]);
    const rawArea = Math.abs(signedArea(centered));
    const k = Math.sqrt(TARGET_BODY_AREA * areaMul / rawArea);
    const bodyPts = canonicalizeContour(
      ensureCW(centered.map(([x, y]) => [x * k + 50, y * k + bodyCy])),
      BODY_CONTOUR_SAMPLES
    );
    const [bx0, by0, bx1, by1] = bbox(bodyPts);
    const bw = bx1 - bx0;
    const bh = by1 - by0;
    const mcx = (bx0 + bx1) / 2;
    const mcy = (by0 + by1) / 2;
    const visorPts = canonicalizeContour(
      superellipsePts(bw * visorRxFrac, bh * visorRyFrac, visorExp, 96).map(([x, y]) => [
        x + mcx,
        y + mcy + visorDy
      ]),
      VISOR_CONTOUR_SAMPLES
    );
    const topAt = (x) => {
      let best = null;
      let bx = x;
      for (const p of bodyPts) {
        if (Math.abs(p[0] - x) < 2.8 && (best === null || p[1] < best)) {
          best = p[1];
          bx = p[0];
        }
      }
      return [bx, best ?? by0];
    };
    const rowAt = (y) => {
      let l = null;
      let r = null;
      for (const p of bodyPts) {
        if (Math.abs(p[1] - y) < 3) {
          if (l === null || p[0] < l) l = p[0];
          if (r === null || p[0] > r) r = p[0];
        }
      }
      return [l ?? bx0, r ?? bx1];
    };
    const antL = topAt(mcx - bw * spreadFrac);
    const antR = topAt(mcx + bw * spreadFrac);
    const crown = topAt(mcx);
    const faceY = mcy + faceDy;
    const [sl, sr] = rowAt(faceY);
    const bowEdge = topAt(mcx + bw * 0.28);
    const g = {
      id: kind,
      bodyPath: ptsToPath(bodyPts),
      visorPath: ptsToPath(visorPts),
      bodyPts,
      visorPts,
      bounds: { x0: bx0, y0: by0, x1: bx1, y1: by1, w: bw, h: bh, cx: mcx, cy: mcy },
      face: { x: mcx, y: faceY, s: faceScale, rot: faceRot },
      gaze,
      antL: { p: [antL[0], antL[1] + 2.4], a: angL, len: antLenL, w: 5.5 },
      antR: { p: [antR[0], antR[1] + 2.4], a: angR, len: antLenR, w: 5.5 },
      crown: [crown[0], crown[1] + 2],
      sideL: [sl + 1, faceY],
      sideR: [sr - 1, faceY],
      bowPt: { p: [bowEdge[0] + 1.5, bowEdge[1] + 2.4], a: 22 }
    };
    GEOM_CACHE.set(kind, g);
    return g;
  }
  function stepAvatarSpring(s, omega, zeta, dt) {
    const steps = Math.max(1, Math.ceil(dt * 120));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      s.v += (-2 * zeta * omega * s.v - omega * omega * (s.x - s.t)) * h;
      s.x += s.v * h;
    }
  }
  var stepSpring = stepAvatarSpring;
  var subs = /* @__PURE__ */ new Set();
  var rafId = 0;
  var lastNow = 0;
  function stopTickIfIdle() {
    if (subs.size === 0 && rafId) {
      if (typeof cancelAnimationFrame !== "undefined") {
        cancelAnimationFrame(rafId);
      }
      rafId = 0;
      lastNow = 0;
    }
  }
  function loop(now) {
    if (!lastNow) lastNow = now;
    const dt = Math.min(0.05, Math.max(1e-3, (now - lastNow) / 1e3));
    lastNow = now;
    for (const fn of subs) {
      if (!fn(now, dt)) {
        subs.delete(fn);
      }
    }
    if (subs.size > 0) {
      rafId = requestAnimationFrame(loop);
    } else {
      rafId = 0;
      lastNow = 0;
    }
  }
  function startTick(fn) {
    subs.add(fn);
    if (!rafId && typeof requestAnimationFrame !== "undefined") {
      rafId = requestAnimationFrame(loop);
    }
  }
  var observedEntries = /* @__PURE__ */ new WeakMap();
  var observedCount = 0;
  var avatarObserver;
  function subscribeVisibleAvatarTick(svg, fn, onVisibilityChange) {
    if (typeof IntersectionObserver === "undefined") {
      onVisibilityChange?.(true);
      return {
        wake() {
          startTick(fn);
        },
        dispose() {
          subs.delete(fn);
          stopTickIfIdle();
        }
      };
    }
    const state = {
      fn,
      onVisibilityChange,
      visible: false,
      pendingWake: false
    };
    avatarObserver ??= new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const item = observedEntries.get(entry.target);
        if (!item) continue;
        const nextVisible = entry.isIntersecting;
        if (item.visible === nextVisible) continue;
        item.visible = nextVisible;
        if (nextVisible) {
          if (item.pendingWake) {
            item.pendingWake = false;
            startTick(item.fn);
          }
        } else if (subs.delete(item.fn)) {
          item.pendingWake = true;
          stopTickIfIdle();
        }
        item.onVisibilityChange?.(nextVisible);
      }
    });
    if (!observedEntries.has(svg)) {
      observedCount += 1;
    }
    observedEntries.set(svg, state);
    avatarObserver.observe(svg);
    return {
      wake() {
        if (state.visible) {
          startTick(fn);
        } else {
          state.pendingWake = true;
        }
      },
      dispose() {
        avatarObserver?.unobserve(svg);
        if (observedEntries.delete(svg)) {
          observedCount = Math.max(0, observedCount - 1);
          if (observedCount === 0) {
            avatarObserver?.disconnect();
            avatarObserver = void 0;
          }
        }
        subs.delete(fn);
        stopTickIfIdle();
        state.visible = false;
        state.pendingWake = false;
      }
    };
  }
  function makeRng(seed) {
    let s = (seed | 0) ^ 2654435769;
    return () => {
      s = s + 1831565813 | 0;
      let t = Math.imul(s ^ s >>> 15, s | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  var clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  var smoothstep = (e) => {
    const t = clamp(e, 0, 1);
    return t * t * (3 - 2 * t);
  };
  var bellSq = (t, a, b) => t <= a || t >= b ? 0 : Math.sin(Math.PI * (t - a) / (b - a)) ** 2;
  function isSpringSettled(spring, posEps, velEps) {
    if (Math.abs(spring.x - spring.t) <= posEps && Math.abs(spring.v) <= velEps) {
      spring.x = spring.t;
      spring.v = 0;
      return true;
    }
    return false;
  }
  function createGazeMotion(seed, compact = false) {
    const rng = makeRng(seed);
    const yawS = { x: REST_POSE.yaw, v: 0, t: REST_POSE.yaw };
    const pitchS = { x: REST_POSE.pitch, v: 0, t: REST_POSE.pitch };
    const rollS = { x: REST_POSE.roll, v: 0, t: REST_POSE.roll };
    const scaleS = { x: 1, v: 0, t: 1 };
    let blinkStart = -1;
    let activePoke = null;
    let pokeSeq = 0;
    return {
      poke(kind) {
        const k = kind ?? ["bounce", "nod", "tilt"][pokeSeq++ % 3] ?? "bounce";
        activePoke = { kind: k, t: 0, dir: pokeSeq % 2 === 0 ? 1 : -1 };
      },
      triggerBlink(now = typeof performance !== "undefined" ? performance.now() : 0) {
        if (blinkStart < 0) blinkStart = now;
      },
      nextBlinkDelayMs() {
        return compact ? 18e3 + rng() * 2e4 : 1e4 + rng() * 1e4;
      },
      step(now, dt, rect, localPtr, follow, reduced) {
        let tYaw = REST_POSE.yaw;
        let tPitch = REST_POSE.pitch;
        let tRoll = REST_POSE.roll;
        const tScale = 1;
        let tracking = false;
        if (follow && !reduced && localPtr.hovered && rect && rect.width > 0) {
          const cx = rect.left + rect.width * 0.5;
          const cy = rect.top + rect.height * 0.52;
          const dx = localPtr.x - cx;
          const dy = localPtr.y - cy;
          const dist = Math.hypot(dx, dy);
          let nx = 0;
          let ny = 0;
          if (dist > 0.5) {
            const reach = Math.max(rect.width * 1.4, 80);
            const mag = Math.tanh(dist / reach);
            nx = dx / dist * mag;
            ny = dy / dist * mag;
          }
          tYaw = nx * 32;
          tPitch = ny * 22;
          tRoll = -nx * 4.5 + nx * ny * 3.5;
          tracking = true;
        }
        yawS.t = tYaw;
        pitchS.t = tPitch;
        rollS.t = tRoll;
        scaleS.t = tScale;
        const omega = tracking ? 9.5 : 5.2;
        stepSpring(yawS, omega, 0.98, dt);
        stepSpring(pitchS, omega, 0.98, dt);
        stepSpring(rollS, omega, 0.98, dt);
        stepSpring(scaleS, 6, 0.98, dt);
        const springsSettled = isSpringSettled(yawS, 0.02, 0.05) && isSpringSettled(pitchS, 0.02, 0.05) && isSpringSettled(rollS, 0.02, 0.05) && isSpringSettled(scaleS, 5e-4, 5e-3);
        let sx = scaleS.x;
        let sy = scaleS.x;
        let addYaw = 0;
        let addPitch = 0;
        let addRoll = 0;
        const addTx = 0;
        let addTy = 0;
        if (activePoke) {
          activePoke.t += dt;
          const dur = activePoke.kind === "bounce" ? 0.56 : activePoke.kind === "nod" ? 0.48 : 0.52;
          const u = clamp(activePoke.t / dur, 0, 1);
          const d = activePoke.dir;
          if (activePoke.kind === "bounce") {
            const sq = bellSq(u, 0, 0.2) + bellSq(u, 0.8, 1);
            const air = bellSq(u, 0.16, 0.84);
            addTy -= 7.5 * air;
            addPitch -= 12 * air;
            addRoll += 6 * d * air;
            sx *= 1 + 0.08 * sq - 0.04 * air;
            sy *= 1 - 0.09 * sq + 0.05 * air;
          } else if (activePoke.kind === "nod") {
            const dip = bellSq(u, 0, 0.52) + 0.55 * bellSq(u, 0.45, 0.96);
            addPitch += 18 * dip;
            addTy += 2.2 * dip;
          } else {
            const env = Math.sin(u * Math.PI);
            const swing = Math.sin(u * Math.PI * 2) * env;
            addRoll += 14 * swing * d;
            addYaw += 20 * swing * d;
          }
          if (u >= 1) activePoke = null;
        }
        let blinkScaleY = 1;
        if (!reduced && blinkStart >= 0) {
          const bt = (now - blinkStart) / 240;
          if (bt >= 1) {
            blinkStart = -1;
          } else if (bt < 0.28) {
            blinkScaleY = 1 - 0.94 * smoothstep(bt / 0.28);
          } else if (bt < 0.4) {
            blinkScaleY = 0.06;
          } else {
            const o = (bt - 0.4) / 0.6;
            blinkScaleY = 0.06 + 0.94 * smoothstep(o);
          }
        }
        return {
          yaw: clamp(yawS.x + addYaw, -38, 38),
          pitch: clamp(pitchS.x + addPitch, -26, 26),
          roll: clamp(rollS.x + addRoll, -20, 20),
          tx: clamp(addTx, -5, 5),
          ty: clamp(addTy, -10, 6),
          sx,
          sy,
          blinkScaleY,
          settled: springsSettled && activePoke === null && blinkStart < 0
        };
      }
    };
  }
  return __toCommonJS(entry_exports);
})();
