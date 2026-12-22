(function () {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  $('#yr').textContent = new Date().getFullYear();

  // signed-in users go straight to their workspace
  const u = window.CF && CF.auth.current();
  if (u) {
    const dest = u.role === 'admin' ? 'admin.html' : 'app.html';
    document.body.classList.add('authed');
    $$('[data-auth]').forEach(a => { a.href = dest; a.textContent = a.dataset.auth === 'in' ? 'Dashboard' : a.dataset.auth === 'try' ? 'Open app' : 'Open your dashboard'; });
  }

  // reveal on scroll
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .15 });
  $$('.rv').forEach((el, i) => { el.style.transitionDelay = (i % 3) * 90 + 'ms'; io.observe(el); });

  // hero parallax on pointer move (desktop only)
  const vis = $('#vis');
  if (vis && matchMedia('(hover:hover) and (min-width:1001px)').matches && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
    const cards = $$('.gcard', vis);
    vis.parentElement.addEventListener('mousemove', e => {
      const r = vis.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      cards.forEach(c => { const d = +c.dataset.d; c.style.transform = `rotateY(${-14 + x * d}deg) rotateX(${6 - y * d}deg) rotateZ(-4deg) translate(${x * d}px,${y * d}px)`; });
    });
    vis.parentElement.addEventListener('mouseleave', () => cards.forEach(c => c.style.transform = ''));
  }
})();
