// Home page: pictures that dissolve into small, twinkling pixels and back.
// Each picture is sampled into a grid of square dots in its own colours (denser where it's darker);
// the dots appear in a scattered order as the picture fades, then keep shimmering while they're up.
// The lipstick does this on a slow loop; each project cover does it while you hover it.
(function () {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
  const smooth = (x) => x * x * (3 - 2 * x);

  function field(img, canvas, cell) {
    const g = canvas.getContext('2d');
    let cells = [], w = 0, h = 0, dpr = 1;
    function build() {
      if (!img.naturalWidth) return false;
      w = canvas.clientWidth; h = canvas.clientHeight; dpr = Math.min(2, window.devicePixelRatio || 1);
      if (!w || !h) return false;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      const cols = Math.floor(w / cell), rows = Math.floor(h / cell);
      const s = document.createElement('canvas'); s.width = cols; s.height = rows;
      const sg = s.getContext('2d'); sg.drawImage(img, 0, 0, cols, rows);
      const d = sg.getImageData(0, 0, cols, rows).data;
      cells = [];
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        const k = (y * cols + x) * 4;
        if (d[k + 3] < 110) continue;                      // transparent (the lipstick is a cut-out)
        const R = d[k], G = d[k + 1], B = d[k + 2];
        const lum = (0.299 * R + 0.587 * G + 0.114 * B) / 255, grey = lum * 255;
        // a little more saturated than the original, so the colours stay vivid as dots
        const sat = (v) => Math.max(0, Math.min(255, grey + (v - grey) * 1.3)) | 0;
        cells.push({
          x: x * cell, y: y * cell, b: BAYER[(y % 4) * 4 + (x % 4)],
          dark: Math.min(1, 0.32 + (1 - lum) * 1.0),
          col: `rgb(${sat(R)},${sat(G)},${sat(B)})`,
          order: Math.random(), phase: Math.random() * Math.PI * 2,
        });
      }
      return true;
    }
    // m: how far the picture has dissolved (0..1); t: time in seconds, for the shimmer
    function draw(m, t) {
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      img.style.opacity = String(1 - smooth(Math.min(1, m * 1.15)));
      if (m <= 0) return;
      const size = cell - 1;
      for (const c of cells) {
        if (c.order > m * 1.25) continue;                  // dots arrive in a scattered order
        const thr = c.b * 0.95 + (reduce ? 0 : 0.2 * Math.sin(t * 2.6 + c.phase));
        if (c.dark < thr) continue;
        g.fillStyle = c.col; g.fillRect(c.x, c.y, size, size);
      }
    }
    return { build, draw, ready: () => cells.length > 0 };
  }

  // ---- the lipstick: hold the painting, dissolve to pixels, shimmer, dissolve back
  const lip = document.querySelector('.lip-stack');
  const lipImg = lip && lip.querySelector('.lip-base');
  const lipCanvas = lip && lip.querySelector('.lip-px');
  if (lipImg && lipCanvas && !reduce) {
    const f = field(lipImg, lipCanvas, 4);
    const CYCLE = 13, IN = [3.5, 5.2], OUT = [9.2, 10.9];
    let visible = true, raf = 0;
    const level = (s) => (s < IN[0] ? 0 : s < IN[1] ? (s - IN[0]) / (IN[1] - IN[0]) : s < OUT[0] ? 1 : s < OUT[1] ? 1 - (s - OUT[0]) / (OUT[1] - OUT[0]) : 0);
    const tick = (now) => {
      raf = 0;
      if (!visible || document.hidden) return;
      if (!f.ready() && !f.build()) { raf = requestAnimationFrame(tick); return; }
      const t = now / 1000;
      f.draw(level(t % CYCLE), t);
      raf = requestAnimationFrame(tick);
    };
    const start = () => { if (!raf) raf = requestAnimationFrame(tick); };
    if ('IntersectionObserver' in window) new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) start(); }).observe(lip);
    document.addEventListener('visibilitychange', start);
    addEventListener('resize', () => f.build());
    if (lipImg.complete) start(); else lipImg.addEventListener('load', start, { once: true });
  }

  // ---- project covers: dissolve into pixels on hover, back on leave
  document.querySelectorAll('.project-card .thumb .photo').forEach((photo) => {
    const img = photo.querySelector(':scope > img');
    if (!img) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'photo-px'; canvas.setAttribute('aria-hidden', 'true');
    img.after(canvas);
    const f = field(img, canvas, 4);
    const card = photo.closest('.project-card');
    let m = 0, target = 0, raf = 0, last = 0;
    const tick = (now) => {
      raf = 0;
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
      m = target > m ? Math.min(1, m + dt / 0.55) : Math.max(0, m - dt / 0.45);
      f.draw(m, now / 1000);
      if (m > 0 || target > 0) raf = requestAnimationFrame(tick);
    };
    const go = (to) => {
      target = to;
      if (!f.ready() && !f.build()) return;
      if (reduce) { m = to; f.draw(m, 0); return; }
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
    };
    card.addEventListener('mouseenter', () => go(1));
    card.addEventListener('mouseleave', () => go(0));
    card.addEventListener('focus', () => go(1));
    card.addEventListener('blur', () => go(0));
    addEventListener('resize', () => { f.build(); f.draw(m, performance.now() / 1000); });
  });
})();
