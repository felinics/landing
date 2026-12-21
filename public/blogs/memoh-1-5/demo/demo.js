/* demo.js: the three working examples in /blogs/memoh-1-5 (see the note at the top of index.html).
 * Needs avatar-engine.js and avatar-render.js. Runs entirely in the browser; nothing typed here is sent. */
(function () {
  'use strict';
  const MA = window.MemohAvatar;
  if (!MA) return;
  const AE = MA.AE;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const smooth = (t) => t * t * (3 - 2 * t);
  const fmt = (n) => n.toLocaleString('en-US');
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };

  const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
  let reduce = mqReduce.matches;
  mqReduce.addEventListener('change', (e) => { reduce = e.matches; });

  // ---------- which demo this frame shows ----------
  const DEMOS = ['answers', 'faces', 'teams'];
  const wanted = new URLSearchParams(location.search).get('d');
  const shown = DEMOS.includes(wanted) ? [wanted] : DEMOS;
  for (const name of DEMOS) {
    const stage = $(`.stage[data-demo="${name}"]`);
    if (shown.includes(name)) stage.hidden = false;
    else stage.remove();
  }

  // The blog page sizes the iframe from this message (see BlogsPage.vue), so the frame never scrolls on its own.
  if (window.parent !== window) {
    let last = 0;
    const report = () => {
      const height = Math.ceil(document.documentElement.getBoundingClientRect().height);
      if (height === last) return;
      last = height;
      window.parent.postMessage({ type: 'memoh-blog-embed', height }, location.origin);
    };
    new ResizeObserver(report).observe(document.documentElement);
    addEventListener('load', report);
    report();
  }

  // ---------- live Bots: gaze, blink and poke come from the engine's createGazeMotion ----------
  const ptr = { hovered: false, x: 0, y: 0 };
  const bots = new Set();
  const wakeAll = () => bots.forEach((b) => b.wake());
  const track = (e) => { ptr.hovered = true; ptr.x = e.clientX; ptr.y = e.clientY; wakeAll(); };
  const release = () => { if (ptr.hovered) { ptr.hovered = false; wakeAll(); } };
  addEventListener('pointermove', track, { passive: true });
  addEventListener('pointerdown', track, { passive: true });
  addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') release(); }, { passive: true });
  addEventListener('pointercancel', release, { passive: true });
  document.documentElement.addEventListener('pointerleave', release);
  addEventListener('blur', release);

  const hash = (s) => {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h | 0;
  };

  class LiveBot {
    constructor(host, cfg, size, seed) {
      this.av = new MA.Avatar(cfg, size);
      host.appendChild(this.av.el);
      this.motion = AE.createGazeMotion(hash(seed), size <= 44);
      this.to = null;
      this.mt = 0;
      this.sub = AE.subscribeVisibleAvatarTick(this.av.el, (now, dt) => this.tick(now, dt));
      bots.add(this);
      host.addEventListener('click', () => this.poke());
      this.blinkLater(1200 + Math.random() * 4200);
    }
    wake() { this.sub.wake(); }
    poke(kind) {
      if (reduce) return;
      this.motion.poke(kind);
      this.wake();
    }
    set(cfg) {
      if (this.to) { this.av.cfg = this.to; this.to = null; }
      if (reduce) { this.av.cfg = cfg; this.av.draw(); return; }
      this.to = cfg;
      this.mt = 0;
      this.wake();
    }
    blinkLater(ms) {
      setTimeout(() => {
        if (!reduce && !document.hidden) { this.motion.triggerBlink(performance.now()); this.wake(); }
        this.blinkLater(this.motion.nextBlinkDelayMs());
      }, ms);
    }
    tick(now, dt) {
      const f = this.motion.step(now, dt, this.av.el.getBoundingClientRect(), ptr, true, reduce);
      const o = { pose: f, blink: f.blinkScaleY };
      let busy = !f.settled;
      if (this.to) {
        this.mt += dt;
        const m = this.mt / 0.44; // shape morph; colour cross-fades in 0.2 s, as in the app
        if (m >= 1) { this.av.cfg = this.to; this.to = null; }
        else { o.to = this.to; o.m = smooth(m); o.cm = clamp01(this.mt / 0.2); busy = true; }
      }
      this.av.draw(o);
      return busy;
    }
  }

  // radiogroup with roving focus and arrow keys
  function radios(group, onPick) {
    const items = () => $$('[role="radio"]', group);
    const mark = (btn) => items().forEach((b) => {
      b.setAttribute('aria-checked', String(b === btn));
      b.tabIndex = b === btn ? 0 : -1;
    });
    const pick = (btn, focus) => {
      mark(btn);
      if (focus) btn.focus();
      onPick(btn);
    };
    group.addEventListener('click', (e) => {
      const b = e.target.closest('[role="radio"]');
      if (b && group.contains(b)) pick(b);
    });
    group.addEventListener('keydown', (e) => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!d) return;
      const list = items(), i = list.indexOf(document.activeElement);
      if (i < 0) return;
      e.preventDefault();
      pick(list[(i + d + list.length) % list.length], true);
    });
    const cur = items().find((b) => b.getAttribute('aria-checked') === 'true');
    if (cur) mark(cur);
    return { mark: (test) => { const b = items().find(test); if (b) mark(b); } };
  }

  // ---------- answers: the print-run estimate ----------
  function initAnswers() {
    const SETUP = 45, PO_CAP = 250;
    const est = { rate: 0.18, stock: '120g Standard', copies: 500 };
    const qty = $('#qty'), approval = $('#approval');
    const mo = new LiveBot($('#mo-chat'), AE.DEFAULT_NEW_BOT_AVATAR, 40, 'mo');
    function render() {
      const press = Math.round(est.copies * est.rate);
      const total = SETUP + press;
      const setupPct = Math.round((SETUP / total) * 100);
      $('#qty-out').textContent = fmt(est.copies) + ' pcs';
      $('#m-total').textContent = '$' + fmt(total);
      $('#m-unit').textContent = '$' + (total / est.copies).toFixed(2);
      $('#m-batch').textContent = fmt(est.copies) + ' pcs batch';
      $('#v-press').textContent = '$' + fmt(press);
      $('#p-setup').textContent = setupPct + '%';
      $('#p-press').textContent = 100 - setupPct + '%';
      $('#bar-setup').style.width = ((SETUP / total) * 100).toFixed(2) + '%';
      const f = (est.copies - +qty.min) / (+qty.max - +qty.min);
      qty.style.setProperty('--p', `calc(11px + ${f.toFixed(4)} * (100% - 22px))`);
      const state = total <= PO_CAP ? 'ok' : 'warn';
      if (approval.dataset.state !== state) {
        approval.dataset.state = state;
        $('#approval-text').textContent = state === 'ok' ? 'Auto-approved' : 'Manager sign-off';
        mo.poke(state === 'ok' ? 'nod' : 'tilt');
      }
    }
    qty.addEventListener('input', () => { est.copies = +qty.value; render(); });
    radios($('#stock'), (btn) => {
      est.rate = +btn.dataset.rate;
      est.stock = btn.textContent.trim();
      render();
    });
    $('#reset').addEventListener('click', () => {
      est.copies = 500;
      qty.value = '500';
      render();
    });
    $('#ship').addEventListener('click', () => {
      // what a prompt button does in Memoh: fill a template with the card's current values and send it
      const box = $('#followups');
      box.textContent = '';
      box.appendChild(el('p', 'bubble mine', `Estimate carton count and shipping weight for ${fmt(est.copies)} copies on ${est.stock}.`));
      mo.poke('nod');
    });
    render();
  }

  // ---------- faces: the avatar builder ----------
  function initFaces() {
    const builder = $('.builder');
    const LABEL = {
      memoh: 'Memoh head', hex: 'Hexagon', 'ant-memoh': 'Memoh antennae', 'ant-ball': 'Ball antennae', 'ant-one': 'Single antenna',
      ahoge: 'Cowlick', phones: 'Headphones', 'cat-ears': 'Cat ears', none: 'None',
    };
    const label = (id) => LABEL[id] || id[0].toUpperCase() + id.slice(1);
    const EYE_INK = '#3d3d3d';
    const OPTIONS = {
      shape: AE.AVATAR_SHAPES,
      color: AE.AVATAR_PALETTES.map((p) => p.id),
      eyes: AE.AVATAR_EYES,
      hw: AE.AVATAR_HEADWEARS,
    };
    let face = { ...AE.DEFAULT_NEW_BOT_AVATAR };
    const chipArt = {
      shape: (id) => `<svg viewBox="0 0 100 100" width="24" height="24" aria-hidden="true"><path d="${AE.getShapeGeom(id).bodyPath}"/></svg>`,
      color: (id) => `<i style="background:${AE.PALETTE_MAP[id].light.main}"></i>`,
      eyes: (id) => `<svg viewBox="-17 -7.5 34 15" width="34" height="15" aria-hidden="true"><g transform="translate(-8.6,0)">${MA.eyeSvg(id, -1, EYE_INK, '#fff')}</g><g transform="translate(8.6,0)">${MA.eyeSvg(id, 1, EYE_INK, '#fff')}</g></svg>`,
      // a head-and-shoulders crop, facing forward, so the headwear is the thing you see
      hw: (id) => MA.avatarSvg({ ...face, hw: id }, 31, { pose: { yaw: 10, pitch: -4, roll: 0 } }).replace('viewBox="0 0 100 100"', 'viewBox="9 -13 82 82"'),
    };
    const groups = {};
    const big = new LiveBot($('#b-hero'), face, 200, 'builder'); // demo.css sets the displayed size
    function paint() {
      const pal = AE.PALETTE_MAP[face.color];
      builder.style.setProperty('--bot', pal.light.main);
      $('#b-bubble').style.backgroundColor = pal.ui.mineLight;
      $('#b-send').style.backgroundColor = pal.ui.send;
      for (const k of Object.keys(OPTIONS)) groups[k].mark((b) => b.dataset.v === face[k]);
      $$('.chips[data-k="hw"] .chip').forEach((b) => { b.innerHTML = chipArt.hw(b.dataset.v); });
    }
    for (const k of Object.keys(OPTIONS)) {
      const host = $(`.chips[data-k="${k}"]`);
      for (const id of OPTIONS[k]) {
        const b = el('button', 'chip chip-' + k);
        b.type = 'button';
        b.setAttribute('role', 'radio');
        b.setAttribute('aria-checked', String(face[k] === id));
        b.setAttribute('aria-label', label(id));
        b.title = label(id);
        b.dataset.v = id;
        b.innerHTML = chipArt[k](id);
        host.appendChild(b);
      }
      groups[k] = radios(host, (btn) => {
        face = { ...face, [k]: btn.dataset.v };
        big.set(face);
        paint();
      });
    }
    $('#shuffle').addEventListener('click', () => {
      let next = AE.randomAvatarConfig();
      for (let i = 0; i < 6 && next.shape === face.shape && next.color === face.color; i++) next = AE.randomAvatarConfig();
      face = next;
      big.set(face);
      big.poke('bounce');
      paint();
    });
    paint();
  }

  // ---------- teams: invitations and the inbox ----------
  function initTeams() {
    const pending = $('#pending'), inbox = $('#inbox'), invMsg = $('#inv-msg'), invEmail = $('#inv-email');
    const MEMBERS = $$('#members .who em').map((n) => n.textContent.trim().toLowerCase());
    const MAX_PENDING = 4;
    let onlyUnread = false;
    const say = (text, ok) => {
      invMsg.textContent = text;
      invMsg.classList.toggle('ok', !!ok);
    };
    const pendingEmails = () => $$('li', pending).map((li) => li.dataset.email);
    const syncPending = () => { $('#pending-empty').hidden = pending.children.length > 0; };
    const syncInbox = () => {
      const unread = $$('li[data-unread="true"]', inbox).length;
      inbox.classList.toggle('only-unread', onlyUnread);
      $('#inbox-empty').hidden = !(onlyUnread && unread === 0);
      $('#markall').setAttribute('aria-disabled', String(unread === 0));
    };
    const notify = (title, meta) => {
      const li = el('li');
      li.dataset.unread = 'true';
      const btn = el('button', 'note');
      btn.type = 'button';
      const dot = el('i', 'udot');
      dot.setAttribute('aria-hidden', 'true');
      const body = el('span');
      body.append(el('b', '', title), el('em', '', meta));
      btn.append(dot, body);
      li.appendChild(btn);
      inbox.prepend(li);
      while (inbox.children.length > 5) inbox.lastElementChild.remove();
      syncInbox();
    };
    $('#invite').addEventListener('submit', (e) => {
      e.preventDefault();
      const email = invEmail.value.trim().toLowerCase();
      // the three messages below are the product's own strings
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { say('Enter a valid email address.'); invEmail.focus(); return; }
      if (MEMBERS.includes(email)) { say('This user is already a member of the team.'); invEmail.focus(); return; }
      if (pendingEmails().includes(email)) { say('A pending invitation already exists for this email address.'); invEmail.focus(); return; }
      if (pending.children.length >= MAX_PENDING) { say(`This example holds ${MAX_PENDING} invitations. Revoke one to add another.`); return; }
      const role = $('#inv-role').value;
      const li = el('li');
      li.dataset.email = email;
      const resend = el('button', 'linkbtn', 'Resend'), revoke = el('button', 'linkbtn', 'Revoke');
      resend.type = revoke.type = 'button';
      resend.dataset.a = 'resend';
      revoke.dataset.a = 'revoke';
      resend.setAttribute('aria-label', 'Resend invitation to ' + email);
      revoke.setAttribute('aria-label', 'Revoke invitation for ' + email);
      li.append(el('span', 'p-mail', email), el('span', 'p-role', role), el('i', 'badge pending-b', 'Pending'), resend, revoke);
      pending.appendChild(li);
      syncPending();
      invEmail.value = '';
      say(`Invited ${email} as ${role}.`, true);
      notify('Invitation sent to ' + email, 'Team, just now');
    });
    invEmail.addEventListener('input', () => { if (!invMsg.classList.contains('ok')) say('', true); });
    pending.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-a]');
      if (!b) return;
      const li = b.closest('li'), email = li.dataset.email;
      if (b.dataset.a === 'revoke') {
        li.remove();
        syncPending();
        say(`Revoked the invitation for ${email}.`, true);
        invEmail.focus();
      } else {
        say(`Sent the invitation to ${email} again.`, true);
      }
    });
    inbox.addEventListener('click', (e) => {
      const li = e.target.closest('li');
      if (!li || li.dataset.unread !== 'true') return;
      li.dataset.unread = 'false';
      syncInbox();
    });
    $('#markall').addEventListener('click', () => {
      $$('li', inbox).forEach((li) => { li.dataset.unread = 'false'; });
      syncInbox();
    });
    radios($('#inbox-filter'), (btn) => { onlyUnread = btn.dataset.f === 'unread'; syncInbox(); });
    syncPending();
    syncInbox();
  }

  const init = { answers: initAnswers, faces: initFaces, teams: initTeams };
  for (const name of shown) init[name]();
})();
