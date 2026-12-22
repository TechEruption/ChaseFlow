(function () {
  const { $, icon, auth } = CF;
  const cur = auth.current();
  if (cur) { location.replace(cur.role === 'admin' ? 'admin.html' : 'app.html'); return; }

  $('#a1').innerHTML = icon('alert'); $('#a3').innerHTML = icon('check');
  $('#yr').textContent = new Date().getFullYear();

  // fine wave lines for the background
  (function () {
    const svg = $('#waves'), W = 1600, H = 900; svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    let d = '';
    for (let i = 0; i < 46; i++) {
      const y = 60 + i * 17, a = 38 + i * 1.6, ph = i * .16; let p = `M-40 ${y}`;
      for (let x = -40; x <= W + 40; x += 40) p += ` L${x} ${(y + Math.sin(x / 190 + ph) * a + Math.cos(x / 420 - ph * 1.7) * a * .8).toFixed(1)}`;
      d += `<path d="${p}"/>`;
    }
    svg.innerHTML = `<g>${d}</g>`;
  })();

  const qs = new URLSearchParams(location.search);
  const S = { role: qs.get('as') === 'admin' ? 'admin' : 'user', mode: qs.get('mode') === 'up' ? 'up' : 'in' };
  const box = $('#box');
  const eye = id => `<button type="button" class="eye" data-eye="${id}" aria-label="Show password">${icon('eye')}</button>`;

  function render() {
    const adminSetup = false;
    const signup = S.role === 'user' && S.mode === 'up';
    const title = adminSetup ? 'Set up the admin account' : signup ? 'Create your account' : S.role === 'admin' ? 'Admin sign in' : 'Welcome back';
    const sub = adminSetup ? 'No administrator exists on this device yet. Create the first one.' : signup ? 'Start chasing invoices in under a minute.' : S.role === 'admin' ? 'Manage accounts and monitor activity.' : 'Sign in to see who owes you today.';
    box.innerHTML = `
      <div class="seg" role="tablist">
        <button data-role="user" class="${S.role === 'user' ? 'on' : ''}">${icon('users')} Business user</button>
        <button data-role="admin" class="${S.role === 'admin' ? 'on' : ''}">${icon('shield')} Admin</button>
      </div>
      <h1>${title}</h1><p class="sub">${sub}</p>
      <div class="alert" id="err" role="alert">${icon('alert')}<span></span></div>
      <form id="f" novalidate>
        ${(signup || adminSetup) ? `<div class="field"><label for="name">Full name</label><input class="input" id="name" autocomplete="name" placeholder="Alex Morgan" required></div>` : ''}
        ${signup ? `<div class="field"><label for="biz">Business name</label><input class="input" id="biz" autocomplete="organization" placeholder="Morgan Design Studio"></div>` : ''}
        <div class="field"><label for="email">Email</label><input class="input" id="email" type="email" autocomplete="username" placeholder="you@company.com" required></div>
        <div class="field"><label for="pw">Password</label>
          <div class="input-wrap"><input class="input" id="pw" type="password" autocomplete="${(signup || adminSetup) ? 'new-password' : 'current-password'}" placeholder="${(signup || adminSetup) ? 'At least 8 characters' : 'Your password'}" required>${eye('pw')}</div>
          ${(signup || adminSetup) ? `<div class="meter" id="meter"><i></i><i></i><i></i><i></i></div><span class="hint" id="mh">Use 8+ characters with a mix of letters and numbers.</span>` : ''}
        </div>
        <button class="btn primary lg block" id="go" type="submit">${adminSetup ? 'Create admin account' : signup ? 'Create account' : 'Sign in'}</button>
      </form>
      ${S.role === 'user' ? `<p class="switch">${signup ? 'Already have an account? <button data-mode="in">Sign in</button>' : 'New to ChaseFlow? <button data-mode="up">Create an account</button>'}</p>` : ''}
      <div class="notice">${icon('lock')}<span>Accounts and invoices are stored only in this browser. ${S.role === 'admin' ? 'The admin console manages accounts on this device.' : 'Invoices and payments are permanent records: no edits, no deletions.'}</span></div>`;
    bind(adminSetup, signup);
    const em = $('#email'); if (em) em.focus();
  }

  function showErr(msg) { const e = $('#err'); e.classList.remove('show'); void e.offsetWidth; $('span', e).textContent = msg; e.classList.add('show'); }
  function strength(p) { let s = 0; if (p.length >= 8) s++; if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++; if (/\d/.test(p)) s++; if (/[^A-Za-z0-9]/.test(p) || p.length >= 14) s++; return p ? Math.max(1, s) : 0; }

  function bind(adminSetup, signup) {
    box.querySelectorAll('[data-role]').forEach(b => b.onclick = () => { S.role = b.dataset.role; S.mode = 'in'; render(); });
    box.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { S.mode = b.dataset.mode; render(); });
    box.querySelectorAll('[data-eye]').forEach(b => b.onclick = () => { const i = $('#' + b.dataset.eye); i.type = i.type === 'password' ? 'text' : 'password'; });
    const pw = $('#pw');
    if (signup || adminSetup) pw.oninput = () => {
      const s = strength(pw.value); $('#meter').className = 'meter' + (s ? ' s' + s : '');
      $('#mh').textContent = ['Use 8+ characters with a mix of letters and numbers.', 'Weak — add more characters.', 'Fair — add numbers or capitals.', 'Good.', 'Strong password.'][s];
    };
    $('#f').onsubmit = async e => {
      e.preventDefault(); const btn = $('#go'); const email = $('#email').value.trim(), pass = pw.value;
      if (!/^\S+@\S+\.\S+$/.test(email)) return showErr('Enter a valid email address.');
      if (!pass) return showErr('Enter your password.');
      btn.disabled = true; const label = btn.textContent; btn.textContent = 'Please wait…';
      try {
        if (signup || adminSetup) {
          const name = $('#name').value.trim(); if (!name) throw new Error('Enter your name.');
          if (pass.length < 8) throw new Error('Password must be at least 8 characters.');
          await auth.register({ name, email, password: pass, business: signup ? $('#biz').value : '', role: adminSetup ? 'admin' : 'user' });
        }
        if (S.role === 'admin') await auth.ensureDefaultAdmin();
        const u = await auth.login({ email, password: pass, role: S.role });
        btn.textContent = 'Welcome ✓'; setTimeout(() => location.href = u.role === 'admin' ? 'admin.html' : 'app.html', 250);
      } catch (err) { showErr(err.message); btn.disabled = false; btn.textContent = label; }
    };
  }
  render();
})();
