/* ChaseFlow — admin console (manages accounts stored on this device) */
(function () {
  const { $, $$, esc, icon, toast, modal, fmtDate, ago, today, daysBetween, avatar, store, auth, LS, money } = CF;
  const me = auth.guard('admin'); if (!me) return;
  const S = { route: 'overview', q: '' };
  const NAV = [['overview', 'Overview', 'dashboard'], ['users', 'Accounts', 'users'], ['activity', 'Activity log', 'list']];
  const TITLES = { overview: ['Overview', 'Usage across accounts on this device'], users: ['Accounts', 'Create, suspend and manage users'], activity: ['Activity log', 'Recent sign-ins and admin actions'] };

  function stats(u) {
    const d = store.load(u.id), cur = d.settings.currency; let out = 0, over = 0, overN = 0, billed = 0, paid = 0;
    d.invoices.forEach(i => {
      const p = (i.payments || []).reduce((a, x) => a + x.amount, 0), o = Math.max(0, i.amount - p), late = daysBetween(i.due, today());
      billed += i.amount; paid += p; out += o; if (o > 0 && late > 0) { over += o; overN++; }
    });
    return { n: d.invoices.length, out, over, overN, billed, paid, cur, reminders: d.invoices.reduce((a, i) => a + (i.reminders || []).length, 0) };
  }
  const users = () => auth.users();
  const admins = () => users().filter(u => u.role === 'admin').length;

  const root = $('#root');
  function shell() {
    root.innerHTML = `<div class="app"><aside class="side" id="side">
      <a class="brand" href="index.html"><img class="logo-full" src="assets/logo-full.png" alt="ChaseFlow"></a>
      <nav class="nav" id="nav"></nav>
      <div class="side-foot"><div class="privacy"><b>${icon('shield')} Admin console</b>Manages accounts stored in this browser. Each device keeps its own data.</div>
      <div class="me">${avatar(me.name)}<div class="t"><b>${esc(me.name)}</b><span>Administrator</span></div><button id="logout" title="Sign out" aria-label="Sign out">${icon('logout')}</button></div></div></aside>
      <div class="scrim" id="scrim"></div>
      <div class="main"><header class="top"><button class="btn icon ghost hamb" id="hamb" aria-label="Menu">${icon('menu')}</button><div><h1 id="ttl"></h1><div class="sub hide-sm" id="sub"></div></div><div class="sp"></div>
        <button class="btn primary" id="add">${icon('plus')}<span class="hide-sm">Add account</span></button></header>
      <div class="content"><div class="view" id="view"></div></div></div></div>`;
    $('#logout').onclick = () => auth.logout(); $('#add').onclick = () => addForm();
    const side = $('#side'), scrim = $('#scrim'), tog = o => { side.classList.toggle('open', o); scrim.classList.toggle('show', o); };
    $('#hamb').onclick = () => tog(true); scrim.onclick = () => tog(false); $('#nav').onclick = () => tog(false);
  }
  function go() { const r = location.hash.replace('#/', '') || 'overview'; S.route = NAV.some(n => n[0] === r) ? r : 'overview'; render(true); }
  function render(anim) {
    $('#nav').innerHTML = `<div class="cap">Administration</div>` + NAV.map(([k, l, ic]) => `<a href="#/${k}" class="${S.route === k ? 'on' : ''}">${icon(ic)}${l}</a>`).join('');
    const [t, s] = TITLES[S.route]; $('#ttl').textContent = t; $('#sub').textContent = s; document.title = t + ' · Admin · ChaseFlow';
    const v = $('#view'); v.innerHTML = ({ overview: vOverview, users: vUsers, activity: vActivity })[S.route]();
    if (anim) { v.style.animation = 'none'; void v.offsetWidth; v.style.animation = ''; window.scrollTo({ top: 0 }); }
    bind();
  }

  const byCur = (rows, key) => { const m = {}; rows.forEach(r => m[r.cur] = (m[r.cur] || 0) + r[key]); return m; };
  const curList = m => { const e = Object.entries(m).filter(x => x[1] > 0); return e.length ? e.map(([c, v]) => money(v, c)).join(' · ') : money(0); };

  function vOverview() {
    const us = users().filter(u => u.role === 'user'), st = us.map(u => ({ u, s: stats(u) }));
    const active7 = us.filter(u => u.lastLogin && Date.now() - new Date(u.lastLogin) < 7 * 864e5).length;
    const inv = st.reduce((a, x) => a + x.s.n, 0), rem = st.reduce((a, x) => a + x.s.reminders, 0);
    const rows = st.map(x => ({ cur: x.s.cur, out: x.s.out, over: x.s.over }));
    const top = [...st].sort((a, b) => b.s.over - a.s.over).filter(x => x.s.over > 0).slice(0, 5);
    const recent = [...us].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 5);
    return `<div class="grid4">
      <div class="card kpi hero"><div class="ic glass">${icon('users')}</div><div class="l">Business accounts</div><div class="v num">${us.length}</div><div class="d">${active7} active in last 7 days</div></div>
      <div class="card kpi"><div class="ic indigo">${icon('invoice')}</div><div class="l">Invoices tracked</div><div class="v num">${inv}</div><div class="d">${rem} reminders logged</div></div>
      <div class="card kpi"><div class="ic amber">${icon('wallet')}</div><div class="l">Total receivable</div><div class="v num" style="font-size:20px;line-height:1.5">${curList(byCur(rows, 'out'))}</div><div class="d">Across all accounts</div></div>
      <div class="card kpi"><div class="ic red">${icon('alert')}</div><div class="l">Overdue amount</div><div class="v num" style="font-size:20px;line-height:1.5">${curList(byCur(rows, 'over'))}</div><div class="d">Currently past due</div></div></div>
    <div class="grid2 even">
      <div class="card"><div class="card-h"><div><h3>Highest overdue exposure</h3><p>Accounts with most unpaid, late balance</p></div></div><div class="card-b" style="padding-top:8px">${top.length ? `<div class="list">${top.map(x => `<div class="li">${avatar(x.u.name)}<div class="t"><b>${esc(x.u.business || x.u.name)}</b><span>${x.s.overN} overdue invoice${x.s.overN > 1 ? 's' : ''}</span></div><div class="amt num">${money(x.s.over, x.s.cur)}</div></div>`).join('')}</div>` : '<p class="muted" style="padding:26px 0">No overdue balances across accounts.</p>'}</div></div>
      <div class="card"><div class="card-h"><div><h3>Newest accounts</h3><p>Recently created</p></div><a class="btn sm soft" href="#/users">Manage</a></div><div class="card-b" style="padding-top:8px">${recent.length ? `<div class="list">${recent.map(u => `<div class="li">${avatar(u.name)}<div class="t"><b>${esc(u.name)}</b><span>${esc(u.email)}</span></div><span class="muted" style="font-size:12.5px">${ago(u.createdAt)}</span></div>`).join('')}</div>` : '<p class="muted" style="padding:26px 0">No business accounts yet. Add one or share the sign-up page.</p>'}</div></div>
    </div>`;
  }

  function vUsers() {
    const q = S.q.trim().toLowerCase();
    const list = users().filter(u => !q || (u.name + u.email + u.business).toLowerCase().includes(q));
    return `<div class="toolbar"><div class="search">${icon('search')}<input class="input" id="q" placeholder="Search name, email or business" value="${esc(S.q)}"></div><div style="flex:1"></div><span class="muted">${list.length} account${list.length === 1 ? '' : 's'}</span></div>
    <div class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Account</th><th>Role</th><th>Invoices</th><th class="r">Overdue</th><th>Last sign-in</th><th>Status</th><th></th></tr></thead><tbody>
    ${list.length ? list.map(u => { const s = u.role === 'user' ? stats(u) : null, self = u.id === me.id; return `<tr>
      <td><div style="display:flex;gap:11px;align-items:center">${avatar(u.name)}<div class="cell-main"><b>${esc(u.name)}${self ? ' <span class="pill mute" style="margin-left:6px">You</span>' : ''}</b><span>${esc(u.email)}${u.business ? ' · ' + esc(u.business) : ''}</span></div></div></td>
      <td>${u.role === 'admin' ? '<span class="pill info">Admin</span>' : '<span class="pill mute">User</span>'}</td>
      <td class="num">${s ? s.n : '—'}</td><td class="r num">${s ? (s.over ? `<b style="color:var(--bad)">${money(s.over, s.cur)}</b>` : money(0, s.cur)) : '—'}</td>
      <td>${u.lastLogin ? ago(u.lastLogin) : '<span class="muted">Never</span>'}</td>
      <td>${u.status === 'suspended' ? '<span class="pill bad">Suspended</span>' : '<span class="pill ok">Active</span>'}</td>
      <td><div class="acts">${s ? `<button class="btn icon ghost" title="Details" aria-label="Details" data-view="${u.id}">${icon('eye')}</button>` : ''}<button class="btn icon ghost" title="Reset password" aria-label="Reset password" data-pw="${u.id}">${icon('key')}</button>
      ${self ? '' : `<button class="btn icon ghost" title="${u.status === 'suspended' ? 'Reactivate' : 'Suspend'}" aria-label="Toggle suspend" data-sus="${u.id}">${icon(u.status === 'suspended' ? 'play' : 'pause')}</button>`}</div></td></tr>`; }).join('')
      : `<tr><td colspan="7"><div class="empty" style="padding:36px"><h3>No accounts found</h3></div></td></tr>`}
    </tbody></table></div></div>`;
  }

  function vActivity() {
    const a = LS.get('cf_audit', []);
    return `<div class="card">${a.length ? `<div class="tbl-wrap"><table class="tbl" style="min-width:560px"><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Detail</th></tr></thead><tbody>${a.slice(0, 120).map(e => `<tr><td class="muted" style="white-space:nowrap">${new Date(e.t).toLocaleString()}</td><td><b>${esc(e.who)}</b></td><td>${esc(e.action)}</td><td class="muted">${esc(e.detail)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty"><h3>No activity yet</h3><p>Sign-ins and admin actions will appear here.</p></div>'}</div>`;
  }

  function bind() {
    const v = $('#view');
    const q = $('#q'); if (q) q.oninput = () => { S.q = q.value; const p = q.selectionStart; render(); const n = $('#q'); n.focus(); n.setSelectionRange(p, p); };
    v.onclick = e => {
      const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
      if (d.view) return detail(d.view); if (d.pw) return resetPw(d.pw); if (d.sus) return suspend(d.sus);
    };
  }

  function detail(id) {
    const u = users().find(x => x.id === id), s = stats(u), d = store.load(id);
    modal({
      title: u.name, sub: esc(u.email), body: `<div class="sumbox" style="margin-bottom:6px">
      <div class="kv"><span>Business</span><b>${esc(u.business || '—')}</b></div><div class="kv"><span>Joined</span><b>${fmtDate(u.createdAt.slice(0, 10))}</b></div><div class="kv"><span>Last sign-in</span><b>${u.lastLogin ? ago(u.lastLogin) : 'Never'}</b></div>
      <div class="kv"><span>Invoices</span><b>${s.n}</b></div><div class="kv"><span>Total billed</span><b class="num">${money(s.billed, s.cur)}</b></div><div class="kv"><span>Collected</span><b class="num">${money(s.paid, s.cur)}</b></div>
      <div class="kv"><span>Outstanding</span><b class="num">${money(s.out, s.cur)}</b></div><div class="kv"><span>Overdue</span><b class="num" style="color:var(--bad)">${money(s.over, s.cur)}</b></div><div class="kv"><span>Reminders sent</span><b>${s.reminders}</b></div></div>
      <p class="hint">Admins see summary figures only — not client names or invoice details.</p>`
    });
  }
  async function resetPw(id) {
    const u = users().find(x => x.id === id);
    const m = modal({
      title: 'Reset password', sub: esc(u.email), body: `<div class="field"><label>New password</label><input class="input" id="np" type="text" autocomplete="off" placeholder="At least 8 characters"></div><p class="hint">Share it with the user securely; they can use it to sign in immediately.</p>`,
      foot: `<button class="btn" data-a="c">Cancel</button><button class="btn primary" data-a="s">Set password</button>`
    });
    m.el.addEventListener('click', async e => {
      const a = e.target.closest('[data-a]'); if (!a) return; if (a.dataset.a === 'c') return m.close();
      const p = $('#np', m.el).value; if (p.length < 8) return toast('Use at least 8 characters', 'bad');
      await auth.setPassword(id, p); CF.audit(me.email, 'Password reset', u.email); m.close(); toast('Password updated');
    });
  }
  function suspend(id) {
    const all = users(), u = all.find(x => x.id === id); u.status = u.status === 'suspended' ? 'active' : 'suspended'; auth.save(all);
    CF.audit(me.email, u.status === 'suspended' ? 'Suspended account' : 'Reactivated account', u.email); render(); toast(u.status === 'suspended' ? 'Account suspended' : 'Account reactivated');
  }
  function addForm() {
    const m = modal({
      title: 'Add account', sub: 'Create a login you can hand to a team member or client.',
      body: `<div class="seg" id="rl" style="margin-bottom:16px"><button data-r="user" class="on">Business user</button><button data-r="admin">Admin</button></div>
      <div class="row2"><div class="field"><label>Full name</label><input class="input" id="an"></div><div class="field"><label>Business</label><input class="input" id="ab"></div></div>
      <div class="field"><label>Email</label><input class="input" id="ae" type="email"></div><div class="field"><label>Temporary password</label><input class="input" id="ap" type="text" autocomplete="off" placeholder="At least 8 characters"></div>`,
      foot: `<button class="btn" data-a="c">Cancel</button><button class="btn primary" data-a="s">Create account</button>`
    });
    let role = 'user';
    m.el.addEventListener('click', async e => {
      const r = e.target.closest('[data-r]'); if (r) { role = r.dataset.r; $$('#rl button', m.el).forEach(b => b.classList.toggle('on', b === r)); return; }
      const a = e.target.closest('[data-a]'); if (!a) return; if (a.dataset.a === 'c') return m.close();
      const name = $('#an', m.el).value.trim(), email = $('#ae', m.el).value.trim(), pw = $('#ap', m.el).value;
      if (!name || !/^\S+@\S+\.\S+$/.test(email)) return toast('Enter a name and valid email', 'bad'); if (pw.length < 8) return toast('Use at least 8 characters', 'bad');
      try { await auth.create({ name, email, password: pw, business: $('#ab', m.el).value, role }); CF.audit(me.email, 'Created ' + role + ' account', email); m.close(); S.route = 'users'; location.hash = '#/users'; render(); toast('Account created'); }
      catch (err) { toast(err.message, 'bad'); }
    });
  }
  shell(); window.addEventListener('hashchange', go); go();
})();
