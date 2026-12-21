/* avatar-render.js: draws a Bot avatar as SVG, without React.
 *
 * Ported from https://github.com/felinics/Memoh, branch v2, commit 8933c8b82d24338921e5259e21b28a406842476e
 *   packages/portal/src/features/auth/Avatar3D.tsx
 * License: AGPLv3, as stated by upstream. Full text: demo-app/LICENSE in this repository.
 *
 * Geometry and palettes come from avatar-engine.js. */
(function (g) {
  'use strict';
  const clamp = (v, a = 0, z = 1) => Math.max(a, Math.min(z, v));
  const lerp = (a, z, t) => a + (z - a) * t;
  const bell = (t, a, z) => (t <= a || t >= z ? 0 : Math.sin((Math.PI * (t - a)) / (z - a)) ** 2);
  const E = { in: (t) => t * t };
  const pop = (t, t0, d = 0.5) => {
    const x = (t - t0) / d;
    if (x <= 0) return 0;
    if (x >= 1.8) return 1;
    return 1 - Math.exp(-5.2 * x) * Math.cos(7.2 * x);
  };
  const hex2 = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const mix = (c1, c2, t) => {
    if (t <= 0) return c1;
    if (t >= 1) return c2;
    const a = hex2(c1), z = hex2(c2);
    return '#' + a.map((v, i) => Math.round(lerp(v, z[i], t)).toString(16).padStart(2, '0')).join('');
  };

  // ---------- avatar renderer (port of Avatar3D.tsx) ----------
  const AE = g.MemohAvatarEngine;
  const ART = AE.AVATAR_ART_COLORS;
  const SLAB = [[-10.5, 0.9], [-7.5, 0.965], [-4.0, 0.992], [0.0, 1.0], [4.0, 0.992], [7.5, 0.965], [10.5, 0.9]];
  const VISOR_Z = 10.6, FACE_Z = 11.4, HW_BACK_Z = -2.2, HW_FRONT_Z = 3.2;
  const EYE_X = 11.4, EYE_Y = -1.6, DEG = Math.PI / 180;
  const REST = AE.REST_POSE; // { yaw: 24, pitch: -11, roll: -4.5 }

  function proj(yawDeg, pitchDeg, rollDeg, tx, ty, sx, sy) {
    const y = yawDeg * DEG, p = pitchDeg * DEG, r = rollDeg * DEG;
    const cy = Math.cos(y), sinY = Math.sin(y), cp = Math.cos(p), sp = Math.sin(p), cr = Math.cos(r), sr = Math.sin(r);
    const m0 = cr * cy, m1 = -cr * sinY * sp - sr * cp, m2 = cr * sinY * cp - sr * sp;
    const m3 = sr * cy, m4 = -sr * sinY * sp + cr * cp, m5 = sr * sinY * cp + cr * sp;
    const m = (z, s) => {
      const a = m0 * s * sx, bb = m3 * s * sy, c = m1 * s * sx, d = m4 * s * sy;
      const e = 50 + tx + m2 * z * sx, f = 52 + ty + m5 * z * sy;
      return `matrix(${a.toFixed(4)},${bb.toFixed(4)},${c.toFixed(4)},${d.toFixed(4)},${e.toFixed(2)},${f.toFixed(2)})`;
    };
    return { m, sLx: Math.max(0.72, 1 + 0.22 * sinY), sRx: Math.max(0.72, 1 - 0.22 * sinY) };
  }

  function eyeSvg(kind, sd, fill, bg) {
    const tilt = `<path d="${AE.MEMOH_EYE_PATH}" fill="${fill}" transform="rotate(4.5)"/>`;
    const happy = `<path d="M-4.5,1.6 Q0,-4.6 4.5,1.6" fill="none" stroke="${fill}" stroke-width="3.05" stroke-linecap="round"/>`;
    switch (kind) {
      case 'oval': return `<ellipse rx="4.0" ry="5.1" fill="${fill}"/>`;
      case 'dot': return `<circle r="4.1" fill="${fill}"/>`;
      case 'shiny': return `<ellipse rx="4.7" ry="5.4" fill="${fill}"/><circle cx="1.35" cy="-1.75" r="1.65" fill="${bg}"/><circle cx="-1.35" cy="1.75" r="0.85" fill="${bg}" opacity="0.9"/>`;
      case 'happy': return happy;
      case 'wink': return sd > 0 ? happy : tilt;
      case 'star': return `<path d="M0,-5.5 Q1.1,-1.1 5.5,0 Q1.1,1.1 0,5.5 Q-1.1,1.1 -5.5,0 Q-1.1,-1.1 0,-5.5 Z" fill="${fill}"/>`;
      case 'heart': return `<path d="M0,4.5 C-6.0,0 -4.3,-5.8 0,-2.4 C4.3,-5.8 6.0,0 0,4.5 Z" fill="${fill}"/>`;
      default: return tilt;
    }
  }
  function mouthSvg(kind, stroke) {
    switch (kind) {
      case 'none': return '';
      case 'smile': return `<path d="M-5.0,6.6 Q0,11.8 5.0,6.6" fill="none" stroke="${stroke}" stroke-width="3.0" stroke-linecap="round"/>`;
      case 'grin': return `<path d="M-5.6,6.0 L5.6,6.0 A5.6,5.4 0 0 1 -5.6,6.0 Z" fill="${stroke}" stroke="${stroke}" stroke-width="1.0" stroke-linejoin="round"/>`;
      case 'cat': return `<path d="M-5.4,6.6 Q-2.7,10.4 0,7.2 Q2.7,10.4 5.4,6.6" fill="none" stroke="${stroke}" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/>`;
      case 'o': return `<ellipse cy="8.2" rx="2.6" ry="3.2" fill="${stroke}"/>`;
      default: return `<path d="M-5.4,7.4 C-2.1,8.6 2.6,8.5 6.0,5.3" fill="none" stroke="${stroke}" stroke-width="3.05" stroke-linecap="round"/>`;
    }
  }
  function cheeksSvg(kind, ink) {
    if (kind === 'blush') {
      return { under: `<ellipse cx="-16.8" cy="5.0" rx="4.2" ry="2.3" fill="${ART.blush}" opacity="0.55"/><ellipse cx="16.8" cy="5.0" rx="4.2" ry="2.3" fill="${ART.blush}" opacity="0.55"/>`, over: '' };
    }
    if (kind === 'freckle') {
      const pts = [[-17.4, 4.6], [-14.8, 5.9], [-18.0, 7.0], [17.4, 4.6], [14.8, 5.9], [18.0, 7.0]];
      return { under: pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.0" fill="${ink}" opacity="0.5"/>`).join(''), over: '' };
    }
    if (kind === 'whisker') {
      return { under: '', over: `<g fill="none" stroke="${ink}" stroke-opacity="0.55" stroke-width="1.45" stroke-linecap="round"><path d="M-12,5.2 L-21.5,4.2 M-12.2,7.0 L-22,7.2 M-12,8.8 L-21,10.5"/><path d="M12,5.2 L21.5,4.2 M12.2,7.0 L22,7.2 M12,8.8 L21,10.5"/></g>` };
    }
    return { under: '', over: '' };
  }
  function headwearSvg(hw, G, main) {
    if (!hw || hw === 'none') return { back: '', front: '' };
    const cx = G.crown[0], cy = G.crown[1];
    const hatW = Math.max(30, Math.min(40, G.bounds.w * 0.48));
    const L = G.antL, R = G.antR;
    switch (hw) {
      case 'ant-memoh':
        return { front: '', back:
          `<g transform="translate(${L.p[0]},${L.p[1]}) rotate(${L.a})"><path d="M0,6.5 L0,${-L.len}" stroke="${main}" stroke-width="${L.w}" stroke-linecap="round"/></g>` +
          `<g transform="translate(${R.p[0]},${R.p[1]}) rotate(${R.a})"><path d="M0,6.5 L0,${-R.len}" stroke="${main}" stroke-width="${R.w}" stroke-linecap="round"/></g>` };
      case 'ant-ball':
        return { front: '', back:
          `<g transform="translate(${L.p[0]},${L.p[1]}) rotate(${L.a - 5})"><path d="M0,6.5 L0,-11.5" stroke="${main}" stroke-width="3.4" stroke-linecap="round"/><circle cx="0" cy="-11.5" r="4.0" fill="${main}"/></g>` +
          `<g transform="translate(${R.p[0]},${R.p[1]}) rotate(${R.a + 3})"><path d="M0,6.5 L0,-10.5" stroke="${main}" stroke-width="3.4" stroke-linecap="round"/><circle cx="0" cy="-10.5" r="4.0" fill="${main}"/></g>` };
      case 'ant-one':
        return { front: '', back: `<g transform="translate(${cx},${cy}) rotate(5)"><path d="M0,6.5 L0,-13.5" stroke="${main}" stroke-width="3.5" stroke-linecap="round"/><circle cx="0" cy="-13.5" r="4.5" fill="${main}"/></g>` };
      case 'ahoge':
        return { front: '', back: `<g transform="translate(${cx},${cy})"><path d="M0,6 C-1,-4 10,-6 7.5,-15.5" fill="none" stroke="${main}" stroke-width="4.6" stroke-linecap="round"/></g>` };
      case 'sprout':
        return { front: '', back: `<g transform="translate(${cx},${cy})"><path d="M0,6 Q-1,-2 1,-10" fill="none" stroke="${ART.sproutStem}" stroke-width="3.0" stroke-linecap="round"/><path d="M1,-9 C-4,-15 -12,-13 -12.5,-8 C-7.5,-5 -2.5,-5.5 1,-9 Z" fill="${ART.sproutLeafLight}"/><path d="M1,-10 C4,-18 12,-18.5 13.5,-13 C9.5,-8.5 4.8,-8 1,-10 Z" fill="${ART.sproutLeafDark}"/></g>` };
      case 'halo':
        return { back: '', front: `<g transform="translate(${cx},${cy - 10})"><ellipse rx="${hatW * 0.44}" ry="4.2" fill="none" stroke="${ART.haloOuter}" stroke-width="3.4"/><ellipse rx="${hatW * 0.44}" ry="4.2" cy="-0.6" fill="none" stroke="${ART.haloInner}" stroke-width="1.2" opacity="0.9"/></g>` };
      case 'phones': {
        const lx = G.sideL[0], ly = G.sideL[1], rx = G.sideR[0], ry = G.sideR[1], topY = G.bounds.y0 - 14;
        return {
          back: `<path d="M${lx + 2},${ly - 2} C${lx - 1},${topY} ${rx + 1},${topY} ${rx - 2},${ry - 2}" fill="none" stroke="${ART.hatInk}" stroke-width="4.2" stroke-linecap="round"/>`,
          front: `<g transform="translate(${lx},${ly})"><rect x="-5.2" y="-8.5" width="10.4" height="17" rx="5.2" fill="${ART.hatInk}"/><rect x="-2.4" y="-4.6" width="4.8" height="9.2" rx="2.4" fill="${main}"/></g>` +
                 `<g transform="translate(${rx},${ry})"><rect x="-5.2" y="-8.5" width="10.4" height="17" rx="5.2" fill="${ART.hatInk}"/><rect x="-2.4" y="-4.6" width="4.8" height="9.2" rx="2.4" fill="${main}"/></g>` };
      }
      case 'beret':
        return { back: '', front: `<g transform="translate(${cx - 1},${cy + 2}) rotate(-7)"><ellipse cx="1.2" cy="1.0" rx="${hatW * 0.54}" ry="6.2" fill="${ART.hatInk}"/><ellipse cx="-0.4" cy="0" rx="${hatW * 0.51}" ry="5.6" fill="${ART.hatInkLight}"/><path d="M-0.8,-5 Q1,-9.8 2.8,-10.2" fill="none" stroke="${ART.hatInk}" stroke-width="2.5" stroke-linecap="round"/></g>` };
      case 'beanie': {
        const hh = hatW / 2;
        return { back: '', front: `<g transform="translate(${cx},${cy + 3.5})"><path d="M${-hh + 1},1 C${-hh + 1},${-hatW * 0.56} ${hh - 1},${-hatW * 0.56} ${hh - 1},1 Z" fill="${main}"/><path d="M${-hh - 1},2.2 Q0,-2.2 ${hh + 1},2.2" fill="none" stroke="${ART.beanieRim}" stroke-width="6.2" stroke-linecap="round"/><circle cy="${-hatW * 0.44 - 2}" r="4.0" fill="${main}"/></g>` };
      }
      case 'bow':
        return { back: '', front: `<g transform="translate(${G.bowPt.p[0]},${G.bowPt.p[1]}) rotate(${G.bowPt.a})"><path d="M-1.2,1.0 L-3.8,6.8 M1.2,1.0 L3.8,6.8" stroke="${ART.bowTail}" stroke-width="2.2" stroke-linecap="round"/><path d="M0,0 C-3.8,-7.2 -11.5,-6.4 -10.5,0.8 C-9.6,6.0 -3.8,3.6 0,0 Z M0,0 C3.8,-7.2 11.5,-6.4 10.5,0.8 C9.6,6.0 3.8,3.6 0,0 Z" fill="${ART.bowWing}"/><circle r="2.9" fill="${ART.bowKnot}"/></g>` };
      case 'cat-ears':
        return { front: '', back:
          `<g transform="translate(${L.p[0]},${L.p[1] + 1.5}) rotate(${L.a - 8})"><path d="M-9.5,6 Q-1,-16 0.5,-16 Q2,-16 9.5,6 Z" fill="${main}"/><path d="M-4.6,3 Q-0.5,-9 0.2,-9 Q1,-9 4.6,3 Z" fill="${ART.catInnerEar}" opacity="0.52"/></g>` +
          `<g transform="translate(${R.p[0]},${R.p[1] + 1.5}) rotate(${R.a + 4})"><path d="M-9.5,6 Q-1,-16 0.5,-16 Q2,-16 9.5,6 Z" fill="${main}"/><path d="M-4.6,3 Q-0.5,-9 0.2,-9 Q1,-9 4.6,3 Z" fill="${ART.catInnerEar}" opacity="0.52"/></g>` };
      default:
        return { back: '', front: '' };
    }
  }

  const alignCache = new Map();
  function aligned(aId, bId, key) {
    const k = aId + '>' + bId + ':' + key;
    let v = alignCache.get(k);
    if (!v) {
      const A = AE.getShapeGeom(aId), B = AE.getShapeGeom(bId);
      v = AE.alignContourRotation(A[key], B[key]);
      alignCache.set(k, v);
    }
    return v;
  }

  /* o: { cfg, to?, m?, pose?, blink?, eyes?, uid, hw? (0..1 scale override), visor? } */
  function avatarMarkup(o) {
    const A = o.cfg, B = o.to && o.m > 0 ? o.to : null, m = B ? clamp(o.m) : 0;
    const GA = AE.getShapeGeom(A.shape), GB = B ? AE.getShapeGeom(B.shape) : GA;
    const palA = AE.PALETTE_MAP[A.color].light, palB = B ? AE.PALETTE_MAP[B.color].light : palA;
    const cm = B ? clamp(o.cm ?? m) : 0; // colour cross-fade (the app uses a 200 ms fill transition)
    const main = mix(palA.main, palB.main, cm), ink = mix(palA.ink, palB.ink, cm);
    const late = m >= 0.5;
    const cur = late && B ? B : A;
    const G = late ? GB : GA;
    let bodyPath = GA.bodyPath, visorPath = GA.visorPath, face = GA.face;
    if (B && m > 0) {
      if (m >= 1) { bodyPath = GB.bodyPath; visorPath = GB.visorPath; face = GB.face; }
      else if (A.shape !== B.shape) {
        bodyPath = AE.ptsToPath(AE.lerpContour(GA.bodyPts, aligned(A.shape, B.shape, 'bodyPts'), m));
        visorPath = AE.ptsToPath(AE.lerpContour(GA.visorPts, aligned(A.shape, B.shape, 'visorPts'), m));
        face = { x: lerp(GA.face.x, GB.face.x, m), y: lerp(GA.face.y, GB.face.y, m), s: lerp(GA.face.s, GB.face.s, m), rot: 0 };
      }
    }
    const ps = o.pose || REST;
    const pr = proj(clamp(ps.yaw ?? REST.yaw, -38, 38), clamp(ps.pitch ?? REST.pitch, -26, 26), clamp(ps.roll ?? REST.roll, -20, 20),
      ps.tx || 0, ps.ty || 0, ps.sx ?? 1, ps.sy ?? 1);
    let blink = o.blink ?? 1;
    let hwS = o.hw ?? 1;
    if (B && m > 0 && m < 1) {
      const changedFace = A.eyes !== B.eyes || A.mouth !== B.mouth;
      if (changedFace) blink = Math.min(blink, 1 - 0.94 * bell(m, 0.3, 0.7));
      if (A.hw !== B.hw || A.shape !== B.shape) hwS *= m < 0.5 ? 1 - E.in(clamp(m / 0.42)) : pop(m, 0.5, 0.3);
    }
    const hw = headwearSvg(cur.hw, G, main);
    const hwWrap = (inner) => inner ? `<g transform="translate(${G.crown[0].toFixed(2)},${(G.crown[1] + 6).toFixed(2)}) scale(${hwS.toFixed(3)}) translate(${(-G.crown[0]).toFixed(2)},${(-G.crown[1] - 6).toFixed(2)})">${inner}</g>` : '';
    const eyes = o.eyes || cur.eyes;
    const ch = cheeksSvg(cur.face, ink);
    const id = o.uid;
    let s = `<defs><path id="${id}" d="${bodyPath}" transform="translate(-50,-52)"/></defs>`;
    if (hw.back) s += `<g transform="${pr.m(HW_BACK_Z, 1)}"><g transform="translate(-50,-52)">${hwWrap(hw.back)}</g></g>`;
    s += '<g>';
    for (const [z, cap] of SLAB) s += `<use href="#${id}" fill="${main}" transform="${pr.m(z, cap)}"/>`;
    s += '</g>';
    s += `<g transform="${pr.m(VISOR_Z, 0.94)}"><path d="${visorPath}" fill="${o.visor || ART.visorLight}" transform="translate(-50,-52)"/></g>`;
    if (hw.front) s += `<g transform="${pr.m(HW_FRONT_Z, 1)}"><g transform="translate(-50,-52)">${hwWrap(hw.front)}</g></g>`;
    s += `<g transform="${pr.m(FACE_Z, 0.94)}"><g transform="translate(${(face.x - 50).toFixed(2)},${(face.y - 52).toFixed(2)}) rotate(${face.rot}) scale(${face.s.toFixed(3)})">` +
      ch.under +
      `<g transform="translate(${-EYE_X},${EYE_Y}) scale(${pr.sLx.toFixed(3)},${blink.toFixed(3)})">${eyeSvg(eyes, -1, ink, ART.visorLight)}</g>` +
      `<g transform="translate(${EYE_X},${EYE_Y}) scale(${pr.sRx.toFixed(3)},${blink.toFixed(3)})">${eyeSvg(eyes, 1, ink, ART.visorLight)}</g>` +
      mouthSvg(cur.mouth, ink) + ch.over + '</g></g>';
    return s;
  }

  let uidN = 0;
  const SVGNS = 'http://www.w3.org/2000/svg';
  class Avatar {
    constructor(cfg, size) {
      this.cfg = cfg;
      this.uid = 'mav' + (++uidN);
      const el = document.createElementNS(SVGNS, 'svg');
      el.setAttribute('viewBox', '0 0 100 100');
      el.setAttribute('class', 'av');
      el.style.width = size + 'px';
      el.style.height = size + 'px';
      this.el = el;
      this.last = '';
      this.draw();
    }
    draw(o = {}) {
      const s = avatarMarkup({ cfg: this.cfg, uid: this.uid, ...o });
      if (s !== this.last) { this.el.innerHTML = s; this.last = s; }
    }
  }
  const avatarSvg = (cfg, size, o = {}) => `<svg class="av" viewBox="0 0 100 100" style="width:${size}px;height:${size}px">${avatarMarkup({ cfg, uid: 'mav' + (++uidN), ...o })}</svg>`;


  g.MemohAvatar = { AE, REST, Avatar, avatarMarkup, avatarSvg, eyeSvg, mix };
})(window);
