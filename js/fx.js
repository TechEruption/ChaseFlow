/* Ambient background: translucent caustic "bubbles" + faint wave lines. Rendered once to canvas, animated with CSS only. */
(function () {
  if (document.getElementById('fx')) return;
  const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const root = document.createElement('div'); root.id = 'fx'; root.setAttribute('aria-hidden', 'true');
  document.body.prepend(root);

  // fine wave lines (very low opacity)
  const NS = 'http://www.w3.org/2000/svg', W = 1600, H = 900;
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'fx-waves'); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('preserveAspectRatio', 'none');
  let d = '';
  for (let i = 0; i < 38; i++) {
    const y = 120 + i * 17, a = 34 + i * 1.5, ph = i * .15; let p = `M-40 ${y}`;
    for (let x = -40; x <= W + 40; x += 40) p += ` L${x} ${(y + Math.sin(x / 200 + ph) * a + Math.cos(x / 430 - ph * 1.6) * a * .8).toFixed(1)}`;
    d += `<path d="${p}"/>`;
  }
  svg.innerHTML = `<g>${d}</g>`; root.appendChild(svg);

  // one bubble = many offset circles with petal-shaped radius → bright rim + inner caustic cusps
  function bubble(size, hueA, hueB, seed) {
    const c = document.createElement('canvas'), dpr = Math.min(devicePixelRatio || 1, 2);
    c.width = c.height = Math.round(size * dpr); c.style.width = c.style.height = size + 'px';
    const g = c.getContext('2d'); g.scale(dpr, dpr); g.globalCompositeOperation = 'lighter'; g.lineWidth = .7;
    const cx = size / 2, R = size * .30, off = size * .06, N = 150;
    for (let i = 0; i < N; i++) {
      const a = i / N * Math.PI * 2, t = i / N;
      const hue = hueA + (hueB - hueA) * (.5 + .5 * Math.sin(a * 2 + seed));
      g.strokeStyle = `hsla(${hue},85%,66%,.13)`;
      g.beginPath();
      const k = 3 + (seed % 2);
      for (let s = 0; s <= 72; s++) {
        const b = s / 72 * Math.PI * 2, r = R * (1 + .13 * Math.sin(k * (b + a)));
        const x = cx + off * Math.cos(a * 2 + seed) + r * Math.cos(b), y = cx + off * Math.sin(a * 2 + seed) + r * Math.sin(b) * (1 - .1 * Math.sin(a + seed));
        s ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.closePath(); g.stroke();
    }
    // soft inner glow
    const gr = g.createRadialGradient(cx, cx, R * .1, cx, cx, R * 1.2);
    gr.addColorStop(0, `hsla(${hueB},90%,60%,.10)`); gr.addColorStop(1, 'transparent'); g.fillStyle = gr; g.fillRect(0, 0, size, size);
    return c;
  }
  const spec = [
    { s: 620, x: '58%', y: '-14%', h: [48, 200], seed: 1, dur: 140 },
    { s: 520, x: '82%', y: '34%', h: [190, 280], seed: 2, dur: 170 },
    { s: 460, x: '-6%', y: '62%', h: [260, 320], seed: 3, dur: 200 },
    { s: 360, x: '44%', y: '70%', h: [30, 190], seed: 4, dur: 160 }
  ];
  spec.forEach((o, i) => {
    const w = document.createElement('div'); w.className = 'fx-b'; w.style.cssText = `left:${o.x};top:${o.y};width:${o.s}px;height:${o.s}px;${reduce ? '' : `animation-duration:${o.dur}s;animation-direction:${i % 2 ? 'reverse' : 'normal'}`}`;
    w.appendChild(bubble(o.s, o.h[0], o.h[1], o.seed)); root.appendChild(w);
  });
})();
