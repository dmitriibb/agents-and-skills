(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

  // Step player: elements with data-step="k" (or data-steps="k1 k2") light up on step k.
  function initStepper(root) {
    const caps = [...root.querySelectorAll('.ewp-captions > li')].map((li) => li.innerHTML);
    const n = caps.length;
    if (!n) return;
    const capEl = root.querySelector('.ewp-caption');
    const countEl = root.querySelector('.ewp-count');
    const playBtn = root.querySelector('[data-act="play"]');
    const dots = [...root.querySelectorAll('.ewp-dot')];
    let i = 0, timer = null, raf = 0;

    // Move a dot along every path of the current step at once (parallel steps have several).
    // Each path uses the dot inside its own group, or else the block's single shared dot.
    function moveDots(paths) {
      cancelAnimationFrame(raf);
      dots.forEach((d) => { d.style.opacity = 0; d.classList.remove('fail'); });
      const runs = paths
        .map((p) => ({ p, dot: p.parentNode.querySelector(':scope > .ewp-dot') || (dots.length === 1 ? dots[0] : null), len: p.getTotalLength(), stop: +(p.dataset.stop || 1) }))
        .filter((r) => r.dot);
      runs.forEach((r) => {
        r.dur = Math.min(1500, 500 + r.len * 2.2) / +(r.p.dataset.speed || 1);
        r.delay = +(r.p.closest('[data-order]')?.dataset.order || 0) * 650; // a case path plays edge after edge
      });
      const t0 = performance.now();
      const tick = (now) => {
        let busy = false;
        for (const r of runs) {
          const el = now - t0 - (reduce ? 0 : r.delay);
          if (el < 0) { busy = true; continue; }
          r.dot.style.opacity = 1;
          const q = reduce ? 1 : Math.min(1, el / r.dur);
          const pt = r.p.getPointAtLength(r.len * r.stop * ease(q));
          r.dot.setAttribute('cx', pt.x);
          r.dot.setAttribute('cy', pt.y);
          if (q < 1) busy = true;
          else if (r.p.hasAttribute('data-fail')) r.dot.classList.add('fail');
        }
        if (busy) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }

    function show(k) {
      i = (k + n) % n;
      root.querySelectorAll('[data-step]').forEach((el) => {
        const s = +el.dataset.step;
        el.classList.toggle('on', s === i);
        el.classList.toggle('seen', s < i);
      });
      root.querySelectorAll('[data-steps]').forEach((el) => {
        const list = el.dataset.steps.split(' ').filter(Boolean).map(Number);
        el.classList.toggle('on', list.includes(i));
        el.classList.toggle('seen', list.some((s) => s < i));
      });
      capEl.innerHTML = `<b>${i + 1}.</b> ${caps[i]}`;
      countEl.textContent = `${i + 1} / ${n}`;
      moveDots([...root.querySelectorAll(`[data-step="${i}"] [data-motion], [data-step="${i}"][data-motion], [data-steps~="${i}"] > [data-motion]`)]);
    }
    function play() {
      clearInterval(timer);
      timer = setInterval(() => show(i + 1), 2800);
      playBtn.textContent = '⏸ Pause';
    }
    function pause() {
      clearInterval(timer);
      timer = null;
      playBtn.textContent = '▶ Play';
    }
    root.querySelector('[data-act="prev"]').onclick = () => { pause(); show(i - 1); };
    root.querySelector('[data-act="next"]').onclick = () => { pause(); show(i + 1); };
    playBtn.onclick = () => (timer ? pause() : (show(i + 1), play()));
    show(0);
    if (!reduce && root.hasAttribute('data-autoplay')) play();
  }

  // Loop mode: a dot runs along every edge, again and again.
  function initLoop(root) {
    const paths = [...root.querySelectorAll('[data-motion]')];
    const dots = [...root.querySelectorAll('.ewp-dot')];
    const btn = root.querySelector('[data-act="play"]');
    const speed = 110; // px per second
    let running = !reduce, raf = 0, last = performance.now(), clock = 0;
    const lens = paths.map((p) => p.getTotalLength());
    function frame(now) {
      clock += (now - last) / 1000;
      last = now;
      paths.forEach((p, k) => {
        const stop = +(p.dataset.stop || 1);
        const travel = (lens[k] * stop) / (speed * +(p.dataset.speed || 1));
        const hold = p.hasAttribute('data-fail') ? 0.7 : 0; // the dot sits at the break, red, before it vanishes
        const period = travel + hold + 0.8;
        const t = (clock + k * 0.45) % period;
        const dot = dots[k];
        if (t > travel + hold) { dot.style.opacity = 0; return; }
        dot.classList.toggle('fail', t > travel);
        const pt = p.getPointAtLength(lens[k] * stop * Math.min(1, t / travel));
        dot.setAttribute('cx', pt.x);
        dot.setAttribute('cy', pt.y);
        dot.style.opacity = 1;
      });
      if (running) raf = requestAnimationFrame(frame);
    }
    function start() { running = true; last = performance.now(); raf = requestAnimationFrame(frame); if (btn) btn.textContent = '⏸ Pause'; }
    function stop() { running = false; cancelAnimationFrame(raf); if (btn) btn.textContent = '▶ Play'; }
    if (btn) btn.onclick = () => (running ? stop() : start());
    if (running) start(); else stop();
  }

  document.querySelectorAll('[data-stepper]').forEach(initStepper);
  document.querySelectorAll('[data-loop]').forEach(initLoop);
  // What-if: sliders feed formulas; outputs, bars, and the plot update live.
  document.querySelectorAll('[data-whatif]').forEach((root) => {
    const cfg = JSON.parse(root.querySelector('.wi-cfg').textContent);
    const ids = cfg.inputs.map((x) => x.id);
    const fns = cfg.outputs.map((o, k) => new Function(...ids, ...cfg.outputs.slice(0, k).map((p) => p.id), 'with (Math) { return (' + o.formula + '); }'));
    const evalAll = (vals) => { const outs = []; fns.forEach((fn) => outs.push(Number(fn(...vals, ...outs)))); return outs; };
    const fmt = (v, d) => (!Number.isFinite(v) ? '–' : v.toLocaleString('en-US', { maximumFractionDigits: d ?? (Math.abs(v) >= 100 ? 0 : 2) }));
    const sliders = [...root.querySelectorAll('input[type=range]')];
    const state = (o, v) => {
      if (o.warn === undefined && o.bad === undefined) return '';
      const higherWorse = o.bad === undefined || o.warn === undefined || o.bad >= o.warn;
      const hit = (t) => t !== undefined && (higherWorse ? v >= t : v <= t);
      return hit(o.bad) ? 'bad' : hit(o.warn) ? 'warn' : 'good';
    };
    const svg = root.querySelector('.wi-plot');
    function drawPlot(vals) {
      if (!svg || !cfg.plot) return;
      const xi = ids.indexOf(cfg.plot.x), yi = cfg.outputs.findIndex((o) => o.id === cfg.plot.y);
      const sl = sliders[xi], lo = +sl.min, hi = +sl.max, N = 60;
      const pts = [];
      for (let j = 0; j <= N; j++) { const v = vals.slice(); v[xi] = lo + ((hi - lo) * j) / N; pts.push([v[xi], evalAll(v)[yi]]); }
      const ys = pts.map((p) => p[1]).filter(Number.isFinite);
      const y0 = Math.min(0, ...ys), y1 = Math.max(...ys, 1e-9);
      const X = (x) => 50 + ((x - lo) / (hi - lo)) * 530, Y = (y) => 185 - ((y - y0) / (y1 - y0 || 1)) * 165;
      svg.querySelector('.wi-line').setAttribute('points', pts.filter((p) => Number.isFinite(p[1])).map((p) => X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1)).join(' '));
      const cur = evalAll(vals)[yi];
      const pt = svg.querySelector('.wi-pt');
      pt.setAttribute('cx', X(vals[xi])); pt.setAttribute('cy', Y(cur));
      const o = cfg.outputs[yi], u = (t) => (t ? ' ' + t : '');
      svg.querySelector('.wi-axes').innerHTML =
        '<line x1="50" y1="185" x2="580" y2="185"/><line x1="50" y1="20" x2="50" y2="185"/>' +
        '<text x="50" y="202" text-anchor="middle">' + fmt(lo) + '</text><text x="580" y="202" text-anchor="middle">' + fmt(hi) + u(cfg.inputs[xi].unit) + '</text>' +
        '<text x="44" y="185" text-anchor="end" dominant-baseline="central">' + fmt(y0, 0) + '</text><text x="44" y="20" text-anchor="end" dominant-baseline="central">' + fmt(y1, 0) + u(o.unit) + '</text>';
    }
    function update() {
      const vals = sliders.map((s) => +s.value);
      vals.forEach((v, i) => { root.querySelector('[data-iv="' + i + '"]').textContent = fmt(v) + (cfg.inputs[i].unit ? ' ' + cfg.inputs[i].unit : ''); });
      evalAll(vals).forEach((v, k) => {
        const o = cfg.outputs[k];
        root.querySelector('[data-ov="' + k + '"]').textContent = fmt(v, o.decimals) + (o.unit ? ' ' + o.unit : '');
        root.querySelector('[data-ob="' + k + '"]').style.width = Math.max(0, Math.min(100, (Math.abs(v) / o.max) * 100)) + '%';
        root.querySelector('[data-o="' + k + '"]').dataset.state = state(o, v);
      });
      drawPlot(vals);
    }
    sliders.forEach((s) => s.addEventListener('input', update));
    update();
  });

  // Schedules: "Play day/week" sweeps a time cursor; runs light up while the cursor is inside them.
  document.querySelectorAll('[data-sched]').forEach((root) => {
    const cur = root.querySelector('.sc-cursor'), lab = cur.querySelector('span');
    const runs = [...root.querySelectorAll('.sc-run')];
    const span = +root.dataset.span, week = root.dataset.week === '1';
    const btn = root.querySelector('[data-act="play"]');
    const DUR = week ? 14000 : 10000, days = (root.dataset.days || 'Mon,Tue,Wed,Thu,Fri,Sat,Sun').split(',');
    const p2 = (n) => String(n).padStart(2, '0');
    let raf = 0, t0 = 0, running = false;
    const label = (f) => { const m = Math.min(span - 1, Math.floor(f * span)); return (week ? days[Math.floor(m / 1440)] + ' ' : '') + p2(Math.floor((m % 1440) / 60)) + ':' + p2(m % 60); };
    function frame(now) {
      const f = Math.min(1, (now - t0) / DUR);
      cur.style.left = f * 100 + '%';
      cur.style.opacity = 1;
      lab.textContent = label(f);
      runs.forEach((r) => r.classList.toggle('on', f >= +r.dataset.a && f <= Math.max(+r.dataset.b, +r.dataset.a + 0.004)));
      if (f < 1 && running) raf = requestAnimationFrame(frame); else stop();
    }
    function start() { running = true; t0 = performance.now(); btn.textContent = '⏸ Stop'; raf = requestAnimationFrame(frame); }
    function stop() { running = false; cancelAnimationFrame(raf); btn.textContent = '▶ Play ' + (week ? 'week' : 'day'); }
    btn.onclick = () => (running ? stop() : start());
  });

  // Timing charts: bars grow in time order; Replay restarts the animation.
  document.querySelectorAll('[data-gantt]').forEach((g) => {
    const run = () => { g.classList.remove('play'); void g.offsetWidth; g.classList.add('play'); };
    const btn = g.querySelector('[data-act="replay"]');
    if (btn) btn.onclick = run;
    if (!reduce) run();
  });
})();
