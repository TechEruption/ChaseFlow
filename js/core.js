/* ChaseFlow core: storage, auth, UI helpers. Classic script (works on Netlify and file://). */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { localStorage.setItem(k, JSON.stringify(v)); },
    del(k) { localStorage.removeItem(k); }
  };
  const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- dates ---------- */
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => iso(new Date());
  const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const daysBetween = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
  const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return iso(d); };
  const fmtDate = s => s ? toDate(s.slice(0, 10)).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
  const ago = ts => {
    if (!ts) return 'Never';
    const m = Math.floor((Date.now() - new Date(ts)) / 60000);
    if (m < 1) return 'Just now'; if (m < 60) return m + ' min ago';
    const h = Math.floor(m / 60); if (h < 24) return h + ' h ago';
    const d = Math.floor(h / 24); if (d < 30) return d + ' d ago';
    return fmtDate(iso(new Date(ts)));
  };

  /* ---------- money ---------- */
  const guessCurrency = () => /-IN\b/i.test(navigator.language || '') ? 'INR' : 'USD';
  const money = (n, cur) => {
    cur = cur || guessCurrency();
    const loc = cur === 'INR' ? 'en-IN' : undefined;
    const whole = Math.abs(n % 1) < 0.005;
    try { return new Intl.NumberFormat(loc, { style: 'currency', currency: cur, minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 }).format(n || 0); }
    catch (e) { return cur + ' ' + (n || 0).toFixed(2); }
  };
  const hue = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
  const avatar = (name, size) => {
    const h = hue(name), ini = String(name || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
    return `<div class="avatar" style="background:linear-gradient(135deg,hsl(${h} 70% 55%),hsl(${(h + 40) % 360} 70% 45%));${size ? `width:${size}px;height:${size}px` : ''}">${esc(ini)}</div>`;
  };

  /* ---------- icons ---------- */
  const P = {
    dashboard: '<rect x="3" y="3" width="7" height="9" rx="2"/><rect x="14" y="3" width="7" height="5" rx="2"/><rect x="14" y="12" width="7" height="9" rx="2"/><rect x="3" y="16" width="7" height="5" rx="2"/>',
    invoice: '<path d="M7 3h8l4 4v14H7z"/><path d="M15 3v4h4M10 12h6M10 16h6"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 3-6 6.5-6s6.5 2.4 6.5 6"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17 14.2c2.6.2 4.5 2 4.5 4.8"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3.5 7l8.5 6 8.5-6"/>',
    whatsapp: '<path d="M4 20l1.3-4.2A8 8 0 1 1 8.4 18.8z"/><path d="M9.2 9.2c.3 2.2 2 3.9 4.4 4.7l1.2-1.3-1.8-1-.8.7a3.6 3.6 0 0 1-1.7-1.7l.7-.8-1-1.8z"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',
    download: '<path d="M12 4v12M7 11l5 5 5-5M4 20h16"/>', bell: '<path d="M6 17v-6a6 6 0 0 1 12 0v6l1.5 2h-15zM10 21h4"/>',
    logout: '<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 8l-4 4 4 4M6 12h10"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5L16 9.5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.01"/>',
    wallet: '<path d="M4 7a2 2 0 0 1 2-2h12v4"/><rect x="3" y="7" width="18" height="13" rx="2.5"/><circle cx="16.5" cy="13.5" r="1.2"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>', menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    trend: '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>', pause: '<path d="M8 5v14M16 5v14"/>', play: '<path d="M7 4l13 8-13 8z"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>'
  };
  const icon = (n, cls) => `<svg class="i ${cls || ''}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ''}</svg>`;

  /* ---------- toast / modal ---------- */
  function toast(msg, type) {
    let w = $('#toasts'); if (!w) { w = document.createElement('div'); w.id = 'toasts'; document.body.appendChild(w); }
    const t = document.createElement('div'); t.className = 'toast ' + (type || 'ok'); t.setAttribute('role', 'status');
    t.innerHTML = `<span class="ti">${icon(type === 'bad' ? 'alert' : 'check')}</span><span>${esc(msg)}</span>`;
    w.appendChild(t); requestAnimationFrame(() => t.classList.add('in'));
    setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 300); }, 3400);
  }
  let openModal = null;
  function modal({ title, sub, body, foot, size, onOpen, locked }) {
    if (openModal) openModal.close(true);
    const ov = document.createElement('div'); ov.className = 'ov';
    ov.innerHTML = `<div class="modal ${size || ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="modal-h"><div><h2>${esc(title)}</h2>${sub ? `<p>${sub}</p>` : ''}</div>${locked ? '' : `<button class="btn icon ghost x" aria-label="Close">${icon('x')}</button>`}</div>
      <div class="modal-b">${body || ''}</div>${foot ? `<div class="modal-f">${foot}</div>` : ''}</div>`;
    document.body.appendChild(ov); requestAnimationFrame(() => ov.classList.add('in'));
    const prev = document.activeElement;
    const api = {
      el: ov,
      close(instant) { document.removeEventListener('keydown', onKey); openModal = null; ov.classList.remove('in'); setTimeout(() => ov.remove(), instant ? 0 : 200); if (prev && prev.focus) try { prev.focus(); } catch (e) { } }
    };
    const onKey = e => { if (e.key === 'Escape' && !locked) api.close(); };
    document.addEventListener('keydown', onKey);
    ov.addEventListener('mousedown', e => { if (e.target === ov && !locked) api.close(); });
    if (!locked) $('.x', ov).addEventListener('click', () => api.close());
    openModal = api; if (onOpen) onOpen(api);
    const f = $('input:not([type=hidden]),select,textarea', ov); if (f && !matchMedia('(max-width:620px)').matches) setTimeout(() => f.focus(), 60);
    return api;
  }
  function confirmBox({ title, text, ok, danger }) {
    return new Promise(res => {
      const m = modal({
        title, size: '', body: `<p class="muted" style="margin-bottom:6px">${text}</p>`,
        foot: `<button class="btn" data-a="n">Cancel</button><button class="btn ${danger ? 'danger' : 'primary'}" data-a="y">${esc(ok || 'Confirm')}</button>`
      });
      m.el.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) { res(b.dataset.a === 'y'); m.close(); } });
      m.el.querySelector('.x').addEventListener('click', () => res(false));
    });
  }

  /* ---------- store ---------- */
  const store = {
    blank() { return { invoices: [], settings: { business: '', sender: '', currency: guessCurrency(), cc: guessCurrency() === 'INR' ? '91' : '', payment: '', cadence: 5 }, created: Date.now() }; },
    load(id) { const d = LS.get('cf_data_' + id, null) || store.blank(); d.settings = Object.assign(store.blank().settings, d.settings || {}); d.invoices = d.invoices || []; return d; },
    save(id, d) { try { LS.set('cf_data_' + id, d); } catch (e) { toast('Browser storage is full — free up space and try again.', 'bad'); } }
  };

  /* ---------- auth (client-side; see README for limits) ---------- */
  async function hash(pw, salt) {
    if (window.crypto && crypto.subtle) {
      const enc = new TextEncoder();
      const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
      const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 150000, hash: 'SHA-256' }, key, 256);
      return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('');
    }
    return 'x' + btoa(unescape(encodeURIComponent(salt + pw)));
  }
  const audit = (who, action, detail) => {
    const a = LS.get('cf_audit', []); a.unshift({ t: Date.now(), who, action, detail: detail || '' });
    LS.set('cf_audit', a.slice(0, 300));
  };
  const auth = {
    users: () => LS.get('cf_users', []),
    save: u => LS.set('cf_users', u),
    hasAdmin: () => auth.users().some(u => u.role === 'admin'),
    async ensureDefaultAdmin() {
      const email = 'soumabha015@gmail.com';
      const password = 'monu@2006';
      const all = auth.users();
      let u = all.find(x => String(x.email).toLowerCase() === email);
      if (!u) {
        u = {
          id: uid(),
          name: 'Administrator',
          email,
          business: '',
          role: 'admin',
          salt: '',
          hash: '',
          status: 'active',
          createdAt: new Date().toISOString(),
          lastLogin: null
        };
        all.push(u);
      }
      u.email = email;
      u.name = u.name || 'Administrator';
      u.role = 'admin';
      u.status = 'active';
      u.salt = uid() + uid();
      u.hash = await hash(password, u.salt);
      auth.save(all);
      return u;
    },
    async create({ name, email, password, business, role }) {
      email = String(email).trim().toLowerCase();
      if (auth.users().some(u => u.email === email)) throw new Error('An account with this email already exists.');
      const salt = uid() + uid();
      const u = { id: uid(), name: name.trim(), email, business: (business || '').trim(), role: role || 'user', salt, hash: await hash(password, salt), status: 'active', createdAt: new Date().toISOString(), lastLogin: null };
      const all = auth.users(); all.push(u); auth.save(all);
      return u;
    },
    async register(o) { const u = await auth.create(o); audit(u.email, o.role === 'admin' ? 'Admin account created' : 'Account created'); return u; },
    async login({ email, password, role }) {
      email = String(email).trim().toLowerCase();
      const lock = LS.get('cf_lock', {}); const L = lock[email] || { n: 0, until: 0 };
      if (L.until > Date.now()) throw new Error('Too many attempts. Try again in ' + Math.ceil((L.until - Date.now()) / 1000) + 's.');
      const all = auth.users(); const u = all.find(x => x.email === email);
      const ok = u && u.hash === await hash(password, u.salt);
      if (!ok) { L.n++; if (L.n >= 5) { L.until = Date.now() + 60000; L.n = 0; } lock[email] = L; LS.set('cf_lock', lock); throw new Error('Incorrect email or password.'); }
      if (u.role !== role) throw new Error(role === 'admin' ? 'This account is not an administrator.' : 'This is an admin account — use the Admin tab to sign in.');
      if (u.status === 'suspended') throw new Error('This account is suspended. Contact your administrator.');
      delete lock[email]; LS.set('cf_lock', lock);
      u.lastLogin = new Date().toISOString(); auth.save(all);
      LS.set('cf_session', { id: u.id, at: Date.now() }); audit(u.email, 'Signed in');
      return u;
    },
    current() {
      const s = LS.get('cf_session', null); if (!s || Date.now() - s.at > 7 * 864e5) return null;
      const u = auth.users().find(x => x.id === s.id); return u && u.status !== 'suspended' ? u : null;
    },
    logout() { const u = auth.current(); if (u) audit(u.email, 'Signed out'); LS.del('cf_session'); location.href = 'login.html'; },
    guard(role) {
      const u = auth.current();
      if (!u) { location.replace('login.html' + (role === 'admin' ? '?as=admin' : '')); return null; }
      if (u.role !== role) { location.replace(u.role === 'admin' ? 'admin.html' : 'app.html'); return null; }
      return u;
    },
    async setPassword(id, pw) { const all = auth.users(); const u = all.find(x => x.id === id); u.salt = uid() + uid(); u.hash = await hash(pw, u.salt); auth.save(all); }
  };

  /* ---------- csv ---------- */
  function parseCSV(text) {
    const rows = []; let row = [], cur = '', q = false;
    text = text.replace(/^\uFEFF/, '');
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"') q = true;
      else if (c === ',') { row.push(cur); cur = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
      else cur += c;
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    return rows.filter(r => r.some(x => x.trim() !== ''));
  }
  const toCSV = rows => rows.map(r => r.map(v => { v = String(v ?? ''); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(',')).join('\r\n');
  function download(name, text, type) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type || 'text/csv' }));
    a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  window.CF = { $, $$, LS, uid, esc, iso, today, daysBetween, addDays, fmtDate, ago, money, avatar, icon, toast, modal, confirm: confirmBox, store, auth, audit, parseCSV, toCSV, download };
})();
