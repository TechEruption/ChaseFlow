/* ChaseFlow — user app */
(function () {
  const { $, $$, esc, icon, toast, modal, money: _money, fmtDate, today, daysBetween, addDays, uid, avatar, store, auth } = CF;
  const user = auth.guard('user'); if (!user) return;
  let D = store.load(user.id);
  const save = () => store.save(user.id, D);
  const cur = () => D.settings.currency;
  const money = n => _money(n, cur());

  /* ---------- domain ---------- */
  const BUCKETS = [
    { k: 'current', label: 'Not due', color: '#38bdf8', pill: 'info' },
    { k: 'b1', label: '1–7 days', color: '#f59e0b', pill: 'warn', stage: 'friendly' },
    { k: 'b2', label: '8–15 days', color: '#f97316', pill: 'warn', stage: 'firm' },
    { k: 'b3', label: '16–30 days', color: '#ef4444', pill: 'bad', stage: 'urgent' },
    { k: 'b4', label: '30+ days', color: '#be123c', pill: 'bad', stage: 'final' }
  ];
  const STAGES = [
    { k: 'upcoming', label: 'Heads-up' }, { k: 'friendly', label: 'Friendly' }, { k: 'firm', label: 'Firm' },
    { k: 'urgent', label: 'Urgent' }, { k: 'final', label: 'Final notice' }
  ];
  function calc(inv) {
    const paid = (inv.payments || []).reduce((a, p) => a + p.amount, 0);
    const out = Math.max(0, Math.round((inv.amount - paid) * 100) / 100);
    const late = daysBetween(inv.due, today());
    const bucket = out <= 0 ? 'paid' : late <= 0 ? 'current' : late <= 7 ? 'b1' : late <= 15 ? 'b2' : late <= 30 ? 'b3' : 'b4';
    const last = (inv.reminders || []).slice(-1)[0];
    const sinceLast = last ? daysBetween(last.date, today()) : null;
    const needs = out > 0 && late > 0 && (sinceLast === null || sinceLast >= D.settings.cadence);
    return { paid, out, late, bucket, last, sinceLast, needs };
  }
  const all = () => D.invoices.map(i => ({ i, c: calc(i) }));
  const stageFor = c => c.bucket === 'current' ? 'upcoming' : (BUCKETS.find(b => b.k === c.bucket) || {}).stage || 'friendly';
  const statusPill = c => {
    if (c.bucket === 'paid') return '<span class="pill ok">Paid</span>';
    if (c.bucket === 'current') return `<span class="pill info">${c.late === 0 ? 'Due today' : 'Due in ' + -c.late + ' d'}</span>`;
    const b = BUCKETS.find(x => x.k === c.bucket);
    return `<span class="pill ${b.pill}">${c.late} d overdue${c.paid > 0 ? ' · partial' : ''}</span>`;
  };

  /* ---------- templates ---------- */
  const TPL = {
    upcoming: { s: 'Upcoming: Invoice {invoice} due {due}', b: 'Hi {client},\n\nA quick heads-up that invoice {invoice} for {amount} is due on {due}.\n\n{payment}\n\nThank you,\n{sender}\n{business}' },
    friendly: { s: 'Friendly reminder: Invoice {invoice}', b: "Hi {client},\n\nHope you're doing well! This is a gentle reminder that invoice {invoice} for {amount} was due on {due} ({days} days ago). It may have slipped through — could you let me know when I can expect the payment?\n\n{payment}\n\nIf you've already paid, please ignore this and accept my thanks.\n\nBest,\n{sender}\n{business}" },
    firm: { s: 'Payment overdue: Invoice {invoice} ({days} days)', b: 'Hi {client},\n\nInvoice {invoice} for {amount} is now {days} days past its due date of {due}. Please arrange payment or confirm the date it will be made.\n\n{payment}\n\nHappy to help if there is any issue with the invoice.\n\nRegards,\n{sender}\n{business}' },
    urgent: { s: 'Urgent: Invoice {invoice} is {days} days overdue', b: 'Hi {client},\n\nDespite earlier reminders, invoice {invoice} for {amount} remains unpaid — {days} days after the {due} due date. Please settle it within the next 3 business days or reply with a firm payment date.\n\n{payment}\n\nRegards,\n{sender}\n{business}' },
    final: { s: 'Final notice: Invoice {invoice} — {days} days overdue', b: 'Hi {client},\n\nThis is a final notice for invoice {invoice} ({amount}), now {days} days overdue. If payment is not received within 5 days we may have to pause further work/supply and consider other recovery options.\n\n{payment}\n\nI would much prefer to resolve this directly — please contact me today.\n\n{sender}\n{business}' }
  };
  function fill(text, inv, c) {
    const s = D.settings;
    const map = {
      client: inv.client, invoice: '#' + inv.number, amount: money(c.out), due: fmtDate(inv.due), days: Math.max(0, c.late),
      business: s.business, sender: s.sender || user.name, payment: s.payment ? 'Payment details:\n' + s.payment : ''
    };
    return text.replace(/\{(\w+)\}/g, (m, k) => k in map ? map[k] : m).replace(/\n{3,}/g, '\n\n').trim();
  }

  /* ---------- shell ---------- */
  const NAV = [['dashboard', 'Dashboard', 'dashboard'], ['invoices', 'Invoices', 'invoice'], ['clients', 'Clients', 'users']];
  const S = { route: 'dashboard', q: '', status: 'all', bucket: 'all', sort: 'late' };
  const TITLES = {
    dashboard: () => ['Dashboard', `Hi ${esc(user.name.split(' ')[0])}, here's where your money is.`],
    invoices: () => ['Invoices', `${D.invoices.length} total`],
    clients: () => ['Clients', 'Who owes you what']
  };
  const root = $('#root');
  function shell() {
    root.innerHTML = `<div class="app">
      <aside class="side" id="side">
        <a class="brand" href="index.html"><img class="logo-full" src="assets/logo-full.png" alt="ChaseFlow"></a>
        <nav class="nav" id="nav"></nav>
        <div class="side-foot">
          <div class="privacy"><b>${icon('lock')} Permanent records</b>Saved invoices and payments can't be edited or deleted.</div>
          <div class="me">${avatar(user.name)}<div class="t"><b>${esc(user.name)}</b><span>${esc(D.settings.business || user.email)}</span></div><button id="logout" title="Sign out" aria-label="Sign out">${icon('logout')}</button></div>
        </div>
      </aside>
      <div class="scrim" id="scrim"></div>
      <div class="main">
        <header class="top">
          <button class="btn icon ghost hamb" id="hamb" aria-label="Menu">${icon('menu')}</button>
          <div><h1 id="ttl"></h1><div class="sub hide-sm" id="sub"></div></div><div class="sp"></div>
          <button class="btn primary" id="newinv">${icon('plus')}<span class="hide-sm">New invoice</span></button>
        </header>
        <div class="content"><div class="view" id="view"></div></div>
      </div></div>`;
    $('#logout').onclick = () => auth.logout();
    $('#newinv').onclick = () => invoiceForm();
    const side = $('#side'), scrim = $('#scrim');
    const tog = o => { side.classList.toggle('open', o); scrim.classList.toggle('show', o); };
    $('#hamb').onclick = () => tog(true); scrim.onclick = () => tog(false);
    $('#nav').onclick = () => tog(false);
  }
  function paintNav() {
    const due = all().filter(x => x.c.needs).length;
    $('#nav').innerHTML = `<div class="cap">Workspace</div>` + NAV.map(([k, l, ic]) =>
      `<a href="#/${k}" class="${S.route === k ? 'on' : ''}">${icon(ic)}${l}${k === 'dashboard' && due ? `<span class="badge">${due}</span>` : ''}</a>`).join('');
    const [t, s] = TITLES[S.route](); $('#ttl').textContent = t; $('#sub').innerHTML = s;
    document.title = t + ' · ChaseFlow';
  }
  function go() {
    const r = (location.hash.replace('#/', '') || 'dashboard').split('?')[0];
    S.route = NAV.some(n => n[0] === r) ? r : 'dashboard'; render(true);
  }
  function render(anim) {
    paintNav(); const v = $('#view');
    v.innerHTML = ({ dashboard: vDash, invoices: vInv, clients: vClients })[S.route]();
    if (anim) { v.style.animation = 'none'; void v.offsetWidth; v.style.animation = ''; window.scrollTo({ top: 0 }); }
    bindView();
  }
  const refresh = () => { save(); const y = window.scrollY; render(); window.scrollTo({ top: y }); };

  /* ---------- views ---------- */
  function emptyArt() {
    return `<svg class="art" viewBox="0 0 150 110" fill="none"><rect x="30" y="14" width="90" height="84" rx="14" fill="var(--brand-soft)"/><rect x="44" y="30" width="46" height="7" rx="3.5" fill="var(--brand)" opacity=".5"/><rect x="44" y="46" width="62" height="6" rx="3" fill="var(--brand)" opacity=".25"/><rect x="44" y="60" width="54" height="6" rx="3" fill="var(--brand)" opacity=".25"/><circle cx="112" cy="84" r="18" fill="#10b981"/><path d="M104 84l6 6 11-12" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }
  const emptyBlock = (h, p) => `<div class="card"><div class="empty">${emptyArt()}<h3>${h}</h3><p>${p}</p><div class="btns"><button class="btn primary" data-act="new">${icon('plus')} Add an invoice</button><button class="btn" data-act="import">${icon('upload')} Import CSV</button></div></div></div>`;

  function monthsBack(n) {
    const out = []; const d = new Date(); d.setDate(1);
    for (let k = n - 1; k >= 0; k--) { const x = new Date(d.getFullYear(), d.getMonth() - k, 1); out.push({ key: x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0'), label: x.toLocaleDateString(undefined, { month: 'short' }) }); }
    return out;
  }
  function trendSvg() {
    const ms = monthsBack(6); const billed = {}, coll = {};
    D.invoices.forEach(i => { const k = i.issued.slice(0, 7); billed[k] = (billed[k] || 0) + i.amount; (i.payments || []).forEach(p => { const q = p.date.slice(0, 7); coll[q] = (coll[q] || 0) + p.amount; }); });
    const max = Math.max(1, ...ms.map(m => Math.max(billed[m.key] || 0, coll[m.key] || 0)));
    const W = 560, H = 210, pl = 8, pb = 26, pt = 14, cw = (W - pl * 2) / ms.length, bh = H - pb - pt;
    let g = '';
    [0, .5, 1].forEach(f => { const y = pt + bh * (1 - f); g += `<line x1="${pl}" x2="${W - pl}" y1="${y}" y2="${y}" stroke="var(--line)" stroke-dasharray="3 5"/>`; });
    ms.forEach((m, i) => {
      const x = pl + i * cw + cw / 2, b = (billed[m.key] || 0) / max * bh, c = (coll[m.key] || 0) / max * bh;
      g += `<rect x="${x - 19}" y="${pt + bh - b}" width="17" height="${Math.max(b, 2)}" rx="5" fill="#a5b4fc"><title>${m.label} billed: ${money(billed[m.key] || 0)}</title></rect>`;
      g += `<rect x="${x + 2}" y="${pt + bh - c}" width="17" height="${Math.max(c, 2)}" rx="5" fill="#10b981"><title>${m.label} collected: ${money(coll[m.key] || 0)}</title></rect>`;
      g += `<text x="${x}" y="${H - 7}" text-anchor="middle">${m.label}</text>`;
    });
    return `<svg class="trend" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Billed versus collected, last 6 months">${g}</svg>`;
  }

  function vDash() {
    if (!D.invoices.length) return emptyBlock('No invoices yet', 'Add your first invoice or import a CSV to get started.');
    const A = all(), open = A.filter(x => x.c.out > 0), overdue = open.filter(x => x.c.late > 0);
    const stuck = overdue.reduce((a, x) => a + x.c.out, 0), receivable = open.reduce((a, x) => a + x.c.out, 0);
    const mk = today().slice(0, 7); let coll = 0; D.invoices.forEach(i => (i.payments || []).forEach(p => { if (p.date.startsWith(mk)) coll += p.amount; }));
    const avgLate = overdue.length ? Math.round(overdue.reduce((a, x) => a + x.c.late, 0) / overdue.length) : 0;
    const sums = {}; BUCKETS.forEach(b => sums[b.k] = 0); open.forEach(x => sums[x.c.bucket] += x.c.out);
    const maxB = Math.max(1, ...Object.values(sums));
    const todo = overdue.filter(x => x.c.needs).sort((a, b) => b.c.late - a.c.late);
    const byClient = {}; overdue.forEach(x => byClient[x.i.client] = (byClient[x.i.client] || 0) + x.c.out);
    const top = Object.entries(byClient).sort((a, b) => b[1] - a[1]).slice(0, 5);
    return `
    <div class="grid4">
      <div class="card kpi hero"><div class="ic glass">${icon('alert')}</div><div class="l">Money stuck (overdue)</div><div class="v num">${money(stuck)}</div><div class="d">${overdue.length} overdue invoice${overdue.length === 1 ? '' : 's'}</div></div>
      <div class="card kpi"><div class="ic indigo">${icon('wallet')}</div><div class="l">Total receivable</div><div class="v num">${money(receivable)}</div><div class="d">${open.length} open invoice${open.length === 1 ? '' : 's'}</div></div>
      <div class="card kpi"><div class="ic green">${icon('trend')}</div><div class="l">Collected this month</div><div class="v num">${money(coll)}</div><div class="d">Payments recorded in ${new Date().toLocaleDateString(undefined, { month: 'long' })}</div></div>
      <div class="card kpi"><div class="ic amber">${icon('clock')}</div><div class="l">Avg. days overdue</div><div class="v num">${avgLate}<span style="font-size:15px;font-weight:600" class="muted"> days</span></div><div class="d">Across overdue invoices</div></div>
    </div>
    <div class="grid2">
      <div class="card"><div class="card-h"><div><h3>Receivables aging</h3><p>Unpaid balance by how late it is</p></div></div>
        <div class="card-b"><div class="aging">${BUCKETS.map(b => `<div class="arow"><span class="nm">${b.label}</span><div class="track"><div class="fill" data-w="${sums[b.k] / maxB * 100}" style="background:${b.color}"></div></div><b class="num">${money(sums[b.k])}</b></div>`).join('')}</div></div></div>
      <div class="card"><div class="card-h"><div><h3>Follow-ups due today</h3><p>${todo.length ? todo.length + ' to nudge' : 'You are all caught up'}</p></div>${todo.length ? `<a class="btn sm soft" href="#/invoices" data-status="overdue">View all</a>` : ''}</div>
        <div class="card-b" style="padding-top:8px">${todo.length ? `<div class="list">${todo.slice(0, 5).map(x => `<div class="li">${avatar(x.i.client)}<div class="t"><b>${esc(x.i.client)}</b><span>#${esc(x.i.number)} · ${x.c.late} d overdue${x.c.last ? ' · last nudged ' + x.c.sinceLast + ' d ago' : ' · never reminded'}</span></div><div class="amt num">${money(x.c.out)}</div><button class="btn sm primary" data-remind="${x.i.id}">${icon('bell')}Remind</button></div>`).join('')}</div>` : `<div class="empty" style="padding:28px 10px"><h3>Nothing to chase today 🎉</h3><p style="margin:0">Reminders show up here when an invoice is overdue and hasn't been nudged recently.</p></div>`}</div></div>
    </div>
    <div class="grid2 even">
      <div class="card"><div class="card-h"><div><h3>Billed vs collected</h3><p>Last 6 months</p></div><div class="legend"><span><i style="background:#a5b4fc"></i>Billed</span><span><i style="background:#10b981"></i>Collected</span></div></div><div class="card-b">${trendSvg()}</div></div>
      <div class="card"><div class="card-h"><div><h3>Top debtors</h3><p>Overdue balance by client</p></div></div><div class="card-b" style="padding-top:8px">${top.length ? `<div class="list">${top.map(([n, v]) => `<div class="li">${avatar(n)}<div class="t"><b>${esc(n)}</b><span>${Math.round(v / stuck * 100)}% of overdue</span></div><div class="amt num">${money(v)}</div></div>`).join('')}</div>` : '<p class="muted" style="padding:24px 0">No overdue balances.</p>'}</div></div>
    </div>`;
  }

  function filtered() {
    let A = all(); const q = S.q.trim().toLowerCase();
    if (q) A = A.filter(x => (x.i.client + ' ' + x.i.number + ' ' + (x.i.email || '')).toLowerCase().includes(q));
    if (S.status === 'overdue') A = A.filter(x => x.c.out > 0 && x.c.late > 0);
    if (S.status === 'notdue') A = A.filter(x => x.c.bucket === 'current');
    if (S.status === 'paid') A = A.filter(x => x.c.bucket === 'paid');
    if (S.bucket !== 'all') A = A.filter(x => x.c.bucket === S.bucket);
    const cmp = { late: (a, b) => (b.c.out > 0 ? b.c.late : -1e6) - (a.c.out > 0 ? a.c.late : -1e6), amount: (a, b) => b.c.out - a.c.out, due: (a, b) => a.i.due.localeCompare(b.i.due), client: (a, b) => a.i.client.localeCompare(b.i.client) }[S.sort];
    return A.sort(cmp);
  }
  function vInv() {
    if (!D.invoices.length) return emptyBlock('No invoices yet', 'Add invoices manually or import them from a spreadsheet.');
    const A = all(); const cnt = f => A.filter(f).length;
    const chips = [['all', 'All', A.length], ['overdue', 'Overdue', cnt(x => x.c.out > 0 && x.c.late > 0)], ['notdue', 'Not due', cnt(x => x.c.bucket === 'current')], ['paid', 'Paid', cnt(x => x.c.bucket === 'paid')]];
    const rows = filtered();
    return `<div class="toolbar">
      <div class="search">${icon('search')}<input class="input" id="q" placeholder="Search client or invoice  ( / )" value="${esc(S.q)}" aria-label="Search"></div>
      <select class="select" id="bucket" style="width:150px" aria-label="Age"><option value="all">Any age</option>${BUCKETS.map(b => `<option value="${b.k}" ${S.bucket === b.k ? 'selected' : ''}>${b.label}</option>`).join('')}</select>
      <select class="select" id="sort" style="width:200px" aria-label="Sort"><option value="late" ${S.sort === 'late' ? 'selected' : ''}>Most overdue first</option><option value="amount" ${S.sort === 'amount' ? 'selected' : ''}>Highest amount</option><option value="due" ${S.sort === 'due' ? 'selected' : ''}>Due date</option><option value="client" ${S.sort === 'client' ? 'selected' : ''}>Client A–Z</option></select>
      <div style="flex:1"></div>
      <button class="btn" data-act="import">${icon('upload')}Import</button><button class="btn" data-act="export">${icon('download')}Export</button>
    </div>
    <div class="chips" style="margin-bottom:16px">${chips.map(c => `<button class="chip ${S.status === c[0] ? 'on' : ''}" data-chip="${c[0]}">${c[1]} <span class="n">${c[2]}</span></button>`).join('')}</div>
    <div class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Invoice</th><th>Client</th><th>Due</th><th class="r">Outstanding</th><th>Status</th><th class="c-last">Last reminder</th><th></th></tr></thead><tbody>
    ${rows.length ? rows.map(({ i, c }) => `<tr>
      <td><div class="cell-main"><b>#${esc(i.number)}</b><span>${fmtDate(i.issued)}</span></div></td>
      <td><div style="display:flex;gap:11px;align-items:center">${avatar(i.client)}<div class="cell-main"><b>${esc(i.client)}</b><span>${i.phone ? esc(i.phone) : '—'}</span></div></div></td>
      <td style="white-space:nowrap">${fmtDate(i.due)}</td>
      <td class="r num"><b>${money(c.out)}</b>${c.paid > 0 ? `<div class="hint">of ${money(i.amount)}</div>` : ''}</td>
      <td>${statusPill(c)}</td>
      <td class="c-last">${c.last ? `<div class="cell-main"><b style="font-weight:600">${c.sinceLast === 0 ? 'Today' : c.sinceLast + ' d ago'}</b><span>${esc(c.last.stage)} · ${esc(c.last.channel)}</span></div>` : '<span class="muted">—</span>'}</td>
      <td><div class="acts">${c.out > 0 ? `<button class="btn sm soft" data-remind="${i.id}">${icon('bell')}Remind</button><button class="btn icon ok" title="Record payment" aria-label="Record payment" data-pay="${i.id}">${icon('check')}</button>` : ''}<button class="btn icon ghost" title="View record" aria-label="View record" data-view="${i.id}">${icon('eye')}</button></div></td></tr>`).join('')
      : `<tr><td colspan="7"><div class="empty" style="padding:36px"><h3>No matching invoices</h3><p style="margin:0">Try a different search or filter.</p></div></td></tr>`}
    </tbody></table></div></div>`;
  }

  function vClients() {
    if (!D.invoices.length) return emptyBlock('No clients yet', 'Clients appear automatically as you add invoices.');
    const m = {};
    all().forEach(({ i, c }) => { const k = i.client; const o = m[k] || (m[k] = { name: k, out: 0, over: 0, n: 0, worst: 0, billed: 0, email: i.email, phone: i.phone }); o.n++; o.billed += i.amount; o.out += c.out; if (c.out > 0 && c.late > 0) { o.over += c.out; o.worst = Math.max(o.worst, c.late); } });
    const list = Object.values(m).sort((a, b) => b.over - a.over || b.out - a.out);
    return `<div class="grid2 even" style="grid-template-columns:repeat(auto-fill,minmax(320px,1fr))">${list.map(c => `
      <div class="card kpi" style="cursor:pointer" data-client="${esc(c.name)}">
        <div style="display:flex;gap:12px;align-items:center;margin-bottom:16px">${avatar(c.name, 42)}<div style="min-width:0"><b style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c.name)}</b><span class="muted" style="font-size:12.5px">${c.n} invoice${c.n > 1 ? 's' : ''}</span></div>
        <span style="margin-left:auto">${c.over > 0 ? `<span class="pill bad">${c.worst} d late</span>` : c.out > 0 ? '<span class="pill info">On track</span>' : '<span class="pill ok">Settled</span>'}</span></div>
        <div class="kv"><span>Outstanding</span><b class="num">${money(c.out)}</b></div>
        <div class="kv" style="margin:6px 0 12px"><span>Overdue</span><b class="num" style="color:${c.over ? 'var(--bad)' : 'inherit'}">${money(c.over)}</b></div>
        <div class="track"><div class="fill" data-w="${c.billed ? (1 - c.out / c.billed) * 100 : 100}" style="background:linear-gradient(90deg,#10b981,#34d399)"></div></div>
        <div class="hint" style="margin-top:6px">${Math.round(c.billed ? (1 - c.out / c.billed) * 100 : 100)}% of ${money(c.billed)} paid</div></div>`).join('')}</div>`;
  }

  /* ---------- bind ---------- */
  function bindView() {
    requestAnimationFrame(() => $$('.fill[data-w]').forEach(f => f.style.width = f.dataset.w + '%'));
    const v = $('#view');
    v.onclick = e => {
      const t = e.target.closest('button,a,[data-client]'); if (!t) return;
      const d = t.dataset;
      if (d.remind) return reminder(d.remind);
      if (d.pay) return payForm(d.pay);
      if (d.view) return ledger(d.view);
      if (d.chip) { S.status = d.chip; S.bucket = 'all'; return render(); }
      if (d.status) { S.status = d.status; S.bucket = 'all'; S.q = ''; return; }
      if (d.client) { S.q = d.client; S.status = 'all'; S.bucket = 'all'; location.hash = '#/invoices'; return; }
      if (d.act) return act(d.act);
    };
    const q = $('#q'); if (q) { q.oninput = () => { S.q = q.value; const p = q.selectionStart; render(); const n = $('#q'); n.focus(); n.setSelectionRange(p, p); }; }
    const b = $('#bucket'); if (b) b.onchange = () => { S.bucket = b.value; render(); };
    const so = $('#sort'); if (so) so.onchange = () => { S.sort = so.value; render(); };
  }
  document.addEventListener('keydown', e => { if (e.key.toLowerCase() === 'n' && !e.ctrlKey && !e.metaKey && !e.altKey && !document.querySelector('.ov') && !/input|textarea|select/i.test(document.activeElement.tagName) && D.settings.onboarded) { e.preventDefault(); invoiceForm(); return; } if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement.tagName) && $('#q')) { e.preventDefault(); $('#q').focus(); } });

  function act(a) {
    if (a === 'new') return invoiceForm();
    if (a === 'import') return importCSV();
    if (a === 'export') return exportCSV();
  }
  /* ---------- invoice form ---------- */
  function nextNumber() { const n = D.invoices.map(i => parseInt(String(i.number).replace(/\D/g, ''), 10)).filter(Boolean); return n.length ? String(Math.max(...n) + 1) : '1001'; }
  const LOCK_NOTE = `<div class="tip warn" style="margin:0 0 14px">${icon('lock')}<span><b>Permanent record.</b> Once saved it can't be edited or deleted — check every detail.</span></div>`;
  function invoiceForm() {
    const clients = [...new Set(D.invoices.map(x => x.client))];
    const m = modal({
      title: 'New invoice', sub: 'Add what you are owed.',
      body: `<div id="note"></div><form id="if" novalidate><datalist id="cl">${clients.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
      <div class="row2"><div class="field"><label>Invoice number</label><input class="input" name="number" value="${esc(nextNumber())}"></div>
      <div class="field"><label>Amount (${cur()})</label><input class="input" name="amount" type="number" step="0.01" min="0" placeholder="0.00"></div></div>
      <div class="field"><label>Client name</label><input class="input" name="client" list="cl" placeholder="Acme Pvt Ltd"></div>
      <div class="row2"><div class="field"><label>Client email</label><input class="input" name="email" type="email" placeholder="accounts@acme.com"></div>
      <div class="field"><label>Mobile number (WhatsApp) *</label><input class="input" name="phone" type="tel" inputmode="tel" placeholder="+91 98765 43210"></div></div>
      <div class="row2"><div class="field"><label>Issue date</label><input class="input" name="issued" type="date" value="${today()}"></div>
      <div class="field"><label>Due date</label><input class="input" name="due" type="date" value="${addDays(today(), 14)}"></div></div>
      <div class="field"><label>Notes</label><input class="input" name="notes" placeholder="Optional"></div></form>`,
      foot: `<button class="btn" data-a="c">Cancel</button><button class="btn primary" data-a="s">Review</button>`
    });
    const f = $('#if', m.el), foot = $('.modal-f', m.el), note = $('#note', m.el);
    let reviewing = false;
    const setReview = on => {
      reviewing = on; $$('input', f).forEach(x => x.disabled = on);
      note.innerHTML = on ? LOCK_NOTE : '';
      foot.innerHTML = on ? `<button class="btn" data-a="b">Back to edit</button><button class="btn primary" data-a="y">${icon('lock')} Confirm &amp; save permanently</button>` : `<button class="btn" data-a="c">Cancel</button><button class="btn primary" data-a="s">Review</button>`;
    };
    const val = () => {
      const g = n => f.elements[n].value.trim(); let bad = false;
      ['number', 'client', 'amount', 'phone', 'issued', 'due'].forEach(n => { const el = f.elements[n]; const v = !g(n) || (n === 'amount' && !(+g(n) > 0)) || (n === 'phone' && g(n).replace(/\D/g, '').length < 7); el.classList.toggle('err', v); bad = bad || v; });
      if (!bad && g('due') < g('issued')) { f.elements.due.classList.add('err'); bad = true; }
      if (!bad && D.invoices.some(x => String(x.number) === g('number'))) { f.elements.number.classList.add('err'); toast('That invoice number already exists', 'bad'); return null; }
      if (bad) { toast('Fill in the highlighted fields — mobile number is required', 'bad'); return null; }
      return { number: g('number'), client: g('client'), amount: +g('amount'), email: g('email'), phone: g('phone'), issued: g('issued'), due: g('due'), notes: g('notes') };
    };
    const commit = () => {
      f.querySelectorAll('input').forEach(x => x.disabled = false);
      const rec = val(); if (!rec) return setReview(false);
      D.invoices.push(Object.assign({ id: uid(), created: new Date().toISOString(), payments: [], reminders: [] }, rec));
      m.close(); refresh(); toast('Invoice saved to your records');
    };
    m.el.addEventListener('click', e => {
      const a = e.target.closest('[data-a]'); if (!a) return; const k = a.dataset.a;
      if (k === 'c') m.close(); else if (k === 'b') setReview(false); else if (k === 's') { if (val()) setReview(true); } else if (k === 'y') commit();
    });
    f.addEventListener('submit', e => { e.preventDefault(); if (!reviewing && val()) setReview(true); });
    f.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (!reviewing && val()) setReview(true); } });
  }
  function payForm(id) {
    const i = D.invoices.find(x => x.id === id), c = calc(i);
    const m = modal({
      title: 'Record payment', sub: `#${esc(i.number)} · ${esc(i.client)}`,
      body: `<div id="note"></div><div class="sumbox" style="margin-bottom:14px"><div class="kv"><span>Invoice total</span><b class="num">${money(i.amount)}</b></div><div class="kv"><span>Already paid</span><b class="num">${money(c.paid)}</b></div><div class="kv"><span>Outstanding</span><b class="num">${money(c.out)}</b></div></div>
      <div class="row2"><div class="field"><label>Amount received</label><input class="input" id="pa" type="number" step="0.01" max="${c.out}" value="${c.out}"></div><div class="field"><label>Date received</label><input class="input" id="pd" type="date" max="${today()}" value="${today()}"></div></div>`,
      foot: `<button class="btn" data-a="c">Cancel</button><button class="btn primary" data-a="s">Review</button>`
    });
    const foot = $('.modal-f', m.el), note = $('#note', m.el), pa = $('#pa', m.el), pd = $('#pd', m.el);
    const setReview = on => { pa.disabled = pd.disabled = on; note.innerHTML = on ? LOCK_NOTE.replace("Once saved it can't be edited or deleted — check every detail.", "A recorded payment can't be changed or removed.") : '';
      foot.innerHTML = on ? `<button class="btn" data-a="b">Back</button><button class="btn ok" data-a="y">${icon('lock')} Confirm payment</button>` : `<button class="btn" data-a="c">Cancel</button><button class="btn primary" data-a="s">Review</button>`; };
    m.el.addEventListener('click', e => {
      const a = e.target.closest('[data-a]'); if (!a) return; const k = a.dataset.a;
      if (k === 'c') return m.close(); if (k === 'b') return setReview(false);
      const amt = Math.round(+pa.value * 100) / 100;
      if (k === 's') { if (!(amt > 0) || amt > c.out) return toast(`Enter an amount up to ${money(c.out)}`, 'bad'); if (!pd.value || pd.value > today()) return toast('Pick a valid date', 'bad'); return setReview(true); }
      i.payments = i.payments || []; i.payments.push({ date: pd.value, amount: amt, at: new Date().toISOString() });
      m.close(); refresh(); toast(amt >= c.out ? 'Invoice fully paid 🎉' : 'Payment recorded');
    });
  }
  function ledger(id) {
    const i = D.invoices.find(x => x.id === id), c = calc(i);
    const ev = [{ d: i.issued, t: 'Invoice issued', v: money(i.amount), k: 'info' }]
      .concat((i.payments || []).map(p => ({ d: p.date, t: 'Payment received', v: '+' + money(p.amount), k: 'ok' })))
      .concat((i.reminders || []).map(r => ({ d: r.date, t: `Reminder · ${r.stage} · ${r.channel}`, v: '', k: 'warn' })))
      .sort((a, b) => a.d.localeCompare(b.d));
    modal({
      title: `Invoice #${esc(i.number)}`, sub: `${esc(i.client)} · read-only record`,
      body: `<div class="sumbox" style="margin-bottom:16px"><div class="kv"><span>Amount</span><b class="num">${money(i.amount)}</b></div><div class="kv"><span>Paid</span><b class="num">${money(c.paid)}</b></div><div class="kv"><span>Outstanding</span><b class="num">${money(c.out)}</b></div>
        <div class="kv"><span>Issued · Due</span><b>${fmtDate(i.issued)} · ${fmtDate(i.due)}</b></div><div class="kv"><span>Mobile</span><b>${esc(i.phone || '—')}</b></div><div class="kv"><span>Email</span><b>${esc(i.email || '—')}</b></div>${i.notes ? `<div class="kv"><span>Notes</span><b>${esc(i.notes)}</b></div>` : ''}</div>
        <label class="label">History</label><div class="list">${ev.map(x => `<div class="li" style="padding:10px 0"><span class="pill ${x.k}" style="min-width:0">&nbsp;</span><div class="t"><b>${esc(x.t)}</b><span>${fmtDate(x.d)}</span></div><div class="amt num">${esc(x.v)}</div></div>`).join('')}</div>`
    });
  }

  /* ---------- one-time owner setup ---------- */
  function setup() {
    const s = D.settings;
    const cur_ = ['USD', 'EUR', 'GBP', 'INR', 'AED', 'AUD', 'CAD', 'SGD', 'ZAR', 'NGN', 'PKR', 'BDT', 'LKR', 'JPY'];
    const m = modal({
      locked: true, title: 'Set up your business', sub: 'Enter this once. It can\'t be changed later.',
      body: `<form id="sf" novalidate><div class="row2"><div class="field"><label>Your name *</label><input class="input" name="sender" value="${esc(s.sender || user.name)}"></div>
        <div class="field"><label>Business name *</label><input class="input" name="business" value="${esc(s.business || user.business || '')}"></div></div>
        <div class="row2"><div class="field"><label>Currency *</label><select class="select" name="currency">${cur_.map(c => `<option ${c === s.currency ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
        <div class="field"><label>Country code *</label><input class="input" name="cc" value="${esc(s.cc)}" placeholder="91"></div></div>
        <div class="field"><label>Payment details (shown in every reminder) *</label><textarea class="textarea" name="payment" style="min-height:100px" placeholder="Bank / UPI / payment link"></textarea></div></form>`,
      foot: `<button class="btn primary block" data-a="s">${icon('lock')} Save &amp; continue</button>`
    });
    const f = $('#sf', m.el);
    m.el.addEventListener('click', e => {
      if (!e.target.closest('[data-a]')) return; let bad = false;
      ['sender', 'business', 'cc', 'payment'].forEach(n => { const v = !f.elements[n].value.trim() || (n === 'cc' && !/^\d{1,4}$/.test(f.elements[n].value.trim())); f.elements[n].classList.toggle('err', v); bad = bad || v; });
      if (bad) return toast('Fill in every field (country code: digits only)', 'bad');
      Object.assign(s, { sender: f.elements.sender.value.trim(), business: f.elements.business.value.trim(), currency: f.elements.currency.value, cc: f.elements.cc.value.trim(), payment: f.elements.payment.value.trim(), onboarded: true });
      save(); m.close(); shell(); go(); toast('You\'re all set');
    });
  }

  /* ---------- reminder composer ---------- */
  function reminder(id) {
    const i = D.invoices.find(x => x.id === id), c = calc(i);
    const st = { stage: stageFor(c), ch: i.email || !i.phone ? 'email' : 'whatsapp', subject: '', body: '' };
    const regen = () => { const t = TPL[st.stage]; st.subject = fill(t.s, i, c); st.body = fill(t.b, i, c); };
    regen();
    const m = modal({
      size: 'lg', title: 'Send a reminder', sub: `#${esc(i.number)} · ${esc(i.client)}`,
      body: `<div class="split"><div class="sumbox"><div><div class="muted" style="font-size:12.5px">Outstanding</div><div class="big num">${money(c.out)}</div></div>
        <div class="kv"><span>Due</span><b>${fmtDate(i.due)}</b></div><div class="kv"><span>Status</span>${statusPill(c)}</div>
        <div class="kv"><span>Reminders sent</span><b>${(i.reminders || []).length}</b></div>
        ${c.last ? `<div class="kv"><span>Last</span><b>${c.sinceLast === 0 ? 'Today' : c.sinceLast + ' d ago'}</b></div>` : ''}
        <div class="kv"><span>Email</span><b style="text-align:right;word-break:break-all">${esc(i.email || '—')}</b></div><div class="kv"><span>Phone</span><b>${esc(i.phone || '—')}</b></div>
        ${(i.reminders || []).length ? `<div class="hint" style="border-top:1px solid var(--line);padding-top:10px">History: ${i.reminders.slice(-3).map(r => `${fmtDate(r.date)} (${esc(r.stage)})`).join(' · ')}</div>` : ''}</div>
      <div><label class="label">Tone</label><div class="stages" id="stages" style="margin:6px 0 16px">${STAGES.map(s => `<button type="button" class="stage ${st.stage === s.k ? 'on' : ''}" data-st="${s.k}">${s.label}</button>`).join('')}</div>
        <div class="seg" id="chs" style="margin-bottom:14px"><button data-ch="email" class="${st.ch === 'email' ? 'on' : ''}">${icon('mail')}Email</button><button data-ch="whatsapp" class="${st.ch === 'whatsapp' ? 'on' : ''}">${icon('whatsapp')}WhatsApp</button></div>
        <div class="field" id="subj"><label>Subject</label><input class="input" id="rs"></div>
        <div class="field" style="margin:0"><label>Message</label><textarea class="textarea" id="rb" style="min-height:230px"></textarea></div></div></div>`,
      foot: `<span class="hint" style="margin-right:auto;align-self:center">Opens your own app — you press send there.</span><button class="btn" data-go="copy">${icon('copy')}Copy</button><button class="btn primary" data-go="send">${icon('mail')}<span id="sendl">Open in email</span></button>`
    });
    const el = m.el, rs = $('#rs', el), rb = $('#rb', el);
    const paint = () => {
      rs.value = st.subject; rb.value = st.body;
      $$('.stage', el).forEach(b => b.classList.toggle('on', b.dataset.st === st.stage));
      $$('#chs button', el).forEach(b => b.classList.toggle('on', b.dataset.ch === st.ch));
      $('#subj', el).style.display = st.ch === 'email' ? '' : 'none';
      $('#sendl', el).textContent = st.ch === 'email' ? 'Open in email' : 'Open WhatsApp';
      $('[data-go=send]', el).firstElementChild.outerHTML = icon(st.ch === 'email' ? 'mail' : 'whatsapp');
    };
    paint();
    rs.oninput = () => st.subject = rs.value; rb.oninput = () => st.body = rb.value;
    const log = ch => { i.reminders = i.reminders || []; i.reminders.push({ date: today(), stage: st.stage, channel: ch }); save(); render(); };
    el.addEventListener('click', e => {
      const s = e.target.closest('[data-st]'); if (s) { st.stage = s.dataset.st; regen(); return paint(); }
      const h = e.target.closest('[data-ch]'); if (h) { st.ch = h.dataset.ch; return paint(); }
      const g = e.target.closest('[data-go]'); if (!g) return;
      const msg = st.body;
      if (g.dataset.go === 'copy') {
        const txt = st.ch === 'email' ? `Subject: ${st.subject}\n\n${msg}` : msg;
        (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => { log('copied'); toast('Copied and logged'); m.close(); }, () => { rb.select(); document.execCommand('copy'); log('copied'); toast('Copied and logged'); m.close(); });
        return;
      }
      if (st.ch === 'email') {
        if (!i.email) toast('No client email saved — add it in your mail app', 'bad');
        location.href = `mailto:${encodeURIComponent(i.email || '')}?subject=${encodeURIComponent(st.subject)}&body=${encodeURIComponent(msg)}`;
        log('email');
      } else {
        let ph = (i.phone || '').replace(/\D/g, ''); if (ph && ph.length <= 10 && D.settings.cc) ph = D.settings.cc + ph.replace(/^0+/, '');
        window.open(`https://wa.me/${ph}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener'); log('whatsapp');
      }
      toast('Reminder logged'); m.close();
    });
  }

  /* ---------- import / export ---------- */
  function exportCSV() {
    const rows = [['Invoice', 'Client', 'Email', 'Phone', 'Amount', 'Paid', 'Outstanding', 'Issued', 'Due', 'Days overdue', 'Reminders']];
    all().forEach(({ i, c }) => rows.push([i.number, i.client, i.email, i.phone, i.amount, c.paid, c.out, i.issued, i.due, Math.max(0, c.late), (i.reminders || []).length]));
    CF.download(`invoices-${today()}.csv`, CF.toCSV(rows)); toast('CSV exported');
  }
  const normDate = v => {
    v = String(v || '').trim(); if (!v) return '';
    if (/^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10);
    let m = v.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
    if (m) { let [, a, b, y] = m; y = y.length === 2 ? '20' + y : y; let d = +a, mo = +b; if (mo > 12) [d, mo] = [mo, d]; return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`; }
    const t = new Date(v); return isNaN(t) ? '' : CF.iso(t);
  };
  function importCSV() {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.csv,text/csv';
    inp.onchange = () => {
      const f = inp.files[0]; if (!f) return; const r = new FileReader();
      r.onload = () => {
        const rows = CF.parseCSV(String(r.result)); if (rows.length < 2) return toast('That file looks empty', 'bad');
        const H = rows[0].map(h => h.toLowerCase().replace(/[^a-z]/g, ''));
        const col = (n, skip = []) => { let k = H.findIndex((h, j) => !skip.includes(j) && n.includes(h)); return k >= 0 ? k : H.findIndex((h, j) => !skip.includes(j) && n.some(x => h.includes(x))); };
        const ix = { due: col(['duedate', 'due', 'paymentdue']) };
        ix.client = col(['client', 'clientname', 'customer', 'customername', 'party', 'company', 'name']);
        ix.number = col(['invoiceno', 'invoicenumber', 'invoicenum', 'invoice', 'number', 'inv', 'ref'], [ix.client, ix.due]);
        ix.email = col(['email']); ix.phone = col(['phone', 'mobile', 'whatsapp', 'contact'], [ix.email]);
        ix.amount = col(['amount', 'total', 'invoiceamount', 'value'], [ix.due]); ix.paid = col(['paid', 'received', 'amountpaid']);
        ix.issued = col(['issued', 'issuedate', 'invoicedate', 'date'], [ix.due]);
        if (ix.client < 0 || ix.amount < 0 || ix.due < 0) return toast('Need at least Client, Amount and Due date columns', 'bad');
        let skip = 0; const add = [], seen = new Set(D.invoices.map(x => String(x.number))); const num = v => parseFloat(String(v || '').replace(/[^0-9.\-]/g, '')) || 0;
        rows.slice(1).forEach((c, n) => {
          const g = k => ix[k] >= 0 ? (c[ix[k]] || '').trim() : '';
          const amount = num(g('amount')), due = normDate(g('due')), number = g('number') || String(1000 + D.invoices.length + n);
          if (!g('client') || !amount || !due || g('phone').replace(/\D/g, '').length < 7 || seen.has(number)) { skip++; return; }
          seen.add(number);
          const issued = normDate(g('issued')) || addDays(due, -14), paid = num(g('paid'));
          add.push({ id: uid(), created: new Date().toISOString(), number, client: g('client'), email: g('email'), phone: g('phone'), amount, issued, due, notes: '', reminders: [], payments: paid > 0 ? [{ date: today(), amount: Math.min(paid, amount), at: new Date().toISOString() }] : [] });
        });
        if (!add.length) return toast(`Nothing to import — ${skip} row${skip === 1 ? '' : 's'} skipped (client, amount, due date, mobile number and a new invoice number are required)`, 'bad');
        CF.confirm({ title: `Import ${add.length} invoice${add.length === 1 ? '' : 's'}?`, text: `${skip ? skip + ' row(s) will be skipped. ' : ''}Imported invoices become permanent records — they can't be edited or deleted.`, ok: 'Import permanently' }).then(ok => { if (ok) { D.invoices.push(...add); refresh(); toast(`Imported ${add.length} invoice${add.length === 1 ? '' : 's'}`); } });
      };
      r.readAsText(f);
    };
    const m = modal({
      title: 'Import invoices', sub: 'From a CSV exported by Excel, Google Sheets or your accounting tool.',
      body: `<div class="dz" id="dz">${icon('upload')}<div style="font-weight:650;margin-top:8px;color:var(--ink)">Click to choose a CSV file</div><div class="hint">Columns detected automatically</div></div>
      <p class="hint" style="margin-top:14px"><b>Required:</b> Client, Amount, Due date, Mobile · <b>Optional:</b> Invoice no., Email, Phone, Issue date, Paid</p>`,
      foot: `<button class="btn" data-a="s">${icon('download')}CSV template</button><button class="btn" data-a="c">Close</button>`
    });
    m.el.addEventListener('click', e => {
      if (e.target.closest('#dz')) { m.close(); inp.click(); }
      const a = e.target.closest('[data-a]'); if (!a) return;
      if (a.dataset.a === 'c') m.close();
      else CF.download('chaseflow-template.csv', CF.toCSV([['Invoice', 'Client', 'Email', 'Phone', 'Amount', 'Issued', 'Due', 'Paid'], ['1001', 'Acme Pvt Ltd', 'accounts@acme.com', '+919876543210', '12500', '2025-01-02', '2025-01-16', '0'], ['1002', 'Bright Studio', 'hello@bright.studio', '+919812345678', '4800', '2025-01-10', '2025-02-09', '1000']]));
    });
  }
  shell(); window.addEventListener('hashchange', go); go();
  if (!D.settings.onboarded) setup();
})();
