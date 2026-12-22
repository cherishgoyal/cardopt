(() => {
  // Mobile menu
  const burger = document.querySelector('.burger');
  const menu = document.getElementById('menu');
  const setMenu = (open) => {
    menu.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  };
  burger.addEventListener('click', () => setMenu(!menu.classList.contains('is-open')));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const cl = (v) => Math.max(0, Math.min(1, v));
  const ss = (a, b, v) => { const x = cl((v - a) / (b - a)); return x * x * (3 - 2 * x); };
  const lerp = (a, b, t) => a + (b - a) * t;

  // Top scroll progress bar
  const progressBar = document.querySelector('.scroll-progress i');
  const updateProgress = () => {
    if (!progressBar) return;
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    progressBar.style.transform = `scaleX(${cl(scrollY / max).toFixed(4)})`;
  };
  addEventListener('scroll', updateProgress, { passive: true });
  addEventListener('resize', updateProgress);
  updateProgress();

  // Preload uploaded card images and bg-note.jpg for Canvas sequences
  const loadAsset = (src) => {
    const asset = { img: new Image(), ok: false };
    asset.img.onload = () => { asset.ok = true; dispatchEvent(new Event('resize')); };
    asset.img.src = src;
    return asset;
  };
  const cardMain = loadAsset('card.png');
  const cardBoss = loadAsset('card-boss.png');
  const cardPsycho = loadAsset('card-psycho.png');
  const cardBotanical = loadAsset('card-botanical.png');
  const cardCenturion = loadAsset('card-centurion.png');
  const cardGold = loadAsset('card-gold.png');
  const cardFloral = loadAsset('card-floral.png');
  const cardMint = loadAsset('card-mint.png');
  const cardDragon = loadAsset('dragon-card.png?v=19');
  const cursorDragon = loadAsset('dragon-cursor.png?v=23');
  const dragonBg = loadAsset('dragon-bg.jpg');
  const noteAsset = loadAsset('bg-note.jpg');
  const walletBg = loadAsset('wallet-bg.jpg?v=31');
  const walletLip = loadAsset('wallet-lip.png?v=31');
  const mtCover = loadAsset('money-talks-cover.jpg?v=30');
  const mtBill = loadAsset('money-talks-bill.png?v=30');

  // Opening Dragon Card Fire Reveal — burns through the obsidian stage to unveil the site
  (() => {
    const intro = document.querySelector('.dragon-intro');
    const canvas = intro && intro.querySelector('.fire-canvas');
    if (!intro || !canvas) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    if (reduced.matches || scrollY > 12 || location.hash) {
      intro.classList.add('is-done');
      return;
    }

    const ctx = canvas.getContext('2d');
    const curtain = document.createElement('canvas');
    const cctx = curtain.getContext('2d');
    const cl = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
    const ss = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t); };

    let W = innerWidth, H = innerHeight, dpr = Math.min(devicePixelRatio || 1, 1.5);
    const resize = () => {
      W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 1.5);
      canvas.width = curtain.width = Math.round(W * dpr);
      canvas.height = curtain.height = Math.round(H * dpr);
    };
    resize();

    // Multi-octave organic burn perimeter noise
    const SEG = 180;
    const rimRadius = (angle, baseR, t, surge) => {
      const f1 = Math.sin(angle * 3 + t * 1.4) * 0.14;
      const f2 = Math.cos(angle * 6 - t * 2.3) * 0.085;
      const f3 = Math.sin(angle * 11 + t * 3.6) * 0.042;
      const f4 = Math.cos(angle * 19 - t * 5.2) * (0.018 + surge * 0.012);
      const jetBias = Math.max(0, Math.cos(angle - 2.65)) * 0.16 * (1 - cl(baseR / (Math.max(W, H) * 0.45)));
      return Math.max(0, baseR * (1 + f1 + f2 + f3 + f4 + jetBias));
    };

    const traceOrganic = (g, pts) => {
      const n = pts.length;
      g.beginPath();
      const mx0 = (pts[n - 1][0] + pts[0][0]) * 0.5;
      const my0 = (pts[n - 1][1] + pts[0][1]) * 0.5;
      g.moveTo(mx0, my0);
      for (let i = 0; i < n; i++) {
        const p0 = pts[i];
        const p1 = pts[(i + 1) % n];
        g.quadraticCurveTo(p0[0], p0[1], (p0[0] + p1[0]) * 0.5, (p0[1] + p1[1]) * 0.5);
      }
      g.closePath();
    };

    const roundRectPath = (g, x, y, w, h, r) => {
      const rad = Math.min(r, w * 0.5, h * 0.5);
      g.beginPath();
      g.moveTo(x + rad, y);
      g.lineTo(x + w - rad, y);
      g.quadraticCurveTo(x + w, y, x + w, y + rad);
      g.lineTo(x + w, y + h - rad);
      g.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
      g.lineTo(x + rad, y + h);
      g.quadraticCurveTo(x, y + h, x, y + h - rad);
      g.lineTo(x, y + rad);
      g.quadraticCurveTo(x, y, x + rad, y);
      g.closePath();
    };

    const isAlive = (px, py, impactX, impactY, baseHoleR, t, surge, margin) => {
      if (baseHoleR <= 1) return 1;
      const dist = Math.hypot(px - impactX, py - impactY);
      const ang = Math.atan2(py - impactY, px - impactX);
      const rim = rimRadius(ang, baseHoleR, t, surge);
      return cl((dist - rim - margin * 0.25) / Math.max(1, margin), 0, 1);
    };

    // Draw tapered wavy flame tongue between (x0,y0) and (x1,y1) without round-cap artifacts
    const drawFlameTongue = (g, x0, y0, x1, y1, w0, wMid, liftY, waveAmp, seed, alpha, hotCore = false) => {
      if (alpha <= 0.01) return;
      const dx = x1 - x0;
      const dy = y1 - y0;
      const len = Math.hypot(dx, dy);
      if (len < 2) return;
      const ux = dx / len;
      const uy = dy / len;
      const nx = -uy;
      const ny = ux;
      const steps = 11;
      const leftPts = [];
      const rightPts = [];

      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const flutter = Math.sin(t * 7.5 - animTime * 22 + seed) * waveAmp * Math.pow(t, 0.85);
        const swell = Math.sin(t * Math.PI);
        const halfW = (w0 * Math.pow(1 - t, 1.15) + wMid * Math.pow(swell, 0.72)) * (t > 0.86 ? (1 - t) / 0.14 : 1);
        const bx = x0 + dx * t + nx * flutter;
        const by = y0 + dy * t + ny * flutter + liftY * t * t;
        leftPts.push([bx + nx * halfW, by + ny * halfW]);
        rightPts.push([bx - nx * halfW, by - ny * halfW]);
      }

      g.save();
      g.globalCompositeOperation = 'lighter';
      g.beginPath();
      g.moveTo(leftPts[0][0], leftPts[0][1]);
      for (let i = 1; i < leftPts.length; i++) g.lineTo(leftPts[i][0], leftPts[i][1]);
      for (let i = rightPts.length - 1; i >= 0; i--) g.lineTo(rightPts[i][0], rightPts[i][1]);
      g.closePath();

      const grad = g.createLinearGradient(x0, y0, x1, y1 + liftY);
      if (hotCore) {
        grad.addColorStop(0, `rgba(255, 250, 224, ${(0.88 * alpha).toFixed(3)})`);
        grad.addColorStop(0.45, `rgba(255, 206, 92, ${(0.72 * alpha).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(255, 110, 12, 0)');
      } else {
        grad.addColorStop(0, `rgba(255, 215, 108, ${(0.65 * alpha).toFixed(3)})`);
        grad.addColorStop(0.32, `rgba(255, 118, 22, ${(0.74 * alpha).toFixed(3)})`);
        grad.addColorStop(0.74, `rgba(210, 38, 4, ${(0.42 * alpha).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(130, 10, 0, 0)');
      }
      g.fillStyle = grad;
      g.fill();
      g.restore();
    };

    const plumes = [];
    const sparks = [];
    const spawnPlume = (x, y, vx, vy, size, life, hot = 1) => {
      if (plumes.length > 320) plumes.shift();
      plumes.push({ x, y, vx, vy, size, age: 0, life, hot, seed: Math.random() * 10 });
    };
    const spawnSpark = (x, y, vx, vy, life) => {
      if (sparks.length > 300) sparks.shift();
      sparks.push({ x, y, px: x, py: y, vx, vy, age: 0, life });
    };

    let progress = 0;
    let scrollSurge = 0;
    let scrollTarget = 0;
    let animTime = 0;
    let done = false;
    let rafId = 0;
    let prevTs = performance.now();
    let touchY = 0;
    let ptrX = 0.5, ptrY = 0.5, smPtrX = 0.5, smPtrY = 0.5;

    const onPointerMove = (e) => {
      if (done) return;
      ptrX = cl(e.clientX / Math.max(1, W));
      ptrY = cl(e.clientY / Math.max(1, H));
    };
    const onWheel = (e) => {
      if (done) return;
      e.preventDefault();
      const dy = e.deltaY;
      scrollTarget = cl(scrollTarget + dy * 0.0009, 0.04, 1.02);
      scrollSurge = cl(scrollSurge + Math.abs(dy) * 0.0045, 0, 1.6);
      if (scrollTarget >= 0.99) progress = Math.max(progress, 0.99);
    };
    const onTouchStart = (e) => {
      if (e.touches[0]) touchY = e.touches[0].clientY;
    };
    const onTouchMove = (e) => {
      if (done || !e.touches[0]) return;
      e.preventDefault();
      const y = e.touches[0].clientY;
      const dy = (touchY - y) * 1.4;
      touchY = y;
      scrollTarget = cl(scrollTarget + dy * 0.0014, 0.04, 1.02);
      scrollSurge = cl(scrollSurge + Math.abs(dy) * 0.005, 0, 1.6);
    };
    const onKeyDown = (e) => {
      if (done) return;
      if (e.key === ' ' || e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault();
        scrollTarget = cl(scrollTarget + 0.15, 0.04, 1.02);
        scrollSurge = cl(scrollSurge + 0.8, 0, 1.6);
      }
    };

    addEventListener('resize', resize);
    addEventListener('pointermove', onPointerMove, { passive: true });
    addEventListener('wheel', onWheel, { passive: false });
    addEventListener('touchstart', onTouchStart, { passive: true });
    addEventListener('touchmove', onTouchMove, { passive: false });
    addEventListener('keydown', onKeyDown);

    const finishIntro = () => {
      if (done) return;
      done = true;
      intro.classList.add('is-done');
      removeEventListener('pointermove', onPointerMove);
      removeEventListener('wheel', onWheel);
      removeEventListener('touchstart', onTouchStart);
      removeEventListener('touchmove', onTouchMove);
      removeEventListener('keydown', onKeyDown);
      setTimeout(() => {
        cancelAnimationFrame(rafId);
        removeEventListener('resize', resize);
      }, 650);
    };

    const drawDragonEyeFlare = (g, ex, ey, power, scale) => {
      if (power <= 0.01) return;
      g.save();
      g.globalCompositeOperation = 'lighter';
      const r = scale * (19 + power * 24);
      const rad = g.createRadialGradient(ex, ey, 0, ex, ey, r);
      rad.addColorStop(0, `rgba(255, 248, 212, ${(0.92 * power).toFixed(3)})`);
      rad.addColorStop(0.24, `rgba(255, 184, 54, ${(0.78 * power).toFixed(3)})`);
      rad.addColorStop(0.56, `rgba(255, 86, 8, ${(0.34 * power).toFixed(3)})`);
      rad.addColorStop(1, 'rgba(255, 48, 0, 0)');
      g.fillStyle = rad;
      g.beginPath(); g.arc(ex, ey, r, 0, Math.PI * 2); g.fill();

      // Razor golden-amber brow glint streak
      g.fillStyle = `rgba(255, 226, 148, ${(0.52 * power).toFixed(3)})`;
      g.beginPath();
      g.ellipse(ex, ey, r * 0.92, Math.max(1, scale * 1.75), -0.14, 0, Math.PI * 2);
      g.fill();
      g.restore();
    };

    const step = (ts) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - prevTs) / 1000));
      prevTs = ts;
      animTime += dt;
      smPtrX += (ptrX - smPtrX) * Math.min(1, dt * 6);
      smPtrY += (ptrY - smPtrY) * Math.min(1, dt * 6);

      // Autoplay once the dragon artwork and backdrop are ready, combinable with scroll wheel impulses
      if (!done && cardDragon.ok && dragonBg.ok) {
        const autoRate = progress < 0.2 ? 0.24 : progress < 0.65 ? 0.22 : 0.27;
        scrollTarget = cl(scrollTarget + autoRate * dt, 0, 1.05);
        progress += (scrollTarget - progress) * Math.min(1, dt * 8.5);
        scrollSurge = Math.max(0, scrollSurge - dt * 2.4);
      }

      const p = cl(progress);
      if (p >= 0.985 && !done) finishIntro();

      // Compute layout geometry dynamically from the upgraded 1248x832 Dragon Card
      const cardAspect = (cardDragon.ok && cardDragon.img.naturalWidth)
        ? cardDragon.img.naturalWidth / cardDragon.img.naturalHeight
        : (1248 / 832);
      const baseW = Math.min(W * 0.65, H * 0.78 * cardAspect, 720);
      const breathe = 1 + 0.06 * ss(0.05, 0.9, p) + scrollSurge * 0.015;
      const cardW = baseW * breathe;
      const cardH = cardW / cardAspect;

      // Fire intensity curves: eyes and tail blaze immediately on load, mouth jet roars shortly after
      const eyePower = (0.48 + 0.52 * ss(0.0, 0.16, p)) * (1 - ss(0.75, 0.96, p)) * (0.88 + 0.12 * Math.sin(animTime * 11));
      const tailPower = (0.72 + 0.45 * ss(0.0, 0.22, p) + scrollSurge * 0.25) * (1 - ss(0.84, 0.99, p));
      const jetPower = ss(0.11, 0.26, p) * (1 - ss(0.84, 0.99, p));
      const shake = (jetPower * 1.5 + scrollSurge * 2.0) * (1 - ss(0.75, 0.98, p));
      const jx = Math.sin(animTime * 47) * shake + (smPtrX - 0.5) * -10 * (1 - p * 0.7);
      const jy = Math.cos(animTime * 53) * shake * 0.75 + (smPtrY - 0.5) * -7 * (1 - p * 0.7);

      const cx = W * 0.5 + jx;
      const cy = H * 0.5 + jy;
      const cardX = cx - cardW * 0.5;
      const cardY = cy - cardH * 0.5;
      const uiScale = cardW / 700;

      // Calibrated anatomical anchors on the 1248x832 high-detail Dragon Card
      const ptOnCard = (nx, ny) => [cardX + cardW * nx, cardY + cardH * ny];
      const [eyeLX, eyeLY] = ptOnCard(0.340, 0.312);
      const [eyeRX, eyeRY] = ptOnCard(0.386, 0.313);
      const [nostrilLX, nostrilLY] = ptOnCard(0.301, 0.382);
      const [nostrilRX, nostrilRY] = ptOnCard(0.321, 0.380);
      const [throatX, throatY] = ptOnCard(0.348, 0.436);   // Deep inside glowing throat
      const [mawX, mawY] = ptOnCard(0.314, 0.464);         // Exit between fangs
      const [tailBaseX, tailBaseY] = ptOnCard(0.875, 0.878);
      const [tailTipX, tailTipY] = ptOnCard(0.946, 0.822);
      const [tailUpX, tailUpY] = ptOnCard(0.936, 0.782);
      const [tailLowX, tailLowY] = ptOnCard(0.962, 0.858);

      // Burn epicenter: anchored lower-left where the roaring dragon jet strikes cleanly, then centers
      const maxDiag = Math.hypot(W, H) * 0.94;
      const burnT = ss(0.30, 0.97, p);
      const baseHoleR = burnT <= 0 ? 0 : Math.pow(burnT, 1.6) * maxDiag;
      const impShift = ss(0.36, 0.88, burnT);
      const impactX = (cardX + cardW * (0.195 + 0.305 * impShift)) + Math.sin(animTime * 5) * 3 * jetPower;
      const impactY = (cardY + cardH * (0.615 - 0.115 * impShift)) + Math.cos(animTime * 6) * 2.5 * jetPower;

      // Per-feature survival relative to organic burn rim so severed features never float over the revealed site
      const jawAlive = isAlive(throatX, throatY, impactX, impactY, baseHoleR, animTime, scrollSurge, 34 * uiScale);
      const eyeAlive = isAlive(eyeRX, eyeRY, impactX, impactY, baseHoleR, animTime, scrollSurge, 30 * uiScale);
      const tailAlive = isAlive(tailTipX, tailTipY, impactX, impactY, baseHoleR, animTime, scrollSurge, 36 * uiScale);

      // Emit fiery cinder wisps from nostrils during early power-up & roar
      if (!done && jawAlive > 0.25 && Math.random() < 0.55) {
        for (const [nx, ny] of [[nostrilLX, nostrilLY], [nostrilRX, nostrilRY]]) {
          if (Math.random() < 0.55) {
            spawnPlume(nx, ny, (-55 - Math.random() * 45) * uiScale, (-30 - Math.random() * 55) * uiScale, (4 + Math.random() * 5) * uiScale, 0.26 + Math.random() * 0.16, 0.65);
          }
        }
      }

      // Emit blazing tail fire plumes and soaring golden sparks off the barbed tail fan
      if (!done && tailPower * tailAlive > 0.04) {
        const tCount = Math.max(1, Math.round((2.5 + scrollSurge * 3.5) * tailPower * tailAlive));
        const breezeX = (smPtrX - 0.5) * 45 * uiScale;
        for (let i = 0; i < tCount; i++) {
          const blend = Math.random();
          const sx = tailBaseX + (tailTipX - tailBaseX) * (0.45 + blend * 0.62) + (Math.random() - 0.5) * 14 * uiScale;
          const sy = tailBaseY + (tailTipY - tailBaseY) * (0.45 + blend * 0.62) + (Math.random() - 0.5) * 14 * uiScale;
          const tAng = -0.68 + (Math.random() - 0.5) * 0.55; // upward-right whipping along tail barbs
          const tSpd = (120 + Math.random() * 140 + scrollSurge * 120) * uiScale;
          spawnPlume(
            sx, sy,
            Math.cos(tAng) * tSpd + breezeX,
            Math.sin(tAng) * tSpd - 35 * uiScale,
            (8 + Math.random() * 11) * uiScale,
            0.28 + Math.random() * 0.26,
            0.95 * tailAlive
          );
          if (Math.random() < 0.72) {
            const spAng = -0.82 + (Math.random() - 0.5) * 0.75;
            const spSpd = (160 + Math.random() * 210 + scrollSurge * 150) * uiScale;
            spawnSpark(sx, sy, Math.cos(spAng) * spSpd + breezeX, Math.sin(spAng) * spSpd - 55 * uiScale, 0.36 + Math.random() * 0.45);
          }
        }
      }

      // Emit volumetric fire particles & sparks from dragon's open mouth ONLY while jaws remain intact
      if (!done && jetPower * jawAlive > 0.03) {
        const count = Math.max(1, Math.round((3 + scrollSurge * 5) * jetPower * jawAlive));
        const aimAngle = Math.atan2(impactY - throatY, impactX - throatX);
        const speedBase = (280 + scrollSurge * 360) * uiScale;
        for (let i = 0; i < count; i++) {
          const spread = (Math.random() - 0.5) * 0.38;
          const ang = aimAngle + spread;
          const spd = speedBase * (0.68 + Math.random() * 0.72);
          spawnPlume(
            mawX + (Math.random() - 0.5) * 6 * uiScale,
            mawY + (Math.random() - 0.5) * 6 * uiScale,
            Math.cos(ang) * spd,
            Math.sin(ang) * spd,
            (10 + Math.random() * 13) * uiScale,
            0.30 + Math.random() * 0.30,
            jawAlive
          );
          if (Math.random() < 0.78) {
            const sAng = aimAngle + (Math.random() - 0.5) * 0.72;
            const sSpd = speedBase * (1.1 + Math.random() * 1.1);
            spawnSpark(mawX, mawY, Math.cos(sAng) * sSpd, Math.sin(sAng) * sSpd, 0.35 + Math.random() * 0.45);
          }
        }
      }

      // Emit flames and embers strictly along the jagged charred rim
      if (baseHoleR > 6 && baseHoleR < maxDiag * 0.90) {
        const rimSparks = 6 + Math.round(scrollSurge * 6);
        for (let i = 0; i < rimSparks; i++) {
          const a = Math.random() * Math.PI * 2;
          const rr = rimRadius(a, baseHoleR, animTime, scrollSurge);
          const sx = impactX + Math.cos(a) * rr;
          const sy = impactY + Math.sin(a) * rr;
          if (sx < -60 || sx > W + 60 || sy < -60 || sy > H + 60) continue;
          spawnPlume(
            sx, sy,
            Math.cos(a) * (35 + Math.random() * 55),
            -60 - Math.random() * 115,
            (9 + Math.random() * 16) * uiScale,
            0.26 + Math.random() * 0.30,
            0.72
          );
          if (Math.random() < 0.7) {
            spawnSpark(
              sx, sy,
              Math.cos(a) * (65 + Math.random() * 145) + (Math.random() - 0.5) * 75,
              -95 - Math.random() * 185,
              0.42 + Math.random() * 0.55
            );
          }
        }
      }

      // Advance particle physics
      for (let i = plumes.length - 1; i >= 0; i--) {
        const pt = plumes[i];
        pt.age += dt;
        if (pt.age >= pt.life) { plumes.splice(i, 1); continue; }
        pt.vx *= Math.pow(0.45, dt);
        pt.vy = pt.vy * Math.pow(0.55, dt) - (135 + scrollSurge * 120) * dt;
        pt.x += pt.vx * dt + Math.sin(animTime * 9 + pt.seed) * 28 * dt;
        pt.y += pt.vy * dt;
        pt.size += (42 + scrollSurge * 28) * uiScale * dt;
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.age += dt;
        if (sp.age >= sp.life) { sparks.splice(i, 1); continue; }
        sp.px = sp.x; sp.py = sp.y;
        sp.vx *= Math.pow(0.65, dt);
        sp.vy -= 140 * dt;
        sp.x += sp.vx * dt + Math.sin(animTime * 14 + i) * 35 * dt;
        sp.y += sp.vy * dt;
      }

      // 1. Render offscreen Gold-Marble Dollar Stage + Dragon Card + Metallic Sheen + Charring
      cctx.save();
      cctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cctx.globalCompositeOperation = 'source-over';
      cctx.clearRect(0, 0, W, H);

      cctx.fillStyle = '#050505';
      cctx.fillRect(0, 0, W, H);

      if (dragonBg.ok) {
        const iw = dragonBg.img.naturalWidth || 1600;
        const ih = dragonBg.img.naturalHeight || 1000;
        const s = Math.max(W / iw, H / ih);
        const dw = iw * s;
        const dh = ih * s;
        cctx.save();
        cctx.globalAlpha = 0.90;
        cctx.drawImage(dragonBg.img, (W - dw) * 0.5, (H - dh) * 0.5, dw, dh);
        cctx.restore();
      }

      // Depth vignette + warm amber bounce behind dragon tail & fiery impact zone
      const bgGrad = cctx.createRadialGradient(impactX, impactY, 20, cx, cy, Math.max(W, H) * 0.72);
      const glowAlpha = cl(jetPower * 0.28 + (baseHoleR > 0 ? 0.16 : 0) + scrollSurge * 0.1, 0, 0.45);
      bgGrad.addColorStop(0, `rgba(${Math.round(75 * glowAlpha)}, ${Math.round(28 * glowAlpha)}, 4, ${(0.20 + glowAlpha * 0.35).toFixed(3)})`);
      bgGrad.addColorStop(0.54, 'rgba(4, 4, 4, 0.28)');
      bgGrad.addColorStop(1, 'rgba(2, 2, 2, 0.78)');
      cctx.fillStyle = bgGrad;
      cctx.fillRect(0, 0, W, H);

      if (cardDragon.ok) {
        cctx.save();
        cctx.shadowColor = 'rgba(0, 0, 0, 0.88)';
        cctx.shadowBlur = 64 * uiScale;
        cctx.shadowOffsetY = 24 * uiScale;
        cctx.drawImage(cardDragon.img, cardX, cardY, cardW, cardH);
        cctx.restore();

        // Clipped metallic sheen sweep + warm furnace accents across dragon scales/spine/tail
        cctx.save();
        roundRectPath(cctx, cardX, cardY, cardW, cardH, 40 * cardW / 1248);
        cctx.clip();

        cctx.globalCompositeOperation = 'lighter';
        const sheenShift = ((animTime * 0.18 + (smPtrX - 0.5) * 0.45) % 1.8) - 0.4;
        const shX0 = cardX + cardW * sheenShift;
        const sheen = cctx.createLinearGradient(shX0 - cardW * 0.28, cardY, shX0 + cardW * 0.28, cardY + cardH);
        sheen.addColorStop(0, 'rgba(255, 224, 150, 0)');
        sheen.addColorStop(0.45, 'rgba(255, 232, 168, 0.05)');
        sheen.addColorStop(0.5, 'rgba(255, 245, 210, 0.11)');
        sheen.addColorStop(0.55, 'rgba(255, 232, 168, 0.05)');
        sheen.addColorStop(1, 'rgba(255, 224, 150, 0)');
        cctx.fillStyle = sheen;
        cctx.fillRect(cardX, cardY, cardW, cardH);

        // Internal magma pulse along open throat, dorsal spines, & curling tail spine
        const emberSites = [
          [0.348, 0.436, 30, 0.55], // inside open maw
          [0.500, 0.155, 24, 0.22], // upper neck crest
          [0.625, 0.220, 26, 0.20], // mid neck crest
          [0.635, 0.495, 28, 0.22], // shoulder gold plate
          [0.835, 0.885, 26, 0.35], // tail curl
          [0.915, 0.845, 38, 0.55], // tail fan wrist
        ];
        for (let i = 0; i < emberSites.length; i++) {
          const [ex, ey, er, wt] = emberSites[i];
          const [px, py] = ptOnCard(ex, ey);
          const pulse = 0.72 + 0.28 * Math.sin(animTime * 7.5 + i * 1.4);
          const pow = (i >= 4 ? tailPower : Math.max(0.35, jetPower + tailPower * 0.35)) * wt * pulse;
          const rg = cctx.createRadialGradient(px, py, 0, px, py, er * uiScale);
          rg.addColorStop(0, `rgba(255, 196, 72, ${(0.58 * pow).toFixed(3)})`);
          rg.addColorStop(0.5, `rgba(255, 84, 8, ${(0.30 * pow).toFixed(3)})`);
          rg.addColorStop(1, 'rgba(200, 30, 0, 0)');
          cctx.fillStyle = rg;
          cctx.beginPath(); cctx.arc(px, py, er * uiScale, 0, Math.PI * 2); cctx.fill();
        }

        // Organic grazing scorch + warm firelight splash (NO circular bullseye!)
        const preHeat = ss(0.14, 0.34, p) * (1 - ss(0.40, 0.62, p));
        if (preHeat > 0.01) {
          cctx.globalCompositeOperation = 'source-over';
          const charR = 90 * uiScale * (0.4 + 0.6 * preHeat);
          const charG = cctx.createRadialGradient(impactX, impactY, 4, impactX, impactY, charR);
          charG.addColorStop(0, `rgba(14, 5, 2, ${(0.52 * preHeat).toFixed(3)})`);
          charG.addColorStop(0.45, `rgba(42, 12, 3, ${(0.34 * preHeat).toFixed(3)})`);
          charG.addColorStop(1, 'rgba(0, 0, 0, 0)');
          cctx.fillStyle = charG;
          cctx.beginPath(); cctx.arc(impactX, impactY, charR, 0, Math.PI * 2); cctx.fill();

          cctx.globalCompositeOperation = 'lighter';
          const splash = cctx.createRadialGradient(impactX, impactY, 0, impactX, impactY, 105 * uiScale);
          splash.addColorStop(0, `rgba(255, 148, 36, ${(0.42 * preHeat).toFixed(3)})`);
          splash.addColorStop(0.5, `rgba(220, 62, 6, ${(0.22 * preHeat).toFixed(3)})`);
          splash.addColorStop(1, 'rgba(180, 20, 0, 0)');
          cctx.fillStyle = splash;
          cctx.beginPath(); cctx.arc(impactX, impactY, 105 * uiScale, 0, Math.PI * 2); cctx.fill();
        }

        cctx.restore();
      }

      // Compute smooth organic burn perimeter vertices once per frame
      const poly = [];
      if (baseHoleR > 1) {
        for (let i = 0; i < SEG; i++) {
          const ang = (i / SEG) * Math.PI * 2;
          const r = rimRadius(ang, baseHoleR, animTime, scrollSurge);
          poly.push([impactX + Math.cos(ang) * r, impactY + Math.sin(ang) * r]);
        }

        // Bake charred black carbon crust + warm heat sear directly onto outer intact surface
        cctx.save();
        traceOrganic(cctx, poly);
        cctx.lineJoin = 'round';
        cctx.shadowColor = 'rgba(0, 0, 0, 0.96)';
        cctx.shadowBlur = 20 * uiScale;
        cctx.lineWidth = (46 + scrollSurge * 12) * uiScale;
        cctx.strokeStyle = 'rgba(3, 1, 1, 0.92)';
        cctx.stroke();

        cctx.shadowBlur = 8 * uiScale;
        cctx.shadowColor = 'rgba(180, 40, 2, 0.6)';
        cctx.lineWidth = (22 + scrollSurge * 6) * uiScale;
        cctx.strokeStyle = 'rgba(120, 28, 3, 0.58)';
        cctx.stroke();
        cctx.restore();

        // Punch transparent organic opening through BOTH the dragon card and studio curtain
        cctx.globalCompositeOperation = 'destination-out';
        cctx.fillStyle = '#000';
        traceOrganic(cctx, poly);
        cctx.fill();
      }
      cctx.restore();

      // 2. Blit curtain with transparent opening onto main fireCanvas (live Hero shines beneath)
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(curtain, 0, 0, W, H);

      // Dragon glowing eyes (vanish cleanly as the burn reaches the head)
      if (cardDragon.ok && eyeAlive > 0.02) {
        drawDragonEyeFlare(ctx, eyeLX, eyeLY, eyePower * eyeAlive * 0.72, uiScale);
        drawDragonEyeFlare(ctx, eyeRX, eyeRY, eyePower * eyeAlive, uiScale);
      }

      // 2b. BLAZING DRAGON TAIL FIRE — fiery flame whip + ember plumes from barbed tail fan!
      if (cardDragon.ok && tailPower * tailAlive > 0.03) {
        const tf = tailPower * tailAlive;
        const breeze = (smPtrX - 0.5) * 18 * uiScale;

        // Warm tail fire glow illuminating bottom-right stage behind tail barbs
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const tailGlow = ctx.createRadialGradient(tailTipX, tailTipY, 0, tailTipX, tailTipY, 92 * uiScale);
        tailGlow.addColorStop(0, `rgba(255, 198, 72, ${(0.45 * tf).toFixed(3)})`);
        tailGlow.addColorStop(0.42, `rgba(255, 86, 10, ${(0.28 * tf).toFixed(3)})`);
        tailGlow.addColorStop(1, 'rgba(180, 22, 0, 0)');
        ctx.fillStyle = tailGlow;
        ctx.beginPath(); ctx.arc(tailTipX, tailTipY, 92 * uiScale, 0, Math.PI * 2); ctx.fill();
        ctx.restore();

        // Three layered roaring tail flame tongues whipping off the center, upper, and lower tail barbs
        const tailReach = (74 + scrollSurge * 36) * uiScale * tf;
        drawFlameTongue(ctx, tailTipX - 6 * uiScale, tailTipY + 4 * uiScale, tailTipX + tailReach * 0.85 + breeze, tailTipY - tailReach * 0.78, 8 * uiScale, 20 * uiScale, -18 * uiScale, 11 * uiScale, 1.3, tf * 0.92, false);
        drawFlameTongue(ctx, tailTipX - 4 * uiScale, tailTipY + 2 * uiScale, tailTipX + tailReach * 0.62 + breeze * 0.7, tailTipY - tailReach * 0.58, 4 * uiScale, 10 * uiScale, -10 * uiScale, 6 * uiScale, 3.1, tf * 0.96, true);
        drawFlameTongue(ctx, tailUpX, tailUpY, tailUpX + tailReach * 0.64 + breeze * 0.8, tailUpY - tailReach * 0.90, 5 * uiScale, 14 * uiScale, -14 * uiScale, 9 * uiScale, 5.4, tf * 0.84, false);
        drawFlameTongue(ctx, tailLowX - 4 * uiScale, tailLowY, tailLowX + tailReach * 0.92 + breeze, tailLowY - tailReach * 0.42, 5 * uiScale, 13 * uiScale, -15 * uiScale, 8 * uiScale, 7.2, tf * 0.78, false);
      }

      // 2c. Delicate nostril fire wisps before/during breath surge
      if (cardDragon.ok && eyeAlive > 0.15) {
        const wispAlpha = (0.35 + 0.5 * jetPower) * eyeAlive;
        drawFlameTongue(ctx, nostrilLX, nostrilLY, nostrilLX - 26 * uiScale, nostrilLY - 16 * uiScale, 1.8 * uiScale, 4.5 * uiScale, -8 * uiScale, 4 * uiScale, 2.2, wispAlpha * 0.72, false);
        drawFlameTongue(ctx, nostrilRX, nostrilRY, nostrilRX - 22 * uiScale, nostrilRY - 19 * uiScale, 1.6 * uiScale, 4.0 * uiScale, -9 * uiScale, 3.5 * uiScale, 4.7, wispAlpha * 0.65, false);
      }

      // Soft ember aura + patchy flickering coals along the organic charred tear
      if (poly.length && baseHoleR < maxDiag * 0.96) {
        const rimAlpha = 1 - ss(0.88, 0.99, p);
        ctx.save();
        traceOrganic(ctx, poly);
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        ctx.globalCompositeOperation = 'lighter';
        ctx.shadowColor = 'rgba(255, 72, 4, 0.85)';
        ctx.shadowBlur = 18 * uiScale;
        ctx.lineWidth = (7 + scrollSurge * 5) * uiScale;
        ctx.strokeStyle = `rgba(220, 58, 6, ${(0.56 * rimAlpha).toFixed(3)})`;
        ctx.stroke();

        ctx.shadowBlur = 6 * uiScale;
        ctx.lineWidth = 1.6 * uiScale;
        ctx.strokeStyle = `rgba(255, 168, 44, ${(0.48 * rimAlpha).toFixed(3)})`;
        ctx.stroke();

        for (let i = 0; i < poly.length; i += 3) {
          const pulse = Math.sin(i * 4.3 + animTime * 6.5) * Math.cos(i * 1.9 - animTime * 4.1);
          if (pulse < 0.42) continue;
          const [px, py] = poly[i];
          if (px < -30 || px > W + 30 || py < -30 || py > H + 30) continue;
          const cr = (5 + pulse * 10) * uiScale;
          const cg = ctx.createRadialGradient(px, py, 0, px, py, cr);
          cg.addColorStop(0, `rgba(255, 245, 195, ${(0.75 * rimAlpha).toFixed(3)})`);
          cg.addColorStop(0.45, `rgba(255, 128, 18, ${(0.55 * rimAlpha).toFixed(3)})`);
          cg.addColorStop(1, 'rgba(255, 50, 0, 0)');
          ctx.fillStyle = cg;
          ctx.beginPath(); ctx.arc(px, py, cr, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }

      // 3. Volumetric roaring dragon flame jet from inside open throat (NO white dot cap!)
      if (jetPower * jawAlive > 0.04) {
        const jetOpacity = jetPower * jawAlive;
        const flareW = (24 + scrollSurge * 14) * uiScale;
        drawFlameTongue(ctx, throatX, throatY, impactX, impactY, 4.5 * uiScale, flareW * 1.15, -6 * uiScale, 9 * uiScale, 0.7, jetOpacity * 0.92, false);
        drawFlameTongue(ctx, throatX, throatY, impactX, impactY, 3.2 * uiScale, flareW * 0.72, 4 * uiScale, 7 * uiScale, 2.4, jetOpacity * 0.85, false);
        const coreEndX = throatX + (impactX - throatX) * 0.78;
        const coreEndY = throatY + (impactY - throatY) * 0.78;
        drawFlameTongue(ctx, throatX, throatY, coreEndX, coreEndY, 2.2 * uiScale, flareW * 0.38, -2 * uiScale, 4.5 * uiScale, 4.1, jetOpacity * 0.95, true);
      }

      // 4. Turbulent fire plumes (smoke wisps + luminous flame tongues, kept clear of the inner revealed card!)
      ctx.save();
      const safeClearR = jawAlive < 0.25 ? Math.max(0, baseHoleR - 24 * uiScale) : 0;
      for (let i = 0; i < plumes.length; i++) {
        const pt = plumes[i];
        const t = pt.age / pt.life;
        if (t < 0.45) continue;
        if (safeClearR > 0 && Math.hypot(pt.x - impactX, pt.y - impactY) < safeClearR * 0.85) continue;
        const smk = (1 - t) * 0.24;
        const g = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, pt.size * 1.15);
        g.addColorStop(0, `rgba(38, 18, 10, ${smk.toFixed(3)})`);
        g.addColorStop(1, 'rgba(10, 6, 5, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size * 1.15, 0, Math.PI * 2); ctx.fill();
      }

      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < plumes.length; i++) {
        const pt = plumes[i];
        const t = pt.age / pt.life;
        if (t > 0.78) continue;
        if (safeClearR > 0 && Math.hypot(pt.x - impactX, pt.y - impactY) < safeClearR * 0.85) continue;
        const a = Math.sin(Math.min(1, t / 0.78) * Math.PI) * 0.42 * pt.hot;
        const green = Math.round(235 - t * 185);
        const b = Math.round(Math.max(0, 175 - t * 340));
        const g = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, pt.size);
        g.addColorStop(0, `rgba(255, ${Math.min(255, green + 30)}, ${b}, ${(a * 1.05).toFixed(3)})`);
        g.addColorStop(0.45, `rgba(255, ${Math.max(40, green - 40)}, 8, ${(a * 0.65).toFixed(3)})`);
        g.addColorStop(1, 'rgba(200, 30, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
      }

      // 5. Flying cinder sparks
      ctx.lineCap = 'round';
      for (let i = 0; i < sparks.length; i++) {
        const sp = sparks[i];
        const t = sp.age / sp.life;
        const a = (1 - t) * 0.95;
        ctx.lineWidth = Math.max(1, (2.2 - t * 1.4) * uiScale);
        ctx.strokeStyle = t < 0.35
          ? `rgba(255, 244, 180, ${a.toFixed(3)})`
          : `rgba(255, 118, 22, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(sp.px, sp.py);
        ctx.lineTo(sp.x, sp.y);
        ctx.stroke();
      }
      ctx.restore();

      // Subtle scroll cue visible before ignition spreads
      if (!done && p < 0.36 && scrollSurge < 0.15) {
        const cueAlpha = (1 - ss(0.22, 0.36, p)) * ss(0.03, 0.12, p) * 0.72;
        ctx.save();
        ctx.fillStyle = `rgba(255, 242, 206, ${cueAlpha.toFixed(3)})`;
        ctx.font = `500 ${Math.round(11 * Math.max(0.85, uiScale))}px "DM Sans", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('SCROLL TO IGNITE', W * 0.5, H - 30);
        ctx.restore();
      }

      ctx.restore();

      if (!done || plumes.length || sparks.length) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
  })();

  // Dual-portrait realistic eye tracking (Escobar front <-> Bateman back)
  window.__heroYawRad = 0;
  const eyeFaces = [
    {
      name: 'boss',
      isFront: true,
      svg: document.querySelector('.char-eyes--boss'),
      eyes: [...document.querySelectorAll('.char-eye--boss')].map((el) => ({
        el, cx: +el.dataset.cx, cy: +el.dataset.cy, mx: +el.dataset.mx || 2.4, my: +el.dataset.my || 0.9,
        x: 0, y: 0, tx: 0, ty: 0,
      })),
    },
    {
      name: 'psycho',
      isFront: false,
      svg: document.querySelector('.char-eyes--psycho'),
      eyes: [...document.querySelectorAll('.char-eye--psycho')].map((el) => ({
        el, cx: +el.dataset.cx, cy: +el.dataset.cy, mx: +el.dataset.mx || 2.3, my: +el.dataset.my || 0.85,
        x: 0, y: 0, tx: 0, ty: 0,
      })),
    },
  ].filter((f) => f.svg && f.eyes.length);

  if (eyeFaces.length) {
    eyeFaces.forEach((f) => {
      f.midX = f.eyes.reduce((s, e) => s + e.cx, 0) / f.eyes.length;
      f.midY = f.eyes.reduce((s, e) => s + e.cy, 0) / f.eyes.length;
    });
    const VB_W = 960, VB_H = 609;
    let raf = 0;

    const tickEyes = () => {
      raf = 0;
      let moving = false;
      eyeFaces.forEach((f) => {
        f.eyes.forEach((e) => {
          e.x += (e.tx - e.x) * 0.16;
          e.y += (e.ty - e.y) * 0.16;
          if (Math.abs(e.tx - e.x) > 0.015 || Math.abs(e.ty - e.y) > 0.015) moving = true;
          const squeeze = 1 - 0.10 * Math.abs(e.x) / e.mx;
          e.el.setAttribute('transform', `translate(${(e.cx + e.x).toFixed(2)} ${(e.cy + e.y).toFixed(2)}) scale(${squeeze.toFixed(3)} 1)`);
        });
      });
      if (moving) raf = requestAnimationFrame(tickEyes);
    };

    const aimEyes = (mx, my) => {
      const cos = Math.cos(window.__heroYawRad || 0);
      const frontVisible = cos >= 0;
      eyeFaces.forEach((f) => {
        if (f.isFront !== frontVisible) {
          f.eyes.forEach((e) => { e.tx = 0; e.ty = 0; });
          return;
        }
        const r = f.svg.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const eyeFracX = f.isFront ? (f.midX / VB_W) : (1 - f.midX / VB_W);
        const dx = mx - (r.left + eyeFracX * r.width);
        const dy = my - (r.top + (f.midY / VB_H) * r.height);
        const nx = Math.tanh(dx / (innerHeight * 0.34)) * (f.isFront ? 1 : -1);
        const ny = Math.tanh(dy / (innerHeight * 0.34));
        f.eyes.forEach((e) => {
          e.tx = nx * e.mx;
          e.ty = ny * e.my;
        });
      });
      if (!raf) raf = requestAnimationFrame(tickEyes);
    };

    const centerEyes = () => {
      eyeFaces.forEach((f) => f.eyes.forEach((e) => { e.tx = 0; e.ty = 0; }));
      if (!raf) raf = requestAnimationFrame(tickEyes);
    };

    document.documentElement.addEventListener('pointerleave', centerEyes);

    let prevY = Math.max(0, scrollY), lastDown = -Infinity;
    addEventListener('scroll', () => {
      const yPos = Math.max(0, scrollY);
      if (Math.abs(yPos - prevY) > 420) {
        const now = performance.now();
        if (now - lastDown > 220) centerEyes();
        lastDown = now;
      } else if (px !== undefined && py !== undefined) {
        aimEyes(px, py);
      }
      prevY = yPos;
    }, { passive: true });

    let px, py;
    addEventListener('pointermove', (e) => {
      const { clientX, clientY } = e;
      if (clientX === px && clientY === py) return;
      px = clientX; py = clientY;
      if (e.pointerType === 'mouse' && (e.buttons || clientX < 0 || clientX >= document.documentElement.clientWidth)) return;
      aimEyes(clientX, clientY);
    }, { passive: true });
    window.__aimHeroEyes = () => { if (px !== undefined && py !== undefined) aimEyes(px, py); };
  }

  // Charcoal + Gold $100 tearing dollar drawer (matches bg-note.jpg palette)
  const drawDollarFace = (c, w, h) => {
    if (noteAsset.ok) {
      c.save();
      c.beginPath();
      c.roundRect(-w / 2, -h / 2, w, h, 8);
      c.clip();
      c.drawImage(noteAsset.img, -w / 2, -h / 2, w, h);
      c.restore();
      c.strokeStyle = 'rgba(212, 175, 55, 0.72)';
      c.lineWidth = 2;
      c.strokeRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4);
      return;
    }
    // Procedural fallback matching charcoal & brushed gold note
    c.beginPath();
    c.roundRect(-w / 2, -h / 2, w, h, 8);
    const bg = c.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
    bg.addColorStop(0, '#191b1e');
    bg.addColorStop(1, '#0c0d0f');
    c.fillStyle = bg;
    c.fill();
    c.strokeStyle = '#d4af37';
    c.lineWidth = 2;
    c.strokeRect(-w / 2 + 10, -h / 2 + 10, w - 20, h - 20);
    c.fillStyle = '#d4af37';
    c.font = `700 ${Math.round(h * 0.25)}px "Unbounded", sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('$100', 0, 0);
  };

  const buildTearSeam = (h) => {
    const pts = [];
    const steps = 18;
    for (let i = 0; i <= steps; i++) {
      const y = -h / 2 + (h * i) / steps;
      const jag = i === 0 || i === steps ? 0 : Math.sin(i * 2.7) * 7 + Math.cos(i * 4.3) * 4;
      pts.push([jag, y]);
    }
    return pts;
  };

  const drawTearingDollar = (c, cx, cy, w, h, tear, alpha = 1) => {
    if (alpha <= 0.01) return;
    const seam = buildTearSeam(h);
    const split = ss(0.08, 1, tear);
    const gap = split * w * 0.24;
    const drop = split * h * 0.1;
    const rot = split * 0.24;

    [-1, 1].forEach((side) => {
      c.save();
      c.globalAlpha = alpha;
      c.translate(cx + side * gap, cy + (side === 1 ? drop * 1.15 : drop * 0.6));
      c.rotate(side * rot);

      c.shadowColor = 'rgba(0, 0, 0, 0.72)';
      c.shadowBlur = 32;
      c.shadowOffsetY = 16;

      c.beginPath();
      if (side === -1) {
        c.moveTo(-w / 2 - 6, -h / 2 - 6);
        seam.forEach(([sx, sy]) => c.lineTo(sx, sy));
        c.lineTo(-w / 2 - 6, h / 2 + 6);
      } else {
        c.moveTo(w / 2 + 6, -h / 2 - 6);
        seam.forEach(([sx, sy]) => c.lineTo(sx, sy));
        c.lineTo(w / 2 + 6, h / 2 + 6);
      }
      c.closePath();
      c.save();
      c.clip();
      drawDollarFace(c, w, h);
      c.restore();

      c.shadowColor = 'transparent';
      c.beginPath();
      seam.forEach(([sx, sy], idx) => (idx === 0 ? c.moveTo(sx, sy) : c.lineTo(sx, sy)));
      c.strokeStyle = '#f2da83';
      c.lineWidth = 2.2;
      c.stroke();

      c.restore();
    });

    if (tear > 0.08 && tear < 0.96) {
      const burst = Math.sin(tear * Math.PI);
      for (let i = 0; i < 14; i++) {
        const ang = (i / 14) * Math.PI * 2 + tear * 2.2;
        const dist = (18 + (i % 5) * 22) * (0.3 + split * 1.4);
        const px = cx + Math.cos(ang) * dist;
        const py = cy + Math.sin(ang) * dist * 0.75 + split * 26;
        c.save();
        c.globalAlpha = alpha * burst * 0.92;
        c.translate(px, py);
        c.rotate(ang + tear * 4);
        c.fillStyle = i % 2 === 0 ? '#f2da83' : '#e5e7ea';
        c.fillRect(-5, -2.5, 10, 5);
        c.restore();
      }
    }
  };

  // 4-beat Pinned Scroll "Platinum Card + Tearing $100 Film" (440svh)
  const pin = document.querySelector('.pin');
  const reel = document.querySelector('.card-reel');
  if (pin && reel) {
    const q = (s) => document.querySelector(s);
    const hero = q('.hero'), world = q('.world'), rider = q('.rider'), front = q('.stage__front');
    const clean = q('.word--clean'), shade = q('.hero__shade'), veil = q('.veil');
    const ui = [...document.querySelectorAll('.hero__lede, .rail')];
    const chText = q('.hero-chapter__text'), chFacts = q('.hero-chapter__facts');
    const text = q('.grip__text'), facts = q('.grip__facts');
    const still = matchMedia('(max-aspect-ratio: 1 / 1), (prefers-reduced-motion: reduce)');
    const ctx = reel.getContext('2d');

    const heroWrap = q('.hero-card-wrap');
    const heroCard = q('.hero-card');
    const cardSheens = [...document.querySelectorAll('.hero-card__sheen')];
    const flankL = q('.hero-flank--l');
    const flankR = q('.hero-flank--r');
    const heroKicker = q('.hero-kicker');

    // Live Hero Card cursor tracking + 3D tilt (blends seamlessly with scroll flip)
    let heroPtrTargetX = 0, heroPtrTargetY = 0, heroPtrX = 0, heroPtrY = 0, ptrRaf = 0;
    let lastScrollYaw = -10, lastScrollTiltX = 4.5, lastScrollTiltZ = -2.2, lastCardScale = 1, lastScrollT = 0;

    const applyHeroCardTransform = () => {
      const followAmt = still.matches ? 0 : (1 - ss(0.42, 0.56, lastScrollT));
      const flankVis = still.matches ? 0 : (1 - ss(0.01, 0.12, lastScrollT));
      if (heroWrap && !still.matches) {
        heroWrap.style.top = `${lerp(51.5, 50, ss(0.02, 0.34, lastScrollT)).toFixed(2)}%`;
        const moveX = heroPtrX * 42 * followAmt;
        const moveY = heroPtrY * 26 * followAmt;
        heroWrap.style.transform = `translate(-50%, -50%) translate3d(${moveX.toFixed(2)}px, ${moveY.toFixed(2)}px, 0)`;
      }
      if (flankL && flankR && !still.matches) {
        const spread = (1 - flankVis) * 34;
        const pxF = heroPtrX * -18 * flankVis;
        const pyF = heroPtrY * -12 * flankVis;
        flankL.style.opacity = (0.72 * flankVis).toFixed(3);
        flankR.style.opacity = (0.72 * flankVis).toFixed(3);
        flankL.style.transform = `translate(${(-112 - spread).toFixed(1)}%, -46%) translate3d(${pxF.toFixed(1)}px, ${pyF.toFixed(1)}px, 0) rotateY(${(28 + heroPtrX * 8).toFixed(1)}deg) rotateZ(-8deg) scale(.86)`;
        flankR.style.transform = `translate(${(12 + spread).toFixed(1)}%, -46%) translate3d(${pxF.toFixed(1)}px, ${pyF.toFixed(1)}px, 0) rotateY(${(-28 + heroPtrX * 8).toFixed(1)}deg) rotateZ(8deg) scale(.86)`;
      }
      if (heroKicker && !still.matches) {
        heroKicker.style.opacity = flankVis.toFixed(3);
        heroKicker.style.transform = `translate(-50%, ${((1 - flankVis) * -18).toFixed(1)}px)`;
      }
      if (heroCard) {
        if (still.matches) {
          heroCard.style.transform = '';
        } else {
          const pYaw = lastScrollYaw + heroPtrX * 16 * followAmt;
          const pTiltX = lastScrollTiltX - heroPtrY * 11 * followAmt;
          const pTiltZ = lastScrollTiltZ + heroPtrX * 2.4 * followAmt;
          heroCard.style.transform = `rotateY(${pYaw.toFixed(2)}deg) rotateX(${pTiltX.toFixed(2)}deg) rotateZ(${pTiltZ.toFixed(2)}deg) scale(${lastCardScale.toFixed(4)})`;
          const flipSheen = Math.pow(Math.abs(Math.sin(window.__heroYawRad || 0)), 1.6) * 0.9;
          const ptrSheen = (0.14 + Math.min(0.32, Math.hypot(heroPtrX, heroPtrY) * 0.24)) * followAmt;
          const sheenAlpha = Math.max(0.14, flipSheen, ptrSheen);
          cardSheens.forEach((s) => {
            s.style.opacity = sheenAlpha.toFixed(3);
            s.style.backgroundPosition = `${(50 + heroPtrX * 35).toFixed(1)}% ${(50 + heroPtrY * 25).toFixed(1)}%`;
          });
        }
      }
      if (window.__aimHeroEyes) window.__aimHeroEyes();
    };

    const tickHeroPtr = () => {
      ptrRaf = 0;
      heroPtrX += (heroPtrTargetX - heroPtrX) * 0.14;
      heroPtrY += (heroPtrTargetY - heroPtrY) * 0.14;
      const donePtr = Math.abs(heroPtrTargetX - heroPtrX) < 0.002 && Math.abs(heroPtrTargetY - heroPtrY) < 0.002;
      if (donePtr) { heroPtrX = heroPtrTargetX; heroPtrY = heroPtrTargetY; }
      applyHeroCardTransform();
      if (!donePtr) ptrRaf = requestAnimationFrame(tickHeroPtr);
    };

    if (!still.matches) {
      addEventListener('pointermove', (e) => {
        if (reduced.matches) return;
        heroPtrTargetX = cl(e.clientX / Math.max(1, innerWidth), 0, 1) * 2 - 1;
        heroPtrTargetY = cl(e.clientY / Math.max(1, innerHeight), 0, 1) * 2 - 1;
        if (!ptrRaf) ptrRaf = requestAnimationFrame(tickHeroPtr);
      }, { passive: true });
      document.documentElement.addEventListener('pointerleave', () => {
        heroPtrTargetX = 0; heroPtrTargetY = 0;
        if (!ptrRaf) ptrRaf = requestAnimationFrame(tickHeroPtr);
      });
    }

    const drawCard3D = (opts) => {
      const {
        cx, cy, w, h, yaw, pitch, roll, alpha,
        tex, backTex, accent, border, pulsePhase,
      } = opts;
      if (alpha <= 0.01) return;

      const cosY = Math.cos(yaw);
      const isFront = cosY >= 0;
      const drawTex = isFront || !backTex ? tex : backTex;
      const scaleX = Math.max(0.14, Math.abs(cosY));
      const scaleY = Math.max(0.24, Math.cos(pitch));

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(cx, cy);
      ctx.rotate(roll);
      ctx.scale(scaleX, scaleY);

      ctx.shadowColor = 'rgba(0, 0, 0, 0.78)';
      ctx.shadowBlur = 42;
      ctx.shadowOffsetY = 20;

      const depthShift = -Math.sin(yaw) * 8;
      ctx.beginPath();
      ctx.roundRect(-w / 2 + depthShift, -h / 2 + 3, w, h, 16);
      ctx.fillStyle = accent;
      ctx.globalAlpha = alpha * 0.4;
      ctx.fill();

      ctx.shadowColor = 'transparent';
      ctx.globalAlpha = alpha;

      ctx.beginPath();
      ctx.roundRect(-w / 2, -h / 2, w, h, 16);
      ctx.save();
      ctx.clip();

      if (drawTex && drawTex.ok) {
        ctx.drawImage(drawTex.img, -w / 2, -h / 2, w, h);
      }

      const sheenX = lerp(-w, w, (Math.sin(pulsePhase) + 1) / 2);
      const sg = ctx.createLinearGradient(sheenX - 90, -h / 2, sheenX + 90, h / 2);
      sg.addColorStop(0, 'rgba(255,255,255,0)');
      sg.addColorStop(0.5, 'rgba(255,255,255,0.22)');
      sg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.restore();

      ctx.beginPath();
      ctx.roundRect(-w / 2, -h / 2, w, h, 16);
      ctx.strokeStyle = border;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.restore();
    };

    const drawReel = (p, slow) => {
      const dpr = Math.min(devicePixelRatio || 1, 1.5);
      const W = reel.clientWidth;
      const H = reel.clientHeight;
      if (!W || !H) return;
      if (reel.width !== Math.round(W * dpr) || reel.height !== Math.round(H * dpr)) {
        reel.width = Math.round(W * dpr);
        reel.height = Math.round(H * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      if (still.matches || p <= 0.008) return;

      const cx = W * 0.5;
      const cy = H * 0.5;

      const handoff = ss(0.50, 0.58, p);
      const dollarTear = ss(0.06, 0.38, p);
      const dollarFade = ss(0.04, 0.14, p) * (1 - ss(0.38, 0.50, p));
      const fanOut = ss(0.46, 0.78, p);
      const settle = ss(0.76, 0.96, p);

      // Ambient gold & platinum NFC rings
      const ringAlpha = ss(0.04, 0.2, p) * (1 - ss(0.84, 1, p)) * 0.34;
      if (ringAlpha > 0.01) {
        for (let i = 0; i < 3; i++) {
          const r = (Math.min(W, H) * (0.2 + i * 0.13)) * (0.85 + slow * 0.5);
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(212, 175, 55, ${ringAlpha * (1 - i * 0.25)})`;
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
      }

      const targetW = Math.min(340, W * 0.3);
      const cardW = targetW;
      const cardH = cardW * (609 / 960);

      // Beat 1: Tearing gold-brushed $100 note behind the 3D flipping Boss/Psycho card
      if (dollarFade > 0.02) {
        const billW = Math.min(480, W * 0.38);
        const billH = billW * 0.52;
        drawTearingDollar(ctx, cx, cy, billW, billH, dollarTear, dollarFade);
      }

      // Beat 2: Gold settlement laser arcs connecting fanned cards
      const beamStrength = ss(0.48, 0.62, p) * (1 - ss(0.78, 0.92, p));
      if (beamStrength > 0.02) {
        ctx.save();
        ctx.globalAlpha = beamStrength * 0.78;
        ctx.strokeStyle = '#f2da83';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 8]);
        ctx.lineDashOffset = -p * 260;
        const pts = [
          [cx - cardW * 0.58, cy - H * 0.2],
          [cx + cardW * 0.58, cy - H * 0.18],
          [cx - cardW * 0.52, cy + H * 0.19],
          [cx + cardW * 0.54, cy + H * 0.19],
        ];
        pts.forEach(([px, py]) => {
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.quadraticCurveTo((cx + px) / 2, cy - 55, px, py);
          ctx.stroke();
        });
        ctx.restore();
      }

      const heroFlip2 = ss(0.60, 0.94, p);
      const heroYaw = Math.sin(heroFlip2 * Math.PI * 1.05) * 0.46;

      const cards = [
        {
          tex: cardCenturion,
          dx: lerp(0, -cardW * 0.6, fanOut) + lerp(0, -cardW * 0.3, settle),
          dy: lerp(0, -H * 0.21, fanOut) + lerp(0, -H * 0.09, settle),
          yaw: lerp(0, -0.5, fanOut) + lerp(0, 0.25, settle),
          pitch: lerp(0, 0.28, fanOut),
          roll: lerp(0, -0.2, fanOut) + lerp(0, -0.06, settle),
          alpha: handoff * ss(0.46, 0.60, p),
          accent: '#e5e7ea',
          border: 'rgba(255, 255, 255, 0.45)',
        },
        {
          tex: cardMint,
          dx: lerp(0, cardW * 0.6, fanOut) + lerp(0, cardW * 0.3, settle),
          dy: lerp(0, -H * 0.19, fanOut) + lerp(0, -H * 0.08, settle),
          yaw: lerp(0, 0.48, fanOut) + lerp(0, -0.24, settle),
          pitch: lerp(0, 0.24, fanOut),
          roll: lerp(0, 0.18, fanOut) + lerp(0, 0.06, settle),
          alpha: handoff * ss(0.50, 0.64, p),
          accent: '#bbf7d0',
          border: 'rgba(255, 255, 255, 0.55)',
        },
        {
          tex: cardBotanical,
          dx: lerp(0, cardW * 0.56, fanOut) + lerp(0, cardW * 0.24, settle),
          dy: lerp(0, H * 0.18, fanOut) + lerp(0, H * 0.09, settle),
          yaw: lerp(0, 0.42, fanOut) + lerp(0, -0.22, settle),
          pitch: lerp(0, 0.22, fanOut),
          roll: lerp(0, 0.15, fanOut) + lerp(0, 0.05, settle),
          alpha: handoff * ss(0.48, 0.62, p),
          accent: '#d4af37',
          border: 'rgba(212, 175, 55, 0.52)',
        },
        {
          tex: cardGold,
          dx: lerp(0, 0, fanOut) + lerp(0, -cardW * 0.02, settle),
          dy: lerp(0, -H * 0.22, fanOut) + lerp(0, -H * 0.10, settle),
          yaw: lerp(0, 0.18, fanOut) + lerp(0, -0.08, settle),
          pitch: lerp(0, 0.16, fanOut),
          roll: lerp(0, 0.06, fanOut) + lerp(0, -0.04, settle),
          alpha: handoff * ss(0.52, 0.66, p),
          accent: '#f2da83',
          border: 'rgba(242, 218, 131, 0.68)',
        },
        {
          tex: cardFloral,
          dx: lerp(0, -cardW * 0.54, fanOut) + lerp(0, -cardW * 0.26, settle),
          dy: lerp(0, H * 0.16, fanOut) + lerp(0, H * 0.08, settle),
          yaw: lerp(0, -0.34, fanOut) + lerp(0, 0.18, settle),
          pitch: lerp(0, 0.18, fanOut),
          roll: lerp(0, -0.14, fanOut) + lerp(0, -0.04, settle),
          alpha: handoff * ss(0.46, 0.60, p),
          accent: '#ffffff',
          border: 'rgba(255, 255, 255, 0.65)',
        },
        {
          tex: cardPsycho,
          dx: 0,
          dy: 0,
          yaw: heroYaw,
          pitch: Math.sin(heroFlip2 * Math.PI) * 0.10,
          roll: -Math.sin(heroFlip2 * Math.PI) * 0.06,
          alpha: handoff,
          accent: '#f2da83',
          border: 'rgba(242, 218, 131, 0.75)',
        },
      ];

      cards.forEach((c, idx) => {
        drawCard3D({
          cx: cx + c.dx,
          cy: cy + c.dy,
          w: cardW,
          h: cardH,
          yaw: c.yaw,
          pitch: c.pitch,
          roll: c.roll,
          alpha: c.alpha,
          tex: c.tex,
          backTex: c.backTex,
          accent: c.accent,
          border: c.border,
          pulsePhase: slow * 5 + idx * 0.9,
        });
      });
    };

    const scene = (p, slow = p) => {
      const t = still.matches ? 0 : cl(p);
      const W = reel.clientWidth || innerWidth;
      const H = hero.offsetHeight;
      const m = 0.6 * t + 0.4 * ss(0, 1, t);

      world.style.transform = `translate3d(0, ${(-0.55 * H * m).toFixed(2)}px, 0) scale(${(1 - 0.1 * m).toFixed(4)})`;

      // Smooth 3D card flip: Heroic angled Boss Edition (-7.5 deg) -> Psycho Edition (180 deg) during Beat 1 scroll
      const flip1 = ss(0.03, 0.34, t);
      const holdSway = ss(0.34, 0.54, t) * Math.sin(slow * 6) * 5;
      const yawDeg = lerp(-10, 180, flip1) + holdSway;
      const yawRad = (yawDeg * Math.PI) / 180;
      window.__heroYawRad = yawRad;

      const restW = Math.min(500, Math.max(290, Math.min(W * 0.46, H * 0.55)));
      const targetW = Math.min(340, W * 0.3);
      const matchRatio = targetW / Math.max(1, restW);
      const flipZoom = 1 + 0.08 * Math.sin(flip1 * Math.PI);
      const shrinkRatio = lerp(1, matchRatio, ss(0.42, 0.56, t));
      lastCardScale = still.matches ? 1 : flipZoom * shrinkRatio;
      lastScrollYaw = yawDeg;
      lastScrollTiltX = lerp(4.5, 0, flip1) + Math.sin(flip1 * Math.PI) * 11;
      lastScrollTiltZ = lerp(-2.2, 0, flip1) - Math.sin(flip1 * Math.PI) * 5.5;
      lastScrollT = t;
      applyHeroCardTransform();

      rider.style.opacity = (1 - ss(0.52, 0.60, t)).toFixed(3);
      rider.style.transform = 'translate3d(0, 0, 0)';

      front.style.transform = `translate3d(0, ${(-2.45 * H * ss(0.08, 0.95, t)).toFixed(2)}px, 0)`;
      clean.style.opacity = ss(0.015, 0.12, t);
      shade.style.setProperty('--foot', (1 - ss(0.02, 0.22, t)).toFixed(3));

      const out = 1 - ss(0.015, 0.14, t);
      ui.forEach((e) => {
        e.style.opacity = out;
        e.style.translate = `0 ${(-28 * (1 - out)).toFixed(2)}vh`;
        e.style.pointerEvents = out < 0.5 ? 'none' : '';
      });

      const chIn = ss(0.2, 0.3, t) * (1 - ss(0.42, 0.52, t));
      const chY = (1 - ss(0.2, 0.3, t)) * 12 - ss(0.42, 0.52, t) * 10;
      chText.style.opacity = chIn;
      chText.style.transform = `translateY(${chY.toFixed(2)}vh)`;
      chText.classList.toggle('is-drawn', chIn > 0.25);
      chFacts.style.opacity = chIn;
      chFacts.style.transform = `translateY(${(chY * 1.2).toFixed(2)}vh)`;

      veil.style.opacity = Math.max(chIn * 0.65, ss(0.56, 0.92, t));
      const a = ss(0.68, 0.92, t), f = ss(0.74, 0.98, t);
      text.style.opacity = a;
      text.style.transform = `translateY(${(14 * (1 - a)).toFixed(2)}vh)`;
      text.classList.toggle('is-drawn', a > 0.25);
      facts.style.opacity = f;
      facts.style.transform = `translateY(${(18 * (1 - f)).toFixed(2)}vh)`;

      drawReel(p, slow);
    };

    window.__scene = scene;
    let cur = 0, slow = 0, target = 0, run = 0;
    const read = () => {
      target = cl(-pin.getBoundingClientRect().top / Math.max(1, pin.offsetHeight - innerHeight));
      if (!run) run = requestAnimationFrame(step);
    };
    const step = () => {
      cur += (target - cur) * 0.16;
      slow += (target - slow) * 0.05;
      if (Math.abs(target - cur) < 0.0004) cur = target;
      if (Math.abs(target - slow) < 0.0004) slow = target;
      scene(cur, slow);
      run = cur === target && slow === target ? 0 : requestAnimationFrame(step);
    };
    addEventListener('scroll', read, { passive: true });
    addEventListener('resize', read);
    still.addEventListener('change', read);
    cur = cl(-pin.getBoundingClientRect().top / Math.max(1, pin.offsetHeight - innerHeight));
    target = slow = cur;
    scene(cur);
  }

  // Interactive + Scroll-Scrubbed Tearing Dollar Section (#tiers)
  const tiersSec = document.getElementById('tiers');
  const tearCanvas = document.querySelector('.tear-canvas');
  const tearBtn = document.getElementById('tear-trigger');
  const shiftFill = document.querySelector('.shift__fill');
  const shiftSteps = [...document.querySelectorAll('.shift li')];

  if (tearCanvas) {
    const tc = tearCanvas.getContext('2d');
    let manualTear = 0;
    let manualActive = false;
    let manualTarget = 0;
    let tearAnim = 0;
    let currentTear = 0;

    const renderTearStage = (tearAmt) => {
      const dpr = Math.min(devicePixelRatio || 1, 1.5);
      const w = tearCanvas.clientWidth;
      const h = tearCanvas.clientHeight;
      if (!w || !h) return;
      if (tearCanvas.width !== Math.round(w * dpr) || tearCanvas.height !== Math.round(h * dpr)) {
        tearCanvas.width = Math.round(w * dpr);
        tearCanvas.height = Math.round(h * dpr);
      }
      tc.setTransform(dpr, 0, 0, dpr, 0, 0);
      tc.clearRect(0, 0, w, h);

      const cx = w * 0.5;
      const cy = h * 0.5;

      // Emerging real Amex Cards (Gold + Botanical + Platinum) rising behind the torn $100 note
      const reveal = ss(0.18, 0.92, tearAmt);
      if (reveal > 0.01) {
        const halo = tc.createRadialGradient(cx, cy, 12, cx, cy, Math.max(w, h) * 0.48);
        halo.addColorStop(0, `rgba(212, 175, 55, ${(0.28 * reveal).toFixed(3)})`);
        halo.addColorStop(0.55, `rgba(242, 218, 131, ${(0.08 * reveal).toFixed(3)})`);
        halo.addColorStop(1, 'rgba(9, 10, 11, 0)');
        tc.fillStyle = halo;
        tc.fillRect(0, 0, w, h);

        const cw = Math.min(340, w * 0.62);
        const ch = cw * (609 / 960);
        const fanCards = [
          { tex: cardGold, dx: -cw * 0.16 * reveal, dy: -16 * reveal, rot: -0.09 * reveal },
          { tex: cardBotanical, dx: cw * 0.16 * reveal, dy: 14 * reveal, rot: 0.08 * reveal },
          { tex: cardMain, dx: 0, dy: 0, rot: 0 },
        ];
        fanCards.forEach((fc) => {
          tc.save();
          tc.globalAlpha = reveal;
          tc.translate(cx + fc.dx, cy + (1 - reveal) * 26 + fc.dy);
          tc.rotate(fc.rot);
          tc.scale(0.88 + reveal * 0.16, 0.88 + reveal * 0.16);
          tc.shadowColor = 'rgba(0, 0, 0, 0.72)';
          tc.shadowBlur = 36;
          tc.shadowOffsetY = 16;
          if (fc.tex.ok) {
            tc.drawImage(fc.tex.img, -cw / 2, -ch / 2, cw, ch);
          } else {
            tc.beginPath();
            tc.roundRect(-cw / 2, -ch / 2, cw, ch, 16);
            tc.fillStyle = '#e5e7ea';
            tc.fill();
          }
          tc.restore();
        });
      }

      const bw = Math.min(460, w * 0.86);
      const bh = bw * 0.52;
      const billAlpha = 1 - ss(0.82, 1, tearAmt) * 0.48;
      drawTearingDollar(tc, cx, cy, bw, bh, tearAmt, billAlpha);

      // Gold & silver fiber embers drifting off the torn paper seam
      const dustAmt = ss(0.24, 0.95, tearAmt) * (1 - ss(0.92, 1, tearAmt) * 0.6);
      if (dustAmt > 0.02) {
        tc.save();
        for (let i = 0; i < 18; i++) {
          const seed = i * 1.91;
          const dist = (0.12 + 0.55 * ss(0.25, 1, tearAmt)) * Math.min(w, h) * (0.45 + 0.5 * ((i % 5) / 4));
          const ang = seed + tearAmt * 0.6;
          const px = cx + Math.cos(ang) * dist;
          const py = cy + Math.sin(ang) * dist * 0.68 - tearAmt * 22;
          tc.globalAlpha = dustAmt * (0.45 + 0.45 * Math.sin(seed * 3));
          tc.fillStyle = i % 2 === 0 ? '#f2da83' : '#e5e7ea';
          tc.beginPath();
          tc.arc(px, py, 1.5 + (i % 3) * 0.8, 0, Math.PI * 2);
          tc.fill();
        }
        tc.restore();
      }
    };

    const tickTear = () => {
      tearAnim = 0;
      const target = manualActive ? manualTarget : currentTear;
      manualTear += (target - manualTear) * 0.14;
      renderTearStage(manualTear);
      if (shiftFill) {
        const fill = reduced.matches ? 1 : cl(0.15 + manualTear * 0.85);
        shiftFill.style.transform = `scaleX(${fill.toFixed(3)})`;
        shiftSteps.forEach((li, i) => li.classList.toggle('is-on', fill >= (i === 0 ? 0.1 : i === 1 ? 0.5 : 0.86)));
      }
      if (Math.abs(target - manualTear) > 0.003) {
        tearAnim = requestAnimationFrame(tickTear);
      }
    };

    const scrubTiers = () => {
      if (!tiersSec) return;
      const r = tiersSec.getBoundingClientRect();
      const prog = cl((innerHeight * 0.8 - r.top) / (innerHeight * 0.72 + r.height * 0.42));
      currentTear = reduced.matches ? 1 : prog;
      if (!manualActive && !tearAnim) tearAnim = requestAnimationFrame(tickTear);
    };

    const toggleTear = () => {
      if (!manualActive || manualTarget < 0.5) {
        manualActive = true;
        manualTarget = 1;
        if (tearBtn) tearBtn.querySelector('span').textContent = 'Reset Dollar';
      } else {
        manualActive = true;
        manualTarget = 0;
        if (tearBtn) tearBtn.querySelector('span').textContent = 'Tear Dollar';
      }
      if (!tearAnim) tearAnim = requestAnimationFrame(tickTear);
    };

    if (tearBtn) tearBtn.addEventListener('click', toggleTear);
    tearCanvas.addEventListener('click', toggleTear);
    addEventListener('scroll', scrubTiers, { passive: true });
    addEventListener('resize', scrubTiers);
    scrubTiers();
    renderTearStage(0);
  }

  // Scroll-scrubbed horizontal 3D perspective card gallery
  const galTop = document.querySelector('.gallery__track--top');
  const galBot = document.querySelector('.gallery__track--bot');
  const gallerySec = document.querySelector('.gallery');
  const topCards = galTop ? [...galTop.querySelectorAll('.mode-card')] : [];
  const botCards = galBot ? [...galBot.querySelectorAll('.mode-card')] : [];
  let galPrevY = scrollY, galVel = 0, galRaf = 0;

  const tickGalTilt = () => {
    galRaf = 0;
    galVel *= 0.86;
    const tilt = cl(galVel * 0.18, -9, 9);
    const scale = 1 - Math.min(0.03, Math.abs(tilt) * 0.0025);
    topCards.forEach((c) => { c.style.transform = `rotateY(${tilt.toFixed(2)}deg) scale(${scale.toFixed(3)})`; });
    botCards.forEach((c) => { c.style.transform = `rotateY(${(-tilt).toFixed(2)}deg) scale(${scale.toFixed(3)})`; });
    if (Math.abs(galVel) > 0.25) galRaf = requestAnimationFrame(tickGalTilt);
    else {
      topCards.forEach((c) => { c.style.transform = ''; });
      botCards.forEach((c) => { c.style.transform = ''; });
    }
  };

  const scrubBands = () => {
    if (reduced.matches) return;
    if (gallerySec && galTop && galBot) {
      const r = gallerySec.getBoundingClientRect();
      const prog = cl((innerHeight - r.top) / (innerHeight + r.height));
      galTop.style.transform = `translate3d(${(40 - prog * 360).toFixed(1)}px, 0, 0)`;
      galBot.style.transform = `translate3d(${(-280 + prog * 320).toFixed(1)}px, 0, 0)`;
      const dy = scrollY - galPrevY;
      galPrevY = scrollY;
      if (r.top < innerHeight && r.bottom > 0) {
        galVel = cl(galVel + dy * 0.35, -55, 55);
        if (!galRaf) galRaf = requestAnimationFrame(tickGalTilt);
      }
    }
  };
  addEventListener('scroll', scrubBands, { passive: true });
  scrubBands();

  // Section 06 Manifesto: Live Cryptographic Matrix + Scroll-Drawn Sketch Calligraphy
  const manifesto = document.querySelector('.manifesto');
  const matrixCanvas = document.querySelector('.matrix-canvas');
  if (manifesto && matrixCanvas) {
    const mc = matrixCanvas.getContext('2d');
    const glyphs = '$£€¥%#&04256*+={}[]/<>~EMV';
    const FONT_SIZE = 13;
    const COL_W = 14;
    const ROW_H = 24;
    let grid = [], cols = 0, rows = 0, W = 0, H = 0;
    let ptrX = -999, ptrY = -999, inView = false, timer = 0;

    const buildMatrix = () => {
      const dpr = Math.min(devicePixelRatio || 1, 1.5);
      W = matrixCanvas.clientWidth;
      H = matrixCanvas.clientHeight;
      if (!W || !H) return;
      matrixCanvas.width = Math.round(W * dpr);
      matrixCanvas.height = Math.round(H * dpr);
      mc.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(W / COL_W) + 1;
      rows = Math.ceil(H / ROW_H) + 1;
      grid = Array.from({ length: rows * cols }, () => {
        const blank = Math.random() < 0.34;
        const r = Math.random();
        return {
          ch: blank ? ' ' : glyphs[Math.floor(Math.random() * glyphs.length)],
          tone: r < 0.14 ? 'gold' : r < 0.38 ? 'mint' : 'dim',
          alpha: 0.045 + Math.random() * 0.095,
        };
      });
    };

    const drawMatrix = () => {
      if (!W || !H) return;
      mc.clearRect(0, 0, W, H);
      mc.font = `500 ${FONT_SIZE}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      mc.textBaseline = 'middle';
      const rect = matrixCanvas.getBoundingClientRect();
      const localX = ptrX - rect.left;
      const localY = ptrY - rect.top;

      for (let r = 0; r < rows; r++) {
        const y = r * ROW_H + ROW_H * 0.5;
        for (let c = 0; c < cols; c++) {
          const cell = grid[r * cols + c];
          if (cell.ch === ' ') continue;
          const x = c * COL_W + 4;
          const dist = Math.hypot(x - localX, y - localY);
          const near = dist < 130 ? (1 - dist / 130) : 0;
          const a = Math.min(0.65, cell.alpha + near * 0.38);
          mc.fillStyle = near > 0.18 || cell.tone === 'gold'
            ? `rgba(242, 218, 131, ${(a * (cell.tone === 'gold' ? 2.1 : 1.3)).toFixed(3)})`
            : cell.tone === 'mint'
              ? `rgba(116, 198, 148, ${(a * 1.35).toFixed(3)})`
              : `rgba(255, 255, 255, ${a.toFixed(3)})`;
          mc.fillText(cell.ch, x, y);
        }
      }
    };

    const pulseMatrix = () => {
      if (!inView || reduced.matches || document.hidden) return;
      const flips = Math.max(12, Math.floor(grid.length * 0.018));
      for (let i = 0; i < flips; i++) {
        const idx = Math.floor(Math.random() * grid.length);
        const cell = grid[idx];
        if (!cell) continue;
        cell.ch = Math.random() < 0.34 ? ' ' : glyphs[Math.floor(Math.random() * glyphs.length)];
        cell.alpha = 0.045 + Math.random() * 0.095;
      }
      drawMatrix();
    };

    buildMatrix();
    drawMatrix();

    // Prepare hand-drawn SVG sketch paths for progressive scroll drawing
    const sketchPaths = [...manifesto.querySelectorAll('.sketch-path')].map((el) => {
      const hasDash = el.hasAttribute('stroke-dasharray');
      const len = hasDash ? 0 : el.getTotalLength();
      if (!hasDash && len) {
        el.style.strokeDasharray = `${len.toFixed(1)}`;
        el.style.strokeDashoffset = reduced.matches ? '0' : `${len.toFixed(1)}`;
      }
      return { el, len, hasDash, group: el.closest('.sketch, .doodle') };
    });

    const dart = manifesto.querySelector('.doodle--dart');
    const chip = manifesto.querySelector('.doodle--chip');

    const scrubManifesto = () => {
      const r = manifesto.getBoundingClientRect();
      const prog = reduced.matches ? 1 : cl((innerHeight * 0.88 - r.top) / (innerHeight * 0.62 + r.height * 0.36));
      sketchPaths.forEach((sp, i) => {
        // Staggered timing: circle loop -> wave -> caret & strike -> doodles
        const start = i === 0 ? 0.08 : i === 1 ? 0.34 : i === 2 ? 0.42 : i === 3 ? 0.54 : 0.62;
        const end = Math.min(1, start + 0.36);
        const k = ss(start, end, prog);
        if (sp.hasDash) {
          sp.el.style.opacity = k.toFixed(3);
        } else if (sp.len) {
          sp.el.style.strokeDashoffset = (sp.len * (1 - k)).toFixed(1);
        }
      });
      if (!reduced.matches) {
        const shift = (0.5 - prog) * 32;
        if (dart) dart.style.transform = `translate3d(0, ${(shift * 0.8).toFixed(1)}px, 0) rotate(${(-6 + prog * 7).toFixed(2)}deg)`;
        if (chip) chip.style.transform = `translate3d(0, ${(-shift * 0.6).toFixed(1)}px, 0) rotate(${(-4 - prog * 3).toFixed(2)}deg)`;
      }
    };

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting;
        if (inView && !reduced.matches) {
          if (!timer) timer = setInterval(pulseMatrix, 110);
          drawMatrix();
        } else if (timer) {
          clearInterval(timer);
          timer = 0;
        }
      }, { threshold: 0.02 }).observe(manifesto);
    }

    manifesto.addEventListener('pointermove', (e) => {
      ptrX = e.clientX;
      ptrY = e.clientY;
      if (inView) drawMatrix();
    }, { passive: true });
    manifesto.addEventListener('pointerleave', () => {
      ptrX = -999; ptrY = -999;
      if (inView) drawMatrix();
    });

    addEventListener('scroll', scrubManifesto, { passive: true });
    addEventListener('resize', () => { buildMatrix(); drawMatrix(); scrubManifesto(); });
    scrubManifesto();
  }

  // Section 03b: Complex Pinned 3D CAD X-Ray Exploded Metal Layers
  const xraySec = document.querySelector('.xray-pin');
  const xrayCanvas = document.querySelector('.xray-canvas');
  const xrayItems = [...document.querySelectorAll('.xray-layers li')];
  if (xraySec && xrayCanvas) {
    const xc = xrayCanvas.getContext('2d');
    let curP = 0, targetP = 0, raf = 0;

    const isoPt = (cx, cy, zLift, ang, pitch, lx, ly) => {
      const ca = Math.cos(ang), sa = Math.sin(ang);
      return [
        cx + lx * ca - ly * sa,
        (cy - zLift) + (lx * sa + ly * ca) * pitch,
      ];
    };

    const projectIso = (cx, cy, zLift, ang, pitch, w, h, fn) => {
      xc.save();
      xc.translate(cx, cy - zLift);
      const ca = Math.cos(ang), sa = Math.sin(ang);
      xc.transform(ca, sa * pitch, -sa, ca * pitch, 0, 0);
      fn(w, h);
      xc.restore();
    };

    const drawXray = (p) => {
      const dpr = Math.min(devicePixelRatio || 1, 1.5);
      const W = xrayCanvas.clientWidth, H = xrayCanvas.clientHeight;
      if (!W || !H) return;
      if (xrayCanvas.width !== Math.round(W * dpr) || xrayCanvas.height !== Math.round(H * dpr)) {
        xrayCanvas.width = Math.round(W * dpr); xrayCanvas.height = Math.round(H * dpr);
      }
      xc.setTransform(dpr, 0, 0, dpr, 0, 0);
      xc.clearRect(0, 0, W, H);

      const mobile = W <= 900;
      const cx = (mobile ? W * 0.50 : W * 0.525) + Math.sin(p * Math.PI) * 10;
      const cy = mobile ? H * 0.48 : H * 0.51;
      const iso = reduced.matches ? 1 : ss(0.02, 0.22, p) * (1 - ss(0.84, 1, p) * 0.45);
      const explode = reduced.matches ? 0.75 : ss(0.10, 0.48, p) * (1 - ss(0.76, 0.96, p));
      const ang = -0.08 - 0.38 * iso + Math.sin(p * Math.PI * 2) * 0.10;
      const pitch = lerp(0.95, 0.50, iso);
      const cw = Math.min(mobile ? 250 : 330, W * 0.31);
      const ch = cw * (609 / 960);
      const gap = (mobile ? 38 : 66) * explode;

      const bg = xc.createRadialGradient(cx, cy, 10, cx, cy, Math.max(W, H) * 0.45);
      bg.addColorStop(0, `rgba(212, 175, 55, ${(0.14 + 0.18 * explode).toFixed(3)})`);
      bg.addColorStop(1, 'rgba(9, 10, 11, 0)');
      xc.fillStyle = bg;
      xc.fillRect(0, 0, W, H);

      // Precision rotating horological/CAD calibration dial & isometric drafting bed behind card stack
      xc.save();
      const ringR = Math.min(cw * 0.92, H * 0.40);
      xc.translate(cx, cy);
      xc.rotate(p * 0.65);
      xc.strokeStyle = `rgba(242, 218, 131, ${(0.12 + 0.10 * explode).toFixed(3)})`;
      xc.lineWidth = 1;
      xc.beginPath(); xc.arc(0, 0, ringR, 0, Math.PI * 2); xc.stroke();
      xc.setLineDash([3, 9]);
      xc.beginPath(); xc.arc(0, 0, ringR * 0.84, 0, Math.PI * 2); xc.stroke();
      xc.setLineDash([]);
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        const r0 = i % 3 === 0 ? ringR * 0.94 : ringR * 0.97;
        xc.beginPath();
        xc.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
        xc.lineTo(Math.cos(a) * ringR, Math.sin(a) * ringR);
        xc.stroke();
      }
      xc.restore();

      // Isometric CAD reference footprint & cast drop shadow beneath the card stack
      projectIso(cx, cy, -1.78 * gap - (mobile ? 18 : 26), ang, pitch, cw * 1.24, ch * 1.32, (w, h) => {
        xc.strokeStyle = `rgba(212, 175, 55, ${(0.12 + 0.12 * explode).toFixed(3)})`;
        xc.lineWidth = 1;
        xc.beginPath(); xc.roundRect(-w / 2, -h / 2, w, h, 20); xc.stroke();
        const pad = 16;
        xc.strokeStyle = 'rgba(255, 255, 255, 0.06)';
        for (let i = -3; i <= 3; i++) {
          xc.beginPath(); xc.moveTo(-w / 2 + pad, (h / 8) * i); xc.lineTo(w / 2 - pad, (h / 8) * i); xc.stroke();
        }
      });

      const litIdx = reduced.matches ? 2 : Math.min(3, Math.floor(cl((p - 0.10) / 0.66) * 4));
      xrayItems.forEach((li, i) => li.classList.toggle('is-lit', p > 0.06 && i === litIdx));

      // Vertical CAD alignment struts connecting separated corners & EMV enclave center
      if (explode > 0.06) {
        const zBot = -1.48 * gap;
        const zTop = 1.48 * gap;
        xc.save();
        xc.strokeStyle = `rgba(242, 218, 131, ${(explode * 0.26).toFixed(3)})`;
        xc.lineWidth = 1;
        xc.setLineDash([4, 6]);
        xc.lineDashOffset = -p * 120;
        const pins = [
          [-cw * 0.45, -ch * 0.43],
          [cw * 0.45, -ch * 0.43],
          [-cw * 0.45, ch * 0.43],
          [cw * 0.45, ch * 0.43],
          [-cw * 0.29, -ch * 0.02],
        ];
        pins.forEach(([lx, ly]) => {
          const [x0, y0] = isoPt(cx, cy, zBot, ang, pitch, lx, ly);
          const [x1, y1] = isoPt(cx, cy, zTop, ang, pitch, lx, ly);
          xc.beginPath(); xc.moveTo(x0, y0); xc.lineTo(x1, y1); xc.stroke();
        });
        xc.restore();
      }

      // Layer 0 (Bottom): Milled Grade-5 Titanium Chassis with laser calibration ticks
      projectIso(cx, cy, -1.48 * gap, ang, pitch, cw, ch, (w, h) => {
        xc.shadowColor = 'rgba(0,0,0,0.85)'; xc.shadowBlur = 32; xc.shadowOffsetY = 18;
        xc.beginPath(); xc.roundRect(-w / 2, -h / 2, w, h, 16);
        const g = xc.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
        g.addColorStop(0, '#21252b'); g.addColorStop(0.5, '#111317'); g.addColorStop(1, '#282d34');
        xc.fillStyle = g; xc.fill();
        xc.shadowColor = 'transparent';
        xc.strokeStyle = 'rgba(229, 231, 234, 0.38)'; xc.lineWidth = 1.6; xc.stroke();

        // Laser-etched structural cross-grid
        xc.strokeStyle = 'rgba(255, 255, 255, 0.06)'; xc.lineWidth = 1;
        for (let i = -2; i <= 2; i++) {
          xc.beginPath(); xc.moveTo(-w * 0.44, i * h * 0.16); xc.lineTo(w * 0.44, i * h * 0.16); xc.stroke();
        }
        xc.fillStyle = 'rgba(255, 255, 255, 0.22)';
        xc.font = '600 9.5px "DM Sans", sans-serif';
        xc.fillText('CARDOPT GRADE-5 TITANIUM · 18G CHASSIS', -w * 0.42, h * 0.36);
      });

      // Layer 1: 24K Gold Copper NFC Antenna Coil + Counter-Orbiting Signal Photons
      if (explode > 0.03) {
        projectIso(cx, cy, -0.48 * gap + Math.sin(p * Math.PI * 2) * 3, ang, pitch, cw, ch, (w, h) => {
          xc.globalAlpha = cl(explode * 1.4);
          xc.beginPath(); xc.roundRect(-w / 2, -h / 2, w, h, 16);
          xc.fillStyle = 'rgba(16, 18, 21, 0.74)'; xc.fill();
          xc.strokeStyle = 'rgba(212, 175, 55, 0.45)'; xc.lineWidth = 1.3; xc.stroke();

          for (let i = 0; i < 4; i++) {
            const pad = 16 + i * 9;
            xc.beginPath();
            xc.roundRect(-w / 2 + pad, -h / 2 + pad, w - pad * 2, h - pad * 2, 10);
            xc.strokeStyle = `rgba(242, 218, 131, ${(0.84 - i * 0.14).toFixed(2)})`;
            xc.lineWidth = 1.8;
            xc.stroke();
          }
          // Dual counter-orbiting glowing photons racing around outer loop
          const lw = w - 32, lh = h - 32;
          [0, 2].forEach((offset, idx) => {
            const phase = (p * (idx ? 18 : 14) + offset) % 4;
            const seg = Math.floor(phase), t = phase - seg;
            const px = seg === 0 ? lerp(-lw / 2, lw / 2, t) : seg === 1 ? lw / 2 : seg === 2 ? lerp(lw / 2, -lw / 2, t) : -lw / 2;
            const py = seg === 0 ? -lh / 2 : seg === 1 ? lerp(-lh / 2, lh / 2, t) : seg === 2 ? lh / 2 : lerp(lh / 2, -lh / 2, t);
            const pg = xc.createRadialGradient(px, py, 0, px, py, 19);
            pg.addColorStop(0, 'rgba(255, 252, 224, 0.96)');
            pg.addColorStop(0.5, 'rgba(242, 218, 131, 0.65)');
            pg.addColorStop(1, 'rgba(212, 175, 55, 0)');
            xc.fillStyle = pg;
            xc.beginPath(); xc.arc(px, py, 19, 0, Math.PI * 2); xc.fill();
          });
        });
      }

      // Layer 2: Isolated 256-bit EMV Cryptographic Enclave + Counter-Rotating Hash Ring
      if (explode > 0.06) {
        projectIso(cx, cy, 0.50 * gap - Math.sin(p * Math.PI * 2) * 3, ang, pitch, cw, ch, (w, h) => {
          xc.globalAlpha = cl(explode * 1.4);
          xc.beginPath(); xc.roundRect(-w / 2, -h / 2, w, h, 16);
          xc.fillStyle = 'rgba(12, 14, 17, 0.66)'; xc.fill();
          xc.strokeStyle = 'rgba(255, 255, 255, 0.24)'; xc.lineWidth = 1.2; xc.stroke();

          const ex = -w * 0.29, ey = -h * 0.02;
          const cg = xc.createRadialGradient(ex, ey, 2, ex, ey, 62);
          cg.addColorStop(0, 'rgba(242, 218, 131, 0.48)');
          cg.addColorStop(1, 'rgba(212, 175, 55, 0)');
          xc.fillStyle = cg; xc.beginPath(); xc.arc(ex, ey, 62, 0, Math.PI * 2); xc.fill();

          // Rotating cryptographic hash verification ring around chip
          xc.save();
          xc.translate(ex, ey);
          xc.rotate(p * Math.PI * 4);
          xc.strokeStyle = 'rgba(242, 218, 131, 0.72)';
          xc.lineWidth = 1.4;
          xc.setLineDash([6, 5]);
          xc.beginPath(); xc.arc(0, 0, 34, 0, Math.PI * 2); xc.stroke();
          xc.restore();

          xc.fillStyle = '#d4af37';
          xc.beginPath(); xc.roundRect(ex - 20, ey - 15, 40, 30, 5); xc.fill();
          xc.strokeStyle = '#090a0b'; xc.lineWidth = 1.4;
          xc.strokeRect(ex - 8, ey - 7, 16, 14);
          // Micro-bus circuit lines to card edges
          xc.beginPath();
          xc.moveTo(ex + 20, ey); xc.lineTo(w * 0.36, ey);
          xc.moveTo(ex + 20, ey - 7); xc.lineTo(w * 0.22, ey - 7); xc.lineTo(w * 0.28, -h * 0.24);
          xc.moveTo(ex + 20, ey + 7); xc.lineTo(w * 0.22, ey + 7); xc.lineTo(w * 0.28, h * 0.24);
          xc.strokeStyle = 'rgba(242, 218, 131, 0.65)'; xc.lineWidth = 1.3; xc.stroke();
        });
      }

      // Layer 3 (Top): Brushed Platinum Armor + Compression Specular Lock Flash
      projectIso(cx, cy, 1.48 * gap, ang, pitch, cw, ch, (w, h) => {
        xc.globalAlpha = lerp(1, 0.9, explode);
        xc.shadowColor = 'rgba(0, 0, 0, 0.78)'; xc.shadowBlur = 34; xc.shadowOffsetY = 18;
        xc.beginPath(); xc.roundRect(-w / 2, -h / 2, w, h, 16);
        xc.save(); xc.clip();
        if (cardMain.ok) xc.drawImage(cardMain.img, -w / 2, -h / 2, w, h);
        const sx = lerp(-w, w, (p * 1.4) % 1.2);
        const lockFlash = ss(0.76, 0.92, p) * (1 - ss(0.92, 1, p)) * 0.38;
        const sg = xc.createLinearGradient(sx - 80, -h / 2, sx + 80, h / 2);
        sg.addColorStop(0, 'rgba(255,255,255,0)');
        sg.addColorStop(0.5, `rgba(255,248,225,${(0.28 + lockFlash).toFixed(2)})`);
        sg.addColorStop(1, 'rgba(255,255,255,0)');
        xc.fillStyle = sg; xc.fillRect(-w / 2, -h / 2, w, h);
        xc.restore();
        xc.strokeStyle = 'rgba(242, 218, 131, 0.68)'; xc.lineWidth = 1.6; xc.stroke();
      });
    };

    const tickXray = () => {
      raf = 0;
      curP += (targetP - curP) * 0.14;
      if (Math.abs(targetP - curP) < 0.0005) curP = targetP;
      drawXray(curP);
      if (curP !== targetP) raf = requestAnimationFrame(tickXray);
    };
    const readXray = () => {
      const r = xraySec.getBoundingClientRect();
      const maxS = Math.max(1, xraySec.offsetHeight - innerHeight);
      targetP = reduced.matches ? 0.52 : cl(-r.top / maxS);
      drawXray(curP);
      if (!raf) raf = requestAnimationFrame(tickXray);
    };
    addEventListener('scroll', readXray, { passive: true });
    addEventListener('resize', readXray);
    readXray();
  }

  // Section 04b: Complex Pinned Rotating Globe + Dual-Card Alternating Relay Tap
  const tapSec = document.querySelector('.tap-pin');
  const tapCanvas = document.querySelector('.tap-canvas');
  const tapItems = [...document.querySelectorAll('.tap-feed li')];
  if (tapSec && tapCanvas) {
    const tc = tapCanvas.getContext('2d');
    let curP = 0, targetP = 0, raf = 0;

    const drawTapCard = (tex, x, y, w, h, rot, sx, sy, alpha, glowAmt) => {
      if (alpha <= 0.01) return;
      tc.save();
      tc.globalAlpha = alpha;
      tc.translate(x, y);
      tc.rotate(rot);
      tc.scale(sx, sy);
      tc.shadowColor = 'rgba(0,0,0,0.8)'; tc.shadowBlur = 42; tc.shadowOffsetY = 20;
      tc.beginPath(); tc.roundRect(-w / 2, -h / 2, w, h, 14);
      tc.save(); tc.clip();
      if (tex && tex.ok) tc.drawImage(tex.img, -w / 2, -h / 2, w, h);
      tc.restore();
      tc.strokeStyle = `rgba(242, 218, 131, ${(0.45 + glowAmt * 0.5).toFixed(2)})`;
      tc.lineWidth = 1.6; tc.stroke();
      tc.restore();
    };

    const drawTap = (p) => {
      const dpr = Math.min(devicePixelRatio || 1, 1.5);
      const W = tapCanvas.clientWidth, H = tapCanvas.clientHeight;
      if (!W || !H) return;
      if (tapCanvas.width !== Math.round(W * dpr) || tapCanvas.height !== Math.round(H * dpr)) {
        tapCanvas.width = Math.round(W * dpr); tapCanvas.height = Math.round(H * dpr);
      }
      tc.setTransform(dpr, 0, 0, dpr, 0, 0);
      tc.clearRect(0, 0, W, H);

      const mobile = W <= 900;
      const cx = mobile ? W * 0.50 : W * 0.525;
      const padY = mobile ? H * 0.56 : H * 0.64;

      // Rotating 3D wireframe meridian globe centered gently behind terminal pad
      const globeR = Math.min(W, H) * 0.34;
      const globeSpin = p * Math.PI * 1.4;
      tc.save();
      tc.strokeStyle = 'rgba(212, 175, 55, 0.11)';
      tc.lineWidth = 1;
      tc.beginPath(); tc.arc(cx, H * 0.50, globeR, 0, Math.PI * 2); tc.stroke();
      for (let i = -2; i <= 2; i++) {
        const yOff = i * globeR * 0.34;
        const rLat = Math.sqrt(Math.max(0, globeR * globeR - yOff * yOff));
        tc.beginPath();
        tc.ellipse(cx, H * 0.50 + yOff, rLat, rLat * 0.22, 0, 0, Math.PI * 2);
        tc.stroke();
      }
      for (let m = 0; m < 4; m++) {
        const a = globeSpin + (m * Math.PI) / 4;
        tc.beginPath();
        tc.ellipse(cx, H * 0.50, Math.max(4, Math.abs(Math.cos(a)) * globeR), globeR, 0, 0, Math.PI * 2);
        tc.stroke();
      }
      tc.restore();

      const tap1Hit = ss(0.24, 0.36, p) * (1 - ss(0.42, 0.56, p));
      const tap2Hit = ss(0.60, 0.72, p) * (1 - ss(0.80, 0.94, p));
      const padHit = Math.max(tap1Hit, tap2Hit);

      // Matte-black Contactless Reader Pad
      const padW = mobile ? 165 : 215, padH = padW * 0.62;
      tc.save();
      tc.translate(cx, padY);
      tc.scale(1, 0.58);
      tc.shadowColor = 'rgba(0,0,0,0.85)'; tc.shadowBlur = 40; tc.shadowOffsetY = 22;
      tc.beginPath(); tc.roundRect(-padW / 2, -padH / 2, padW, padH, 26);
      tc.fillStyle = '#121417'; tc.fill();
      tc.shadowColor = 'transparent';
      tc.strokeStyle = `rgba(242, 218, 131, ${(0.28 + padHit * 0.70).toFixed(2)})`;
      tc.lineWidth = 2; tc.stroke();
      tc.strokeStyle = `rgba(242, 218, 131, ${(0.45 + padHit * 0.55).toFixed(2)})`;
      tc.lineWidth = 2.4; tc.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        tc.beginPath(); tc.arc(-4, 0, 14 + i * 11, -0.7, 0.7); tc.stroke();
      }
      tc.restore();

      // Concentric champagne-gold shockwave bursts on Tap 1 and Tap 2
      [ss(0.28, 0.72, p), ss(0.62, 1.0, p)].forEach((wtBase) => {
        if (wtBase <= 0.01) return;
        for (let i = 0; i < 3; i++) {
          const wt = cl((wtBase - i * 0.14) / 0.72);
          if (wt <= 0 || wt >= 1) continue;
          const wr = 34 + wt * Math.min(W, H) * 0.42;
          tc.save();
          tc.translate(cx, padY);
          tc.scale(1, 0.58);
          tc.beginPath(); tc.arc(0, 0, wr, 0, Math.PI * 2);
          tc.strokeStyle = `rgba(242, 218, 131, ${((1 - wt) * 0.72).toFixed(3)})`;
          tc.lineWidth = 2.2 * (1 - wt * 0.5); tc.stroke();
          tc.restore();
        }
      });

      // Gold laser settlement arcs shooting toward active feed items
      if (!mobile && padHit > 0.05) {
        tc.save();
        tc.strokeStyle = `rgba(242, 218, 131, ${(padHit * 0.55).toFixed(3)})`;
        tc.lineWidth = 1.4;
        tc.setLineDash([5, 7]);
        tc.lineDashOffset = -p * 320;
        const targets = [H * 0.36, H * 0.45, H * 0.54, H * 0.63];
        targets.forEach((ty, i) => {
          if ((i < 2 && tap1Hit > 0.1) || (i >= 2 && tap2Hit > 0.1)) {
            tc.beginPath();
            tc.moveTo(cx + 42, padY - 12);
            tc.quadraticCurveTo(cx + W * 0.14, (padY + ty) * 0.5 - 30, W * 0.72, ty);
            tc.stroke();
          }
        });
        tc.restore();
      }

      const cw = Math.min(mobile ? 210 : 275, W * 0.24);
      const ch = cw * (609 / 960);

      // Card 1 Relay (Vault Gold): sweeps from upper-right -> taps -> exits upper-left
      const in1 = ss(0.02, 0.32, p);
      const out1 = ss(0.40, 0.66, p);
      const a1 = ss(0.02, 0.12, p) * (1 - ss(0.54, 0.66, p));
      const x1 = cx + (1 - in1) * (cw * 0.38) - out1 * (cw * 0.55);
      const y1 = padY - ch * 0.48 - (1 - in1) * (H * 0.22) - out1 * (H * 0.22);
      drawTapCard(cardGold, x1, y1, cw, ch, lerp(0.18, -0.05, in1) - out1 * 0.18, lerp(0.9, 1.04, in1), lerp(0.96, 0.88, tap1Hit), a1, tap1Hit);

      // Card 2 Relay (Centurion Black): enters smoothly from upper-left -> second tap -> settles center
      const in2 = ss(0.44, 0.70, p);
      const settle2 = ss(0.76, 0.96, p);
      const a2 = ss(0.44, 0.56, p);
      const x2 = cx - (1 - in2) * (cw * 0.48);
      const y2 = padY - ch * 0.48 - (1 - in2) * (H * 0.22) - settle2 * (H * 0.14);
      drawTapCard(cardCenturion, x2, y2, cw, ch, lerp(-0.18, 0.04, in2) - settle2 * 0.04, lerp(0.9, 1.05, in2) - settle2 * 0.05, lerp(0.96, 0.88, tap2Hit), a2, tap2Hit);

      const litCount = reduced.matches ? 4 : Math.round(ss(0.28, 0.82, p) * 4);
      tapItems.forEach((li, i) => li.classList.toggle('is-lit', i < litCount));
    };

    const tickTap = () => {
      raf = 0;
      curP += (targetP - curP) * 0.14;
      if (Math.abs(targetP - curP) < 0.0005) curP = targetP;
      drawTap(curP);
      if (curP !== targetP) raf = requestAnimationFrame(tickTap);
    };
    const readTap = () => {
      const r = tapSec.getBoundingClientRect();
      const maxS = Math.max(1, tapSec.offsetHeight - innerHeight);
      targetP = reduced.matches ? 0.52 : cl(-r.top / maxS);
      drawTap(curP);
      if (!raf) raf = requestAnimationFrame(tickTap);
    };
    addEventListener('scroll', readTap, { passive: true });
    addEventListener('resize', readTap);
    readTap();
  }

  // Hero Live Interactive Volumetric Vault Canvas (watchmaker dial, cursor spotlight, anamorphic flare & molten embers)
  (() => {
    const fxCanvas = document.querySelector('.hero-fx');
    const heroPin = document.querySelector('.pin');
    if (!fxCanvas || !heroPin) return;
    const fx = fxCanvas.getContext('2d');
    let W = 0, H = 0, dpr = 1;
    let mx = 0.5, my = 0.5, smx = 0.5, smy = 0.5;
    let tNow = 0, lastTs = performance.now(), raf = 0;

    const embers = Array.from({ length: 58 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.7 + Math.random() * (i % 5 === 0 ? 2.8 : 1.5),
      vy: 0.018 + Math.random() * 0.042,
      vx: (Math.random() - 0.5) * 0.012,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.25 + Math.random() * 0.58,
      hue: Math.random() < 0.35 ? 255 : 230,
    }));
    const bursts = [];

    // Pre-rendered radial ember sprite avoids 58 createRadialGradient allocations per frame
    const emberSprite = document.createElement('canvas');
    emberSprite.width = emberSprite.height = 32;
    const esCtx = emberSprite.getContext('2d');
    const esg = esCtx.createRadialGradient(16, 16, 0, 16, 16, 16);
    esg.addColorStop(0, 'rgba(255, 248, 205, 1)');
    esg.addColorStop(0.45, 'rgba(242, 174, 52, 0.55)');
    esg.addColorStop(1, 'rgba(217, 120, 20, 0)');
    esCtx.fillStyle = esg;
    esCtx.fillRect(0, 0, 32, 32);

    const resizeFx = () => {
      dpr = Math.min(devicePixelRatio || 1, 1.5);
      W = fxCanvas.clientWidth || innerWidth;
      H = fxCanvas.clientHeight || innerHeight;
      fxCanvas.width = Math.round(W * dpr);
      fxCanvas.height = Math.round(H * dpr);
    };
    resizeFx();

    const spawnBurst = (nx, ny) => {
      if (reduced.matches) return;
      for (let i = 0; i < 18; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 40 + Math.random() * 140;
        bursts.push({
          x: nx * W, y: ny * H,
          px: nx * W, py: ny * H,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 35,
          life: 0.45 + Math.random() * 0.45,
          age: 0,
        });
      }
    };

    const drawFrame = (ts) => {
      raf = 0;
      const dt = Math.min(0.05, Math.max(0.004, (ts - lastTs) / 1000));
      lastTs = ts;
      const pinRect = heroPin.getBoundingClientRect();
      if (pinRect.bottom < 0) return;

      tNow += dt;
      smx += (mx - smx) * Math.min(1, dt * 6.5);
      smy += (my - smy) * Math.min(1, dt * 6.5);

      const scrollP = cl(-pinRect.top / Math.max(1, heroPin.offsetHeight - innerHeight));
      const heroVis = 1 - ss(0.18, 0.44, scrollP);

      fx.setTransform(dpr, 0, 0, dpr, 0, 0);
      fx.clearRect(0, 0, W, H);
      if (heroVis <= 0.01) return;

      const cx = W * 0.5;
      const cy = H * 0.50;
      const dialR = Math.min(W, H) * 0.43;

      fx.save();
      fx.globalAlpha = heroVis;

      // 1. Live cursor-tracked warm champagne-gold volumetric spotlight
      const sx = lerp(W * 0.22, W * 0.78, smx);
      const sy = lerp(H * 0.22, H * 0.72, smy);
      const spot = fx.createRadialGradient(sx, sy, 12, sx, sy, Math.max(W, H) * 0.40);
      spot.addColorStop(0, 'rgba(255, 232, 160, 0.14)');
      spot.addColorStop(0.45, 'rgba(217, 169, 56, 0.06)');
      spot.addColorStop(1, 'rgba(7, 8, 10, 0)');
      fx.globalCompositeOperation = 'lighter';
      fx.fillStyle = spot;
      fx.fillRect(0, 0, W, H);

      // 2. Crisp precision watchmaker / bank-vault dial counter-rotating behind card
      fx.globalCompositeOperation = 'source-over';
      const spin1 = tNow * 0.055 + (smx - 0.5) * 0.28;
      const spin2 = -tNow * 0.038 - (smx - 0.5) * 0.18;

      fx.save();
      fx.translate(cx, cy);
      fx.rotate(spin1);
      fx.strokeStyle = 'rgba(246, 223, 140, 0.16)';
      fx.lineWidth = 1;
      fx.beginPath();
      fx.arc(0, 0, dialR, 0, Math.PI * 2);
      fx.stroke();

      // 72 micro-engraved bezel ticks
      for (let i = 0; i < 72; i++) {
        const a = (i / 72) * Math.PI * 2;
        const major = i % 9 === 0;
        const rIn = dialR - (major ? 18 : 8);
        fx.strokeStyle = major ? 'rgba(246, 223, 140, 0.58)' : 'rgba(246, 223, 140, 0.26)';
        fx.lineWidth = major ? 1.6 : 0.95;
        fx.beginPath();
        fx.moveTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
        fx.lineTo(Math.cos(a) * dialR, Math.sin(a) * dialR);
        fx.stroke();
      }
      // 4 glowing orbital quadrant arcs
      fx.strokeStyle = 'rgba(255, 240, 185, 0.42)';
      fx.lineWidth = 1.9;
      for (let q = 0; q < 4; q++) {
        const a0 = q * Math.PI * 0.5 + 0.18;
        fx.beginPath();
        fx.arc(0, 0, dialR + 12, a0, a0 + 0.52);
        fx.stroke();
      }
      fx.restore();

      fx.save();
      fx.translate(cx, cy);
      fx.rotate(spin2);
      fx.setLineDash([4, 10]);
      fx.strokeStyle = 'rgba(246, 223, 140, 0.28)';
      fx.lineWidth = 1.2;
      fx.beginPath();
      fx.arc(0, 0, dialR * 0.78, 0, Math.PI * 2);
      fx.stroke();
      fx.setLineDash([]);
      fx.restore();

      // 3. Razor-thin anamorphic golden optical streak grazing the top bezel of centerpiece
      fx.globalCompositeOperation = 'lighter';
      const streakY = H * 0.355 + (smy - 0.5) * 14;
      const streakGrad = fx.createLinearGradient(cx - W * 0.38, streakY, cx + W * 0.38, streakY);
      streakGrad.addColorStop(0, 'rgba(255, 235, 165, 0)');
      streakGrad.addColorStop(0.5, 'rgba(255, 242, 192, 0.34)');
      streakGrad.addColorStop(1, 'rgba(255, 235, 165, 0)');
      fx.fillStyle = streakGrad;
      fx.fillRect(cx - W * 0.38, streakY - 1.2, W * 0.76, 2.4);

      // 4. Depth-sorted floating molten gold embers & micro-sparks (pre-rendered sprite stamp)
      for (let i = 0; i < embers.length; i++) {
        const e = embers[i];
        if (!reduced.matches) {
          e.y -= e.vy * dt;
          e.x += (e.vx + Math.sin(tNow * 0.9 + e.phase) * 0.008) * dt;
          if (e.y < -0.04) { e.y = 1.04; e.x = Math.random(); }
          if (e.x < -0.04) e.x = 1.04;
          if (e.x > 1.04) e.x = -0.04;
        }
        const px = e.x * W + (smx - 0.5) * (e.r * -14);
        const py = e.y * H + (smy - 0.5) * (e.r * -10);
        const twinkle = 0.6 + 0.4 * Math.sin(tNow * 2.8 + e.phase);
        const rad = e.r * 4.5;
        fx.globalAlpha = heroVis * Math.min(1, e.alpha * 1.35) * twinkle;
        fx.drawImage(emberSprite, px - rad, py - rad, rad * 2, rad * 2);
      }
      fx.globalAlpha = heroVis;

      // 5. Click spark bursts off the vault center
      fx.lineCap = 'round';
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        b.age += dt;
        if (b.age >= b.life) { bursts.splice(i, 1); continue; }
        b.px = b.x; b.py = b.y;
        b.vx *= Math.pow(0.4, dt);
        b.vy -= 90 * dt;
        b.x += b.vx * dt; b.y += b.vy * dt;
        const a = 1 - b.age / b.life;
        fx.strokeStyle = `rgba(255, ${Math.round(160 + 88 * a)}, ${Math.round(60 + 130 * a)}, ${(0.9 * a).toFixed(3)})`;
        fx.lineWidth = 1.6 * a + 0.4;
        fx.beginPath();
        fx.moveTo(b.px, b.py);
        fx.lineTo(b.x, b.y);
        fx.stroke();
      }

      fx.restore();
      if (!reduced.matches && heroPin.getBoundingClientRect().bottom >= 0) {
        raf = requestAnimationFrame(drawFrame);
      }
    };

    const wakeFx = () => {
      if (!raf && heroPin.getBoundingClientRect().bottom >= 0) {
        lastTs = performance.now();
        raf = requestAnimationFrame(drawFrame);
      }
    };

    addEventListener('pointermove', (e) => {
      mx = cl(e.clientX / Math.max(1, innerWidth));
      my = cl(e.clientY / Math.max(1, innerHeight));
      wakeFx();
    }, { passive: true });
    addEventListener('pointerdown', (e) => {
      if (heroPin.getBoundingClientRect().bottom < 0) return;
      spawnBurst(cl(e.clientX / Math.max(1, innerWidth)), cl(e.clientY / Math.max(1, innerHeight)));
      wakeFx();
    }, { passive: true });
    addEventListener('scroll', wakeFx, { passive: true });
    addEventListener('resize', () => { resizeFx(); wakeFx(); });
    wakeFx();
  })();

  // Section 03 Security: Scroll-Driven Leather Wallet -> 5-Card Luxury Fan Pattern
  const walletCanvas = document.querySelector('.wallet-canvas');
  const secEl = document.getElementById('security');
  if (walletCanvas && secEl) {
    const wc = walletCanvas.getContext('2d');
    const BASE = 1024;
    const SLOT_ANGLE = -26.2 * Math.PI / 180;
    const OUT_ANGLE = SLOT_ANGLE - Math.PI * 0.5;
    const OUT_X = Math.cos(OUT_ANGLE);
    const OUT_Y = Math.sin(OUT_ANGLE);

    // Define each card's emergence staging & sculpted curved pattern above the alligator leather wallet
    const walletCards = [
      { asset: cardFloral,    delay: 0.00, span: 0.56, stepIdx: 4, fx: 230, fy: 325, fAng: -36, fScale: 0.84, glow: '#ffffff' },
      { asset: cardBotanical, delay: 0.11, span: 0.56, stepIdx: 3, fx: 368, fy: 256, fAng: -19, fScale: 0.90, glow: '#d4af37' },
      { asset: cardCenturion, delay: 0.22, span: 0.56, stepIdx: 2, fx: 518, fy: 228, fAng: -3,  fScale: 0.96, glow: '#f2da83' },
      { asset: cardGold,      delay: 0.33, span: 0.56, stepIdx: 1, fx: 668, fy: 262, fAng: 15,  fScale: 0.91, glow: '#f2da83' },
      { asset: cardMain,      delay: 0.44, span: 0.56, stepIdx: 0, fx: 800, fy: 332, fAng: 32,  fScale: 0.86, glow: '#e5e7ea' },
    ];

    let curP = 0, targetP = 0;
    let ptrX = 0, ptrY = 0, curPtrX = 0, curPtrY = 0;
    let raf = 0;
    let lastTs = performance.now();

    const drawStage = (p, px, py) => {
      const dpr = Math.min(devicePixelRatio || 1, 1.5);
      const cwCss = walletCanvas.clientWidth;
      const chCss = walletCanvas.clientHeight;
      if (!cwCss || !chCss) return;
      const bw = Math.round(cwCss * dpr);
      const bh = Math.round(chCss * dpr);
      if (walletCanvas.width !== bw || walletCanvas.height !== bh) {
        walletCanvas.width = bw;
        walletCanvas.height = bh;
      }

      const S = Math.min(cwCss, chCss) / BASE;
      wc.setTransform(dpr * S, 0, 0, dpr * S, 0, 0);
      wc.clearRect(0, 0, BASE, BASE);

      // Reveal steadily across the full #security scroll window without rushing
      const bloom = reduced.matches ? 0.96 : ss(0.04, 0.98, p);

      // 1. Luxury dark veined obsidian marble + alligator wallet background
      if (walletBg.ok) {
        wc.drawImage(walletBg.img, 0, 0, BASE, BASE);
      }

      // Warm champagne spotlight & fine architectural pattern rings blossoming behind fanned cards
      const fanGlow = ss(0.28, 0.9, bloom);
      if (fanGlow > 0.01) {
        wc.save();
        const rad = wc.createRadialGradient(512, 275, 20, 512, 310, 420);
        rad.addColorStop(0, `rgba(212, 175, 55, ${(0.22 * fanGlow).toFixed(3)})`);
        rad.addColorStop(0.55, `rgba(242, 218, 131, ${(0.06 * fanGlow).toFixed(3)})`);
        rad.addColorStop(1, 'rgba(18, 20, 23, 0)');
        wc.fillStyle = rad;
        wc.fillRect(0, 0, BASE, BASE);

        wc.strokeStyle = `rgba(242, 218, 131, ${(0.18 * fanGlow).toFixed(3)})`;
        wc.lineWidth = 1.4;
        [245, 318].forEach((rArc) => {
          wc.beginPath();
          wc.arc(518, 465, rArc, -2.55, -0.58);
          wc.stroke();
        });
        wc.restore();
      }

      // 2. Clip cards cleanly inside interior pocket cavity + open top sky (prevents bottom poke-out when tucked)
      wc.save();
      wc.beginPath();
      wc.moveTo(0, 0);
      wc.lineTo(BASE, 0);
      wc.lineTo(BASE, BASE);
      wc.lineTo(758, 534);
      wc.lineTo(432, 706);
      wc.lineTo(256, 586);
      wc.lineTo(0, 586);
      wc.closePath();
      wc.clip();

      const cardBaseW = 286;
      const cardBaseH = cardBaseW * (609 / 960);

      walletCards.forEach((cfg) => {
        if (!cfg.asset.ok) return;
        const t = cl((bloom - cfg.delay) / cfg.span);
        const pull = ss(0.0, 0.54, t);     // Slide deliberately perpendicular straight out of stitched leather slot
        const fan = ss(0.36, 1.0, t);      // Curve smoothly into luxury fan mosaic once clear of lip

        // Deep inside slot at rest (Platinum front card peeks slightly higher like original photo)
        const startDepth = -18 + cfg.stepIdx * -8;
        const slotX = 472 + OUT_X * (startDepth + pull * 165);
        const slotY = 508 + OUT_Y * (startDepth + pull * 165);

        const targetX = cfg.fx + px * (10 + cfg.fScale * 6) * fan;
        const targetY = cfg.fy + py * (8 + cfg.fScale * 5) * fan;
        const x = lerp(slotX, targetX, fan);
        const y = lerp(slotY, targetY, fan);

        const fanRad = (cfg.fAng * Math.PI / 180) + px * 0.04 * fan;
        const rot = lerp(SLOT_ANGLE, fanRad, fan);
        const scale = lerp(0.95 - cfg.stepIdx * 0.015, cfg.fScale, fan);

        const w = cardBaseW * scale;
        const h = cardBaseH * scale;
        const cornerR = 13 * scale;

        wc.save();
        wc.translate(x, y);
        wc.rotate(rot);

        // Subtle depth cast shadow (capped blur keeps 60fps smooth on Retina Macs)
        wc.shadowColor = `rgba(0, 0, 0, ${(0.58 + fan * 0.28).toFixed(2)})`;
        wc.shadowBlur = 10 + fan * 8;
        wc.shadowOffsetY = 5 + fan * 9;

        wc.beginPath();
        wc.roundRect(-w * 0.5, -h * 0.5, w, h, cornerR);
        wc.fillStyle = '#0c0d10';
        wc.fill();
        wc.shadowColor = 'transparent';

        wc.save();
        wc.beginPath();
        wc.roundRect(-w * 0.5, -h * 0.5, w, h, cornerR);
        wc.clip();
        wc.drawImage(cfg.asset.img, -w * 0.5, -h * 0.5, w, h);

        // Realistic dark leather slot contact shadow near bottom edge while emerging through the wallet slot
        const pocketDark = 1 - ss(0.35, 0.72, t);
        if (pocketDark > 0.02) {
          const sg = wc.createLinearGradient(0, -h * 0.08, 0, h * 0.52);
          sg.addColorStop(0, 'rgba(0, 0, 0, 0)');
          sg.addColorStop(0.58, `rgba(6, 7, 9, ${(0.42 * pocketDark).toFixed(3)})`);
          sg.addColorStop(1, `rgba(2, 3, 4, ${(0.86 * pocketDark).toFixed(3)})`);
          wc.fillStyle = sg;
          wc.fillRect(-w * 0.5, -h * 0.5, w, h);
        }

        // Dynamic metallic specular glint sweeping across fanned cards on scroll + pointer tilt
        if (fan > 0.05) {
          const sheenX = lerp(-w * 0.8, w * 0.8, cl(0.45 + bloom * 0.4 + px * 0.25));
          const sh = wc.createLinearGradient(sheenX - 65, -h * 0.5, sheenX + 65, h * 0.5);
          sh.addColorStop(0, 'rgba(255, 255, 255, 0)');
          sh.addColorStop(0.5, `rgba(255, 246, 212, ${(0.18 * fan).toFixed(3)})`);
          sh.addColorStop(1, 'rgba(255, 255, 255, 0)');
          wc.fillStyle = sh;
          wc.fillRect(-w * 0.5, -h * 0.5, w, h);
        }
        wc.restore();

        // Crisp bevel rim accent on emerged floating cards
        wc.strokeStyle = cfg.glow === '#f2da83'
          ? `rgba(242, 218, 131, ${(0.28 + 0.38 * fan).toFixed(2)})`
          : `rgba(255, 255, 255, ${(0.20 + 0.24 * fan).toFixed(2)})`;
        wc.lineWidth = 1.25;
        wc.beginPath();
        wc.roundRect(-w * 0.5, -h * 0.5, w, h, cornerR);
        wc.stroke();

        wc.restore();
      });
      wc.restore();

      // 3. Stitched glossy alligator leather front pocket lip overlay (genuinely occludes tucked card tails!)
      if (walletLip.ok) {
        wc.drawImage(walletLip.img, 0, 0, BASE, BASE);
      }
    };

    const tickWallet = (ts = performance.now()) => {
      raf = 0;
      const dt = Math.min(0.05, Math.max(0.004, (ts - lastTs) / 1000));
      lastTs = ts;
      const pLerp = 1 - Math.exp(-3.4 * dt);
      const ptrLerp = 1 - Math.exp(-7.0 * dt);
      curP += (targetP - curP) * pLerp;
      curPtrX += (ptrX - curPtrX) * ptrLerp;
      curPtrY += (ptrY - curPtrY) * ptrLerp;
      const doneP = Math.abs(targetP - curP) < 0.0006;
      const donePtr = Math.abs(ptrX - curPtrX) < 0.002 && Math.abs(ptrY - curPtrY) < 0.002;
      if (doneP) curP = targetP;
      if (donePtr) { curPtrX = ptrX; curPtrY = ptrY; }
      drawStage(curP, curPtrX, curPtrY);
      if (!doneP || !donePtr) raf = requestAnimationFrame(tickWallet);
    };

    const updateWalletTarget = () => {
      const r = secEl.getBoundingClientRect();
      targetP = reduced.matches ? 0.96 : cl((innerHeight * 0.86 - r.top) / (innerHeight * 1.02));
      if (!raf) {
        lastTs = performance.now();
        raf = requestAnimationFrame(tickWallet);
      }
    };

    addEventListener('scroll', updateWalletTarget, { passive: true });
    addEventListener('resize', () => {
      drawStage(curP, curPtrX, curPtrY);
      updateWalletTarget();
    });
    addEventListener('pointermove', (e) => {
      if (reduced.matches) return;
      const r = secEl.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      ptrX = cl(e.clientX / Math.max(1, innerWidth), 0, 1) * 2 - 1;
      ptrY = cl(e.clientY / Math.max(1, innerHeight), 0, 1) * 2 - 1;
      if (!raf) raf = requestAnimationFrame(tickWallet);
    }, { passive: true });

    [walletBg, walletLip, cardMain, cardGold, cardCenturion, cardBotanical, cardFloral].forEach((a) => {
      if (a && a.img) a.img.addEventListener('load', () => drawStage(curP, curPtrX, curPtrY));
    });
    updateWalletTarget();
  }

  // Section 03a: Money Talks Interactive Dragon-Flame Paper Burn Reveal
  (() => {
    const stage = document.getElementById('money-stage');
    const canvas = document.getElementById('money-canvas');
    if (!stage || !canvas) return;
    const mc = canvas.getContext('2d');
    const pctEl = document.getElementById('burn-pct');
    const barEl = document.getElementById('burn-bar');
    const stateEl = document.getElementById('burn-state');
    const badgeEl = document.getElementById('money-badge');
    const burnAllBtn = document.getElementById('money-burn-all');
    const resetBtn = document.getElementById('money-reset');

    const W = 1344, H = 756;
    const GW = 336, GH = 189;
    const TOTAL = GW * GH;
    const FULL_ENGULF_THRESHOLD = 0.52;

    const burn = new Float32Array(TOTAL);
    const heat = new Float32Array(TOTAL);
    const nextHeat = new Float32Array(TOTAL);
    const noise = new Float32Array(TOTAL);

    // Multi-octave organic fiber noise for serrated charcoal tear edges
    const hash2 = (x, y) => {
      const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
      return h - Math.floor(h);
    };
    const vnoise = (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y);
      const xf = x - xi, yf = y - yi;
      const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      const a = hash2(xi, yi), b = hash2(xi + 1, yi);
      const c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
      return lerp(lerp(a, b, u), lerp(c, d, u), v);
    };
    for (let y = 0; y < GH; y++) {
      for (let x = 0; x < GW; x++) {
        const n = vnoise(x * 0.06, y * 0.06) * 0.55
                + vnoise(x * 0.14 + 17, y * 0.14 + 9) * 0.30
                + vnoise(x * 0.34 + 41, y * 0.34 + 27) * 0.15;
        noise[y * GW + x] = n * 2 - 1;
      }
    }

    // Offscreen mask + cover layers for clean crisp alpha punchout and glowing ember edges
    const holeMaskC = document.createElement('canvas');
    holeMaskC.width = GW; holeMaskC.height = GH;
    const holeCtx = holeMaskC.getContext('2d');
    const holeImgData = holeCtx.createImageData(GW, GH);

    const emberMaskC = document.createElement('canvas');
    emberMaskC.width = GW; emberMaskC.height = GH;
    const emberCtx = emberMaskC.getContext('2d');
    const emberImgData = emberCtx.createImageData(GW, GH);

    const workCoverC = document.createElement('canvas');
    workCoverC.width = W; workCoverC.height = H;
    const workCtx = workCoverC.getContext('2d');

    const sparks = [];
    const smoke = [];
    const ashes = [];

    let fullEngulf = false;
    let isComplete = false;
    let isDragging = false;
    let lastPt = null;
    let ptrNX = 0.5, ptrNY = 0.5;
    let smoothPtrX = 0.5, smoothPtrY = 0.5;
    let blastFlash = 0;
    let blastX = W * 0.5, blastY = H * 0.5;
    let burnFrac = 0;
    let animTime = 0;
    let lastUiFrac = -1;
    let dirtyMask = true;
    let raf = 0;
    let prevTs = performance.now();

    const spawnSparks = (cx, cy, count, power = 1) => {
      if (reduced.matches || sparks.length > 260) return;
      for (let i = 0; i < count; i++) {
        const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 2.2;
        const spd = (55 + Math.random() * 190) * power;
        sparks.push({
          x: cx + (Math.random() - 0.5) * 18,
          y: cy + (Math.random() - 0.5) * 18,
          px: cx, py: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 35,
          life: 0.38 + Math.random() * 0.55,
          age: 0,
          size: 1.4 + Math.random() * 2.6,
        });
      }
      if (Math.random() < 0.72 && smoke.length < 70) {
        smoke.push({
          x: cx + (Math.random() - 0.5) * 24,
          y: cy + (Math.random() - 0.5) * 16,
          vx: (Math.random() - 0.5) * 22,
          vy: -28 - Math.random() * 44,
          r: 14 + Math.random() * 22,
          life: 1.1 + Math.random() * 0.9,
          age: 0,
          a: 0.16 + Math.random() * 0.12,
        });
      }
      if (Math.random() < 0.55 && ashes.length < 95) {
        ashes.push({
          x: cx + (Math.random() - 0.5) * 24,
          y: cy + (Math.random() - 0.5) * 20,
          vx: (Math.random() - 0.5) * 48,
          vy: -25 + Math.random() * 68,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 6,
          w: 2.5 + Math.random() * 3.5,
          h: 1.5 + Math.random() * 2.2,
          life: 1.0 + Math.random() * 0.9,
          age: 0,
        });
      }
    };

    const injectFire = (nx, ny, radiusPx, heatAmt, isClickBurst = false) => {
      if (isComplete) return;
      const gcx = nx * GW;
      const gcy = ny * GH;
      const baseR = (radiusPx / W) * GW;
      const maxR = Math.ceil(baseR * 1.55);
      const x0 = Math.max(0, Math.floor(gcx - maxR));
      const x1 = Math.min(GW - 1, Math.ceil(gcx + maxR));
      const y0 = Math.max(0, Math.floor(gcy - maxR));
      const y1 = Math.min(GH - 1, Math.ceil(gcy + maxR));
      const seed = animTime * 7.3 + gcx * 0.13;

      for (let gy = y0; gy <= y1; gy++) {
        for (let gx = x0; gx <= x1; gx++) {
          const dx = gx - gcx, dy = gy - gcy;
          const dist = Math.hypot(dx, dy);
          if (dist > maxR) continue;
          const idx = gy * GW + gx;
          const ang = Math.atan2(dy, dx);
          const jagged = 1 + 0.34 * noise[idx]
                       + 0.13 * Math.sin(ang * 5 + seed)
                       + 0.08 * Math.cos(ang * 9 - seed * 1.4);
          const effR = baseR * jagged;
          if (dist >= effR) continue;
          const f = 1 - dist / effR;
          if (isClickBurst && f > 0.24) {
            burn[idx] = Math.max(burn[idx], Math.min(1, 0.56 + f * 0.52));
          } else if (f > 0.42) {
            burn[idx] = Math.max(burn[idx], Math.min(1, 0.48 + f * 0.55));
          }
          const hBoost = heatAmt * (0.38 + 0.72 * Math.sqrt(f));
          heat[idx] = Math.max(heat[idx], hBoost);
        }
      }

      const cxW = nx * W, cyH = ny * H;
      blastX = cxW; blastY = cyH;
      blastFlash = Math.min(1.2, blastFlash + (isClickBurst ? 0.85 : 0.42));
      spawnSparks(cxW, cyH, isClickBurst ? 18 : 6, isClickBurst ? 1.15 : 0.85);
      dirtyMask = true;
      heatActive = true;
      wake();
    };

    const triggerFullEngulf = (cx = 0.5, cy = 0.5) => {
      if (isComplete) return;
      fullEngulf = true;
      injectFire(cx, cy, 130, 1.35, true);
      for (let i = 0; i < TOTAL; i++) {
        if (burn[i] > 0.18 && burn[i] < 0.88) {
          heat[i] = Math.max(heat[i], 1.15);
        }
      }
      stage.classList.add('is-ignited');
      dirtyMask = true;
      heatActive = true;
      wake();
    };

    const resetBurn = () => {
      burn.fill(0);
      heat.fill(0);
      nextHeat.fill(0);
      sparks.length = 0;
      smoke.length = 0;
      ashes.length = 0;
      fullEngulf = false;
      heatActive = false;
      isComplete = false;
      burnFrac = 0;
      blastFlash = 0;
      dirtyMask = true;
      stage.classList.remove('is-ignited', 'is-revealed');
      stage.style.transform = '';
      if (badgeEl) badgeEl.classList.remove('is-hidden');
      if (resetBtn) resetBtn.hidden = true;
      if (burnAllBtn) burnAllBtn.hidden = false;
      syncHud(true);
      wake();
    };

    const syncHud = (force = false) => {
      const pct = isComplete ? 100 : Math.min(99, Math.round(burnFrac * 100));
      if (!force && pct === lastUiFrac) return;
      lastUiFrac = pct;
      if (pctEl) pctEl.textContent = `${pct}%`;
      if (barEl) barEl.style.transform = `scaleX(${(pct / 100).toFixed(3)})`;
      if (stateEl) {
        if (pct === 0) stateEl.textContent = 'Click & drag dragon flame to burn';
        else if (isComplete) stateEl.textContent = 'Gold $100 Reserve Exposed';
        else if (fullEngulf) stateEl.textContent = 'Wildfire engulfing remaining cover...';
        else if (pct >= 40) stateEl.textContent = `${52 - pct > 0 ? `${52 - pct}% more` : 'Threshold reached'} to engulf full note`;
        else stateEl.textContent = 'Keep dragging dragon flame across sheet';
      }
      if (badgeEl && pct >= 4) badgeEl.classList.add('is-hidden');
      if (resetBtn) resetBtn.hidden = pct === 0;
      if (burnAllBtn) burnAllBtn.hidden = isComplete || fullEngulf;
    };

    const rebuildMaskBuffers = () => {
      const hd = holeImgData.data;
      const ed = emberImgData.data;
      let burnedCount = 0;

      for (let i = 0; i < TOTAL; i++) {
        const b = burn[i];
        const h = heat[i];
        const p4 = i * 4;

        // Remaining cover opacity (0 where burned cleanly away, 255 where paper intact)
        let coverAlpha = 255;
        if (b >= 0.72) {
          coverAlpha = 0;
          burnedCount++;
        } else if (b > 0.50) {
          coverAlpha = Math.round(255 * (1 - cl((b - 0.50) / 0.22)));
        }
        hd[p4] = 255;
        hd[p4 + 1] = 255;
        hd[p4 + 2] = 255;
        hd[p4 + 3] = coverAlpha;

        // Char soot + incandescent glowing ember border around active burn front
        if (b > 0.14 && b < 0.86 && (b < 0.72 || h > 0.06)) {
          const glow = cl(h * 1.15);
          if (glow > 0.10) {
            const hot = cl((glow - 0.10) / 0.90);
            ed[p4]     = Math.round(lerp(90, 255, Math.min(1, hot * 1.6)));
            ed[p4 + 1] = Math.round(lerp(24, 215, Math.pow(hot, 1.15)));
            ed[p4 + 2] = Math.round(lerp(4,  112, Math.pow(hot, 2.2)));
            ed[p4 + 3] = Math.round(240 * cl(glow * (1 - Math.abs(b - 0.58) * 1.8)));
          } else {
            // Cooled dark charcoal ash & toasted sepia edge
            const charBand = 1 - Math.abs(b - 0.45) / 0.30;
            ed[p4] = 16; ed[p4 + 1] = 11; ed[p4 + 2] = 9;
            ed[p4 + 3] = Math.round(185 * cl(charBand));
          }
        } else {
          ed[p4 + 3] = 0;
        }
      }

      holeCtx.putImageData(holeImgData, 0, 0);
      emberCtx.putImageData(emberImgData, 0, 0);
      burnFrac = burnedCount / TOTAL;

      if (!fullEngulf && burnFrac >= FULL_ENGULF_THRESHOLD) {
        fullEngulf = true;
        stage.classList.add('is-ignited');
        for (let i = 0; i < TOTAL; i++) {
          if (burn[i] > 0.15 && burn[i] < 0.90) heat[i] = Math.max(heat[i], 1.25);
        }
      }
      if (fullEngulf && burnFrac >= 0.992 && !isComplete) {
        isComplete = true;
        burn.fill(1);
        heat.fill(0);
        burnFrac = 1;
        stage.classList.remove('is-ignited');
        stage.classList.add('is-revealed');
      }
      dirtyMask = false;
      syncHud();
    };

    const drawGlintEye = (g, ex, ey, rSize, alpha) => {
      if (alpha <= 0.01) return;
      const offX = (smoothPtrX - 0.5) * 3.0;
      const offY = (smoothPtrY - 0.5) * 2.0;
      g.save();
      g.globalCompositeOperation = 'lighter';
      const rg = g.createRadialGradient(ex + offX, ey + offY, 0.4, ex + offX, ey + offY, rSize);
      rg.addColorStop(0, `rgba(255, 240, 175, ${(0.52 * alpha).toFixed(3)})`);
      rg.addColorStop(0.45, `rgba(242, 194, 78, ${(0.22 * alpha).toFixed(3)})`);
      rg.addColorStop(1, 'rgba(212, 140, 30, 0)');
      g.fillStyle = rg;
      g.beginPath();
      g.arc(ex + offX, ey + offY, rSize, 0, Math.PI * 2);
      g.fill();
      g.restore();
    };

    let lastMaskRebuild = 0;
    let heatActive = false;

    const render = () => {
      const dpr = Math.min(devicePixelRatio || 1, 1.25);
      const cw = canvas.clientWidth, ch = canvas.clientHeight;
      if (!cw || !ch) return;
      const bw = Math.round(cw * dpr), bh = Math.round(ch * dpr);
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw; canvas.height = bh;
      }

      if (dirtyMask) {
        const now = performance.now();
        if (now - lastMaskRebuild >= 32 || !heatActive) {
          rebuildMaskBuffers();
          lastMaskRebuild = now;
        }
      }

      mc.setTransform(bw / W, 0, 0, bh / H, 0, 0);
      mc.clearRect(0, 0, W, H);

      // 1. Exact floating black & 24K gold $100 banknote (no rectangular grey halo or box outside bill bounds!)
      const BX = 24, BY = 114, BW = 1288, BH = 520;
      if (burnFrac > 0.02 || isComplete) {
        // Soft warm ambient gold backlight breathing purely behind the floating banknote
        mc.save();
        const haloAlpha = isComplete ? 0.22 : 0.16 * cl(burnFrac * 1.4);
        const halo = mc.createRadialGradient(BX + BW * 0.5, BY + BH * 0.5, 40, BX + BW * 0.5, BY + BH * 0.5, BW * 0.58);
        halo.addColorStop(0, `rgba(217, 169, 56, ${haloAlpha.toFixed(3)})`);
        halo.addColorStop(0.58, `rgba(184, 128, 32, ${(haloAlpha * 0.34).toFixed(3)})`);
        halo.addColorStop(1, 'rgba(7, 8, 10, 0)');
        mc.fillStyle = halo;
        mc.fillRect(0, 0, W, H);
        mc.restore();
      }

      if (mtBill.ok) {
        mc.save();
        mc.beginPath();
        mc.roundRect(BX, BY, BW, BH, 4);
        mc.fillStyle = '#07080a';
        mc.fill();

        mc.beginPath();
        mc.roundRect(BX, BY, BW, BH, 4);
        mc.clip();
        mc.drawImage(mtBill.img, 0, 0, W, H);

        // Live Franklin eye reflections + 24K gold foil shimmer + firelight bounce strictly INSIDE banknote edges
        if (burnFrac > 0.02 || isComplete) {
          const expVis = cl(burnFrac * 1.4);
          drawGlintEye(mc, 526, 282, 11, 0.68 * expVis);
          drawGlintEye(mc, 618, 285, 11, 0.68 * expVis);

          mc.save();
          mc.globalCompositeOperation = 'lighter';
          const sx = lerp(BX - 240, BX + BW + 240, smoothPtrX);
          const foilGrad = mc.createLinearGradient(sx - 180, BY, sx + 180, BY + BH);
          foilGrad.addColorStop(0, 'rgba(255, 240, 180, 0)');
          foilGrad.addColorStop(0.5, `rgba(255, 232, 152, ${(0.12 + 0.08 * (isComplete ? 1 : 0)).toFixed(3)})`);
          foilGrad.addColorStop(1, 'rgba(255, 240, 180, 0)');
          mc.fillStyle = foilGrad;
          mc.fillRect(BX, BY, BW, BH);
          mc.restore();
        }

        if (blastFlash > 0.02) {
          mc.save();
          mc.globalCompositeOperation = 'lighter';
          const fg = mc.createRadialGradient(blastX, blastY, 8, blastX, blastY, 240);
          fg.addColorStop(0, `rgba(255, 180, 72, ${(0.38 * Math.min(1, blastFlash)).toFixed(3)})`);
          fg.addColorStop(0.45, `rgba(255, 96, 22, ${(0.16 * Math.min(1, blastFlash)).toFixed(3)})`);
          fg.addColorStop(1, 'rgba(255, 80, 0, 0)');
          mc.fillStyle = fg;
          mc.fillRect(BX, BY, BW, BH);
          mc.restore();
        }
        mc.restore();
      }

      // 2. Dark "MONEY TALKS" torn paper cover + jagged burned cutouts + glowing ember rim
      if (!isComplete && mtCover.ok) {
        workCtx.globalCompositeOperation = 'source-over';
        workCtx.clearRect(0, 0, W, H);
        workCtx.drawImage(mtCover.img, 0, 0, W, H);

        // Live Franklin eye glints peeking through original torn slit before burned away
        drawGlintEye(workCtx, 676, 444, 15, 0.72 * (1 - cl(burnFrac * 1.8)));
        drawGlintEye(workCtx, 826, 456, 14, 0.72 * (1 - cl(burnFrac * 1.8)));

        // Subtle soot char darkening right inside unburned paper perimeter
        workCtx.save();
        workCtx.imageSmoothingEnabled = true;
        workCtx.globalCompositeOperation = 'source-atop';
        workCtx.drawImage(emberMaskC, 0, 0, W, H);
        workCtx.restore();

        // Smoothly cut burned holes out of cover paper
        workCtx.save();
        workCtx.imageSmoothingEnabled = true;
        workCtx.globalCompositeOperation = 'destination-in';
        workCtx.drawImage(holeMaskC, 0, 0, W, H);
        workCtx.restore();

        mc.drawImage(workCoverC, 0, 0, W, H);

        // Incandescent molten ember glow along burning rim
        mc.save();
        mc.imageSmoothingEnabled = true;
        mc.globalCompositeOperation = 'lighter';
        mc.drawImage(emberMaskC, 0, 0, W, H);
        mc.restore();
      }

      // 3. Soft smoke wisps, floating charred ash flakes, and glowing upward sparks
      for (let i = 0; i < smoke.length; i++) {
        const sm = smoke[i];
        const t = sm.age / sm.life;
        const a = sm.a * Math.sin(t * Math.PI);
        if (a <= 0.004) continue;
        const rNow = sm.r * (0.75 + t * 1.45);
        const sg = mc.createRadialGradient(sm.x, sm.y, 1, sm.x, sm.y, rNow);
        sg.addColorStop(0, `rgba(42, 36, 30, ${a.toFixed(3)})`);
        sg.addColorStop(1, 'rgba(20, 18, 16, 0)');
        mc.fillStyle = sg;
        mc.beginPath();
        mc.arc(sm.x, sm.y, rNow, 0, Math.PI * 2);
        mc.fill();
      }

      for (let i = 0; i < ashes.length; i++) {
        const ash = ashes[i];
        const a = 0.72 * (1 - ash.age / ash.life);
        if (a <= 0.02) continue;
        mc.save();
        mc.translate(ash.x, ash.y);
        mc.rotate(ash.rot);
        mc.fillStyle = `rgba(26, 22, 19, ${a.toFixed(2)})`;
        mc.fillRect(-ash.w * 0.5, -ash.h * 0.5, ash.w, ash.h);
        mc.restore();
      }

      if (sparks.length) {
        mc.save();
        mc.globalCompositeOperation = 'lighter';
        mc.lineCap = 'round';
        for (let i = 0; i < sparks.length; i++) {
          const sp = sparks[i];
          const a = Math.max(0, 1 - sp.age / sp.life);
          mc.strokeStyle = `rgba(255, ${Math.round(115 + 135 * a)}, ${Math.round(30 + 130 * a * a)}, ${(0.95 * a).toFixed(3)})`;
          mc.lineWidth = sp.size * (0.45 + 0.55 * a);
          mc.beginPath();
          mc.moveTo(sp.px, sp.py);
          mc.lineTo(sp.x, sp.y);
          mc.stroke();
        }
        mc.restore();
      }
    };

    const tick = (ts) => {
      raf = 0;
      const dt = Math.min(0.05, Math.max(0.004, (ts - prevTs) / 1000));
      prevTs = ts;
      animTime += dt;

      smoothPtrX += (ptrNX - smoothPtrX) * Math.min(1, dt * 10);
      smoothPtrY += (ptrNY - smoothPtrY) * Math.min(1, dt * 10);
      blastFlash = Math.max(0, blastFlash - dt * 2.1);

      if (isComplete && !reduced.matches) {
        const tiltY = ((smoothPtrX - 0.5) * 3.6).toFixed(2);
        const tiltX = ((0.5 - smoothPtrY) * 2.6).toFixed(2);
        stage.style.transform = `perspective(1400px) rotateX(${tiltX}deg) rotateY(${tiltY}deg)`;
      }

      let anyHeat = false;
      if (!isComplete && (heatActive || fullEngulf)) {
        nextHeat.fill(0);
        const spreadSpeed = fullEngulf ? 3.8 : 1.75;
        const coolFactor = fullEngulf ? Math.pow(0.76, dt) : Math.pow(0.045, dt);
        let rimSpawns = 0;

        for (let y = 0; y < GH; y++) {
          const row = y * GW;
          for (let x = 0; x < GW; x++) {
            const i = row + x;
            let h = heat[i];
            if (fullEngulf && burn[i] > 0.25 && burn[i] < 0.88) {
              h = Math.max(h, 0.96);
            }
            if (h > 0.008) {
              anyHeat = true;
              const rate = (burn[i] < 0.72 ? spreadSpeed : 0.9) * (0.72 + 0.56 * (noise[i] * 0.5 + 0.5));
              const nb = Math.min(1, burn[i] + h * dt * rate);
              if (nb !== burn[i]) {
                burn[i] = nb;
                dirtyMask = true;
              }
              const nh = h * coolFactor;
              if (nh > 0.008) nextHeat[i] = Math.max(nextHeat[i], nh);

              // Radiate heat into adjacent unburned paper fibers along active flame front
              if ((h > 0.26 || fullEngulf) && burn[i] > 0.28 && burn[i] < 0.92) {
                const kick = fullEngulf ? h * 0.88 : h * 0.42;
                if (x > 0 && burn[i - 1] < 0.9) nextHeat[i - 1] = Math.max(nextHeat[i - 1], kick * (0.85 + 0.3 * noise[i - 1]));
                if (x + 1 < GW && burn[i + 1] < 0.9) nextHeat[i + 1] = Math.max(nextHeat[i + 1], kick * (0.85 + 0.3 * noise[i + 1]));
                if (y > 0 && burn[i - GW] < 0.9) nextHeat[i - GW] = Math.max(nextHeat[i - GW], kick * (0.88 + 0.3 * noise[i - GW]));
                if (y + 1 < GH && burn[i + GW] < 0.9) nextHeat[i + GW] = Math.max(nextHeat[i + GW], kick * (0.82 + 0.3 * noise[i + GW]));

                if (rimSpawns < 4 && burn[i] > 0.46 && burn[i] < 0.74 && Math.random() < (fullEngulf ? 0.028 : 0.012)) {
                  rimSpawns++;
                  spawnSparks((x / GW) * W, (y / GH) * H, 1, fullEngulf ? 0.95 : 0.7);
                }
              }
            }
          }
        }
        heat.set(nextHeat);
      }
      heatActive = anyHeat || fullEngulf;

      // Advance spark, smoke & ash particles
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.age += dt;
        if (sp.age >= sp.life) { sparks.splice(i, 1); continue; }
        sp.px = sp.x; sp.py = sp.y;
        sp.vx *= Math.pow(0.45, dt);
        sp.vy -= 140 * dt;
        sp.vx += Math.sin(animTime * 9 + i) * 35 * dt;
        sp.x += sp.vx * dt; sp.y += sp.vy * dt;
      }
      for (let i = smoke.length - 1; i >= 0; i--) {
        const sm = smoke[i];
        sm.age += dt;
        if (sm.age >= sm.life) { smoke.splice(i, 1); continue; }
        sm.x += (sm.vx + Math.sin(animTime * 2.5 + i) * 18) * dt;
        sm.y += sm.vy * dt;
      }
      for (let i = ashes.length - 1; i >= 0; i--) {
        const ash = ashes[i];
        ash.age += dt;
        if (ash.age >= ash.life) { ashes.splice(i, 1); continue; }
        ash.vy += 42 * dt;
        ash.x += (ash.vx + Math.sin(animTime * 4 + i) * 28) * dt;
        ash.y += ash.vy * dt;
        ash.rot += ash.vrot * dt;
      }

      render();

      const keepRunning = anyHeat || fullEngulf || blastFlash > 0.01 || sparks.length > 0 || smoke.length > 0 || ashes.length > 0
                       || Math.abs(ptrNX - smoothPtrX) > 0.002 || Math.abs(ptrNY - smoothPtrY) > 0.002;
      if (keepRunning) raf = requestAnimationFrame(tick);
    };

    const wake = () => {
      if (!raf) {
        prevTs = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };

    const getNorm = (e) => {
      const r = stage.getBoundingClientRect();
      return [
        cl((e.clientX - r.left) / Math.max(1, r.width)),
        cl((e.clientY - r.top) / Math.max(1, r.height)),
      ];
    };

    stage.addEventListener('pointerdown', (e) => {
      if (e.button && e.button !== 0) return;
      isDragging = true;
      const [nx, ny] = getNorm(e);
      ptrNX = nx; ptrNY = ny;
      lastPt = [nx, ny];
      if (!isComplete) {
        injectFire(nx, ny, 128, 1.18, true);
      } else {
        blastX = nx * W; blastY = ny * H;
        blastFlash = 0.85;
        spawnSparks(blastX, blastY, 10, 0.85);
        wake();
      }
    });

    addEventListener('pointermove', (e) => {
      const r = stage.getBoundingClientRect();
      const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      if (!inside && !isDragging) return;
      const [nx, ny] = getNorm(e);
      ptrNX = nx; ptrNY = ny;

      if (isDragging && !isComplete) {
        const [lx, ly] = lastPt || [nx, ny];
        const dist = Math.hypot((nx - lx) * W, (ny - ly) * H);
        const steps = Math.max(1, Math.min(8, Math.ceil(dist / 36)));
        for (let s = 1; s <= steps; s++) {
          const sx = lerp(lx, nx, s / steps);
          const sy = lerp(ly, ny, s / steps);
          injectFire(sx, sy, 86, 1.08, false);
        }
        lastPt = [nx, ny];
      } else {
        wake();
      }
    }, { passive: true });

    const endDrag = () => {
      isDragging = false;
      lastPt = null;
    };
    addEventListener('pointerup', endDrag, { passive: true });
    addEventListener('pointercancel', endDrag, { passive: true });

    stage.addEventListener('dblclick', (e) => {
      if (isComplete) {
        resetBurn();
        return;
      }
      const [nx, ny] = getNorm(e);
      triggerFullEngulf(nx, ny);
    });

    if (burnAllBtn) burnAllBtn.addEventListener('click', () => triggerFullEngulf(0.5, 0.5));
    if (resetBtn) resetBtn.addEventListener('click', resetBurn);

    [mtCover, mtBill].forEach((a) => {
      if (a && a.img) a.img.addEventListener('load', () => { render(); });
    });
    addEventListener('resize', render);
    syncHud(true);
    render();
  })();

  // Section 04 Controls: scroll-synced sticky exploded stack
  const featureItems = [...document.querySelectorAll('.feature-item')];
  const stackCards = [...document.querySelectorAll('.stack-card')];
  const stackStage = document.querySelector('.stack-stage');
  let manualLayer = null;
  let manualTimer = 0;

  const setLayer = (layer) => {
    featureItems.forEach((el) => el.classList.toggle('is-lit', el.dataset.layer === layer));
    stackCards.forEach((el) => el.classList.toggle('is-highlighted', el.dataset.layer === layer));
  };
  setLayer('A');

  featureItems.forEach((el) => {
    el.addEventListener('pointerenter', () => { manualLayer = el.dataset.layer; clearTimeout(manualTimer); setLayer(manualLayer); });
    el.addEventListener('pointerleave', () => { manualTimer = setTimeout(() => { manualLayer = null; }, 600); });
    el.addEventListener('click', () => { manualLayer = el.dataset.layer; clearTimeout(manualTimer); setLayer(manualLayer); });
  });
  stackCards.forEach((el) => {
    el.addEventListener('pointerenter', () => { manualLayer = el.dataset.layer; clearTimeout(manualTimer); setLayer(manualLayer); });
    el.addEventListener('pointerleave', () => { manualTimer = setTimeout(() => { manualLayer = null; }, 600); });
  });

  const syncControlsScroll = () => {
    const sec = document.getElementById('controls');
    if (!sec || !stackStage) return;
    const r = sec.getBoundingClientRect();
    const prog = cl((innerHeight * 0.7 - r.top) / Math.max(1, r.height * 0.75));
    if (!reduced.matches) {
      stackStage.style.setProperty('--spread', `${(prog * 44).toFixed(1)}px`);
      stackStage.style.setProperty('--fan', `${(Math.sin(prog * Math.PI) * 18).toFixed(1)}px`);
      stackStage.style.setProperty('--tiltY', `${((0.5 - prog) * 16).toFixed(2)}deg`);
    }
    if (manualLayer) return;
    const mid = innerHeight * 0.52;
    let best = featureItems[0];
    let bestDist = Infinity;
    featureItems.forEach((item) => {
      const ir = item.getBoundingClientRect();
      const d = Math.abs((ir.top + ir.height / 2) - mid);
      if (d < bestDist) { bestDist = d; best = item; }
    });
    if (best) setLayer(best.dataset.layer);
  };
  addEventListener('scroll', syncControlsScroll, { passive: true });
  syncControlsScroll();

  const liveCvv = document.getElementById('live-cvv');
  if (liveCvv && !reduced.matches) {
    setInterval(() => {
      if (document.hidden) return;
      liveCvv.textContent = String(Math.floor(100 + Math.random() * 900));
    }, 3600);
  }

  // Attach hand-drawn SVG sketch calligraphy to bold headlines site-wide
  const SKETCH_SVG = {
    loop: '<svg class="hl-sketch hl-sketch--loop" viewBox="0 0 260 110" preserveAspectRatio="none" aria-hidden="true"><path class="hl-sketch-path" d="M22 60 C8 26, 66 8, 146 12 C226 16, 254 42, 248 66 C240 94, 176 102, 102 98 C32 94, 4 74, 14 48 C24 24, 98 12, 186 18 C236 22, 246 44, 236 62" fill="none" stroke="#f2da83" stroke-width="2.6" stroke-linecap="round"/><path class="hl-sketch-path" style="--hl-delay:220ms" d="M236 16 L244 6 M244 22 L254 17 M230 11 L234 2" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/></svg>',
    wave: '<svg class="hl-sketch hl-sketch--wave" viewBox="0 0 180 24" preserveAspectRatio="none" aria-hidden="true"><path class="hl-sketch-path" d="M4 14 Q26 4 48 13 T92 12 T136 13 T176 11" fill="none" stroke="#f2da83" stroke-width="3.2" stroke-linecap="round"/></svg>',
    strike: '<svg class="hl-sketch hl-sketch--caret" viewBox="0 0 60 24" aria-hidden="true"><path class="hl-sketch-path" d="M6 18 L18 6 L30 16 L46 6 L54 12" fill="none" stroke="#f2da83" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg><svg class="hl-sketch hl-sketch--strike" viewBox="0 0 220 44" preserveAspectRatio="none" aria-hidden="true"><path class="hl-sketch-path" d="M4 26 Q110 18 216 14 M14 34 Q120 24 210 22" fill="none" stroke="#f2da83" stroke-width="4" stroke-linecap="round"/></svg>',
  };
  const hlHeads = new Set();
  document.querySelectorAll('.hl-word[data-sketch]').forEach((el, idx) => {
    const tpl = SKETCH_SVG[el.dataset.sketch];
    if (!tpl) return;
    el.insertAdjacentHTML('beforeend', tpl);
    el.querySelectorAll('.hl-sketch-path').forEach((pEl, j) => {
      const len = pEl.getTotalLength();
      pEl.style.strokeDasharray = `${len.toFixed(1)}`;
      pEl.style.strokeDashoffset = reduced.matches ? '0' : `${len.toFixed(1)}`;
      if (!pEl.style.getPropertyValue('--hl-delay')) {
        pEl.style.setProperty('--hl-delay', `${(idx % 3) * 140 + j * 140}ms`);
      }
    });
    const host = el.closest('.hero-chapter__text, .grip__text, h2');
    if (host && !host.matches('.hero-chapter__text, .grip__text')) hlHeads.add(host);
  });

  // Scroll-triggered reveals & metric count-up
  const reveals = [...document.querySelectorAll('.reveal')];
  const counts = [...document.querySelectorAll('.count')];
  if ('IntersectionObserver' in window && !reduced.matches) {
    const revObs = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('is-in');
          revObs.unobserve(e.target);
        }
      });
    }, { threshold: 0.16 });
    reveals.forEach((el) => revObs.observe(el));

    const hlObs = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('is-drawn');
          hlObs.unobserve(e.target);
        }
      });
    }, { threshold: 0.14 });
    hlHeads.forEach((h) => hlObs.observe(h));

    const cntObs = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const el = e.target;
        cntObs.unobserve(el);
        const end = parseFloat(el.dataset.target);
        const dec = parseInt(el.dataset.decimals || '0', 10);
        const start = performance.now();
        const dur = 900;
        const anim = (now) => {
          const k = cl((now - start) / dur);
          const eased = 1 - Math.pow(1 - k, 3);
          el.textContent = (end * eased).toFixed(dec);
          if (k < 1) requestAnimationFrame(anim);
          else el.textContent = end.toFixed(dec);
        };
        requestAnimationFrame(anim);
      });
    }, { threshold: 0.4 });
    counts.forEach((el) => cntObs.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('is-in'));
    hlHeads.forEach((h) => h.classList.add('is-drawn'));
  }

  // Right rail active section highlighting
  const railItems = [...document.querySelectorAll('.rail--right li')];
  const sections = ['#top', '#security', '#controls', '#tiers', '#waitlist'].map((id) => document.querySelector(id));
  const updateRail = () => {
    let idx = 0;
    const trigger = innerHeight * 0.45;
    sections.forEach((sec, i) => {
      if (sec && sec.getBoundingClientRect().top <= trigger) idx = i;
    });
    railItems.forEach((li, i) => li.classList.toggle('is-active', i === idx));
  };
  addEventListener('scroll', updateRail, { passive: true });
  updateRail();

  // Footer canvas: charcoal & gold vault aperture expansion
  const footCanvas = document.querySelector('.foot__bg');
  const footSec = document.getElementById('waitlist');
  if (footCanvas) {
    const fx = footCanvas.getContext('2d');
    const renderFoot = () => {
      const w = footCanvas.clientWidth;
      const h = footCanvas.clientHeight;
      if (!w || !h) return;
      let prog = 0.5;
      if (footSec && !reduced.matches) {
        const r = footSec.getBoundingClientRect();
        if (r.bottom < -120 || r.top > innerHeight + 120) return;
        prog = cl((innerHeight - r.top) / (innerHeight + r.height * 0.5));
      }
      const dpr = Math.min(devicePixelRatio || 1, 1.5);
      if (footCanvas.width !== Math.round(w * dpr) || footCanvas.height !== Math.round(h * dpr)) {
        footCanvas.width = Math.round(w * dpr);
        footCanvas.height = Math.round(h * dpr);
      }
      fx.setTransform(dpr, 0, 0, dpr, 0, 0);
      fx.clearRect(0, 0, w, h);

      const g = fx.createRadialGradient(w * 0.5, h * 0.38, 10, w * 0.5, h * 0.4, Math.max(w, h) * (0.55 + prog * 0.25));
      g.addColorStop(0, 'rgba(212, 175, 55, 0.28)');
      g.addColorStop(0.55, 'rgba(18, 20, 22, 0.2)');
      g.addColorStop(1, 'rgba(9, 10, 11, 0)');
      fx.fillStyle = g;
      fx.fillRect(0, 0, w, h);

      fx.strokeStyle = `rgba(242, 218, 131, ${(0.18 + prog * 0.2).toFixed(2)})`;
      fx.lineWidth = 1.2;
      for (let i = 0; i < 6; i++) {
        fx.beginPath();
        fx.ellipse(w * 0.5, h * 0.92, w * (0.24 + i * 0.09 + prog * 0.06), h * (0.34 + i * 0.1 + prog * 0.06), 0, Math.PI, Math.PI * 2);
        fx.stroke();
      }
    };
    renderFoot();
    addEventListener('scroll', renderFoot, { passive: true });
    addEventListener('resize', renderFoot);
  }

  // Footer sign-up demo
  const signup = document.querySelector('.signup');
  if (signup) {
    signup.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = signup.querySelector('input');
      input.value = '';
      input.placeholder = 'Thanks — you are on the waitlist.';
    });
  }

  // Sculpted Mini Dragon Cursor — follows pointer, breathes fire on click & scroll
  (() => {
    const dcCanvas = document.querySelector('.dragon-cursor-canvas');
    const finePtr = matchMedia('(hover: hover) and (pointer: fine)');
    if (!dcCanvas || reduced.matches || !finePtr.matches) return;

    document.documentElement.classList.add('has-dragon-cursor');
    const dctx = dcCanvas.getContext('2d');
    let W = innerWidth, H = innerHeight, dpr = Math.min(devicePixelRatio || 1, 1.5);
    const resize = () => {
      W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 1.5);
      dcCanvas.width = Math.round(W * dpr);
      dcCanvas.height = Math.round(H * dpr);
    };
    resize();

    const BASE_SIZE = 62;
    const SNOUT_NX = 0.068, SNOUT_NY = 0.140;
    const MOUTH_NX = 0.085, MOUTH_NY = 0.195;
    const EYE_NX = 0.196, EYE_NY = 0.156;
    const TAIL_NX = 0.905, TAIL_NY = 0.895;

    let visible = true;
    let hasMoved = false;
    let tx = Math.round(W * 0.72), ty = Math.round(H * 0.54);
    let px = tx, py = ty;
    let vx = 0, vy = 0;
    let tilt = 0, hoverTarget = 0, hoverSmooth = 0;
    let biteBurst = 0, holdDown = false, scrollSurge = 0;
    let animT = 0, prevTs = performance.now(), idleT = 0, raf = 0;

    const plumes = [];
    const sparks = [];
    const ripples = [];

    const addPlume = (x, y, vx0, vy0, size, life, hot = 1) => {
      if (plumes.length > 180) plumes.shift();
      plumes.push({ x, y, vx: vx0, vy: vy0, size, age: 0, life, hot, seed: Math.random() * 10 });
    };
    const addSpark = (x, y, vx0, vy0, life) => {
      if (sparks.length > 180) sparks.shift();
      sparks.push({ x, y, px: x, py: y, vx: vx0, vy: vy0, age: 0, life });
    };

    const spriteOffsetPt = (originX, originY, size, rot, nx, ny) => {
      const lx = (nx - SNOUT_NX) * size;
      const ly = (ny - SNOUT_NY) * size;
      const ca = Math.cos(rot), sa = Math.sin(rot);
      return [originX + lx * ca - ly * sa, originY + lx * sa + ly * ca];
    };

    const drawMiniFlame = (g, x0, y0, x1, y1, w0, wMid, wave, seed, alpha, core = false) => {
      if (alpha <= 0.01) return;
      const dx = x1 - x0, dy = y1 - y0;
      const len = Math.hypot(dx, dy);
      if (len < 1.5) return;
      const nx = -dy / len, ny = dx / len;
      const steps = 8;
      const lPts = [], rPts = [];
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const fl = Math.sin(t * 7 - animT * 26 + seed) * wave * t;
        const swell = Math.sin(t * Math.PI);
        const hw = (w0 * (1 - t) + wMid * Math.pow(swell, 0.72)) * (t > 0.85 ? (1 - t) / 0.15 : 1);
        const bx = x0 + dx * t + nx * fl;
        const by = y0 + dy * t + ny * fl;
        lPts.push([bx + nx * hw, by + ny * hw]);
        rPts.push([bx - nx * hw, by - ny * hw]);
      }
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.beginPath();
      g.moveTo(lPts[0][0], lPts[0][1]);
      for (let i = 1; i < lPts.length; i++) g.lineTo(lPts[i][0], lPts[i][1]);
      for (let i = rPts.length - 1; i >= 0; i--) g.lineTo(rPts[i][0], rPts[i][1]);
      g.closePath();
      const grad = g.createLinearGradient(x0, y0, x1, y1);
      if (core) {
        grad.addColorStop(0, `rgba(255, 252, 232, ${(0.95 * alpha).toFixed(3)})`);
        grad.addColorStop(0.5, `rgba(255, 206, 92, ${(0.72 * alpha).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(255, 96, 12, 0)');
      } else {
        grad.addColorStop(0, `rgba(255, 215, 110, ${(0.75 * alpha).toFixed(3)})`);
        grad.addColorStop(0.38, `rgba(255, 114, 20, ${(0.78 * alpha).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(180, 28, 0, 0)');
      }
      g.fillStyle = grad;
      g.fill();
      g.restore();
    };

    const wake = () => {
      idleT = 0;
      if (!raf) {
        prevTs = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };

    const fireBlastAt = (cx, cy, power = 1) => {
      const aimAng = Math.atan2(-1, -1) + (Math.random() - 0.5) * 0.2;
      ripples.push({ x: cx, y: cy, age: 0, life: 0.45, maxR: 28 * power });
      for (let i = 0; i < 16; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 75 + Math.random() * 145 * power;
        addPlume(cx, cy, Math.cos(a) * spd * 0.55, Math.sin(a) * spd * 0.55 - 24, 5 + Math.random() * 6, 0.24 + Math.random() * 0.22, 1);
        addSpark(cx, cy, Math.cos(a) * spd, Math.sin(a) * spd - 35, 0.26 + Math.random() * 0.34);
      }
      const rotCur = tilt - 0.16 * power;
      const sizeCur = BASE_SIZE * (1 + 0.13 * hoverSmooth);
      const [tailX, tailY] = spriteOffsetPt(cx + 3, cy + 3, sizeCur, rotCur, TAIL_NX, TAIL_NY);
      for (let i = 0; i < 7; i++) {
        const ta = 0.65 + (Math.random() - 0.5) * 0.9;
        const tspd = 55 + Math.random() * 90;
        addSpark(tailX, tailY, Math.cos(ta) * tspd, Math.sin(ta) * tspd - 20, 0.25 + Math.random() * 0.25);
      }
      void aimAng;
    };

    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      visible = true;
      if (!hasMoved) { px = e.clientX; py = e.clientY; hasMoved = true; }
      tx = e.clientX; ty = e.clientY;
      const hit = e.target && e.target.closest && e.target.closest('a, button, input, .pill, .mode-card, .hero-card-wrap, .tear-canvas, .money-stage, .money-ctrl');
      hoverTarget = hit ? 1 : 0;
      wake();
    }, { passive: true });

    addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse') return;
      visible = true;
      if (!hasMoved) { px = e.clientX; py = e.clientY; hasMoved = true; }
      tx = e.clientX; ty = e.clientY;
      holdDown = true;
      biteBurst = 1;
      fireBlastAt(tx, ty, 1.05);
      wake();
    }, { passive: true });

    addEventListener('pointerup', () => { holdDown = false; }, { passive: true });

    addEventListener('wheel', (e) => {
      if (!visible) return;
      scrollSurge = cl(scrollSurge + Math.min(0.45, Math.abs(e.deltaY) * 0.0028), 0, 1.15);
      wake();
    }, { passive: true });

    let prevScrollY = scrollY;
    addEventListener('scroll', () => {
      const dy = Math.abs(scrollY - prevScrollY);
      prevScrollY = scrollY;
      if (dy > 2) {
        scrollSurge = cl(scrollSurge + Math.min(0.35, dy * 0.004), 0, 1.15);
        wake();
      }
    }, { passive: true });

    document.documentElement.addEventListener('mouseleave', () => {
      visible = false; holdDown = false;
      wake();
    });
    document.documentElement.addEventListener('mouseenter', (e) => {
      visible = true;
      if (typeof e.clientX === 'number') { tx = e.clientX; ty = e.clientY; }
      wake();
    });
    addEventListener('resize', () => { resize(); wake(); });
    cursorDragon.img.addEventListener('load', () => wake());

    const tick = (ts) => {
      raf = 0;
      const dt = Math.min(0.05, Math.max(0.001, (ts - prevTs) / 1000));
      prevTs = ts;
      animT += dt;

      const dx = tx - px, dy = ty - py;
      vx = dx / Math.max(0.008, dt);
      vy = dy / Math.max(0.008, dt);
      px += dx * Math.min(1, dt * 36);
      py += dy * Math.min(1, dt * 36);

      hoverSmooth += (hoverTarget - hoverSmooth) * Math.min(1, dt * 12);
      biteBurst = Math.max(0, biteBurst - dt * 2.5);
      scrollSurge = Math.max(0, scrollSurge - dt * 2.2);

      const moveBank = Math.max(-0.22, Math.min(0.22, (vx - vy) * 0.00018));
      const targetTilt = moveBank - biteBurst * 0.18 + scrollSurge * 0.08 * Math.sin(animT * 18);
      tilt += (targetTilt - tilt) * Math.min(1, dt * 14);

      const activeFire = cl(Math.max(biteBurst, scrollSurge * 0.85, holdDown ? 0.55 : 0));
      const lunge = biteBurst * 4;
      const size = BASE_SIZE * (1 + 0.13 * hoverSmooth + biteBurst * 0.08);
      const originX = px + 3 - lunge * 0.7;
      const originY = py + 3 - lunge * 0.7;
      const [mouthX, mouthY] = spriteOffsetPt(originX, originY, size, tilt, MOUTH_NX, MOUTH_NY);
      const [eyeX, eyeY] = spriteOffsetPt(originX, originY, size, tilt, EYE_NX, EYE_NY);
      const [tailX, tailY] = spriteOffsetPt(originX, originY, size, tilt, TAIL_NX, TAIL_NY);

      // Continuous flame & tail sparks during click hold or fast scroll
      if (visible && activeFire > 0.14) {
        const spitDir = tilt - 2.35; // shoots forward-left cleanly onto cursor target
        if (Math.random() < 0.75 * activeFire) {
          const ang = spitDir + (Math.random() - 0.5) * 0.52;
          const spd = 120 + Math.random() * 140 * activeFire;
          addPlume(mouthX, mouthY, Math.cos(ang) * spd, Math.sin(ang) * spd - 14, 4 + Math.random() * 5, 0.22 + Math.random() * 0.16, activeFire);
          if (Math.random() < 0.7) {
            addSpark(mouthX, mouthY, Math.cos(ang) * spd * 1.35, Math.sin(ang) * spd * 1.35 - 18, 0.22 + Math.random() * 0.22);
          }
        }
        if (scrollSurge > 0.18 && Math.random() < 0.65) {
          const ta = tilt + 0.8 + (Math.random() - 0.5) * 0.6;
          addPlume(tailX, tailY, Math.cos(ta) * 45, Math.sin(ta) * 45 - 24, 3.5 + Math.random() * 4, 0.22 + Math.random() * 0.16, 0.8);
          addSpark(tailX, tailY, Math.cos(ta) * 85, Math.sin(ta) * 85 - 28, 0.24 + Math.random() * 0.24);
        }
      }

      // Subtle hover embers when gliding over interactive elements
      const speed = Math.hypot(dx, dy);
      if (visible && speed > 4 && Math.random() < 0.35) {
        addSpark(tailX, tailY, -dx * 0.15 + (Math.random() - 0.5) * 20, -dy * 0.15 - 18, 0.22 + Math.random() * 0.16);
      }

      for (let i = plumes.length - 1; i >= 0; i--) {
        const pt = plumes[i];
        pt.age += dt;
        if (pt.age >= pt.life) { plumes.splice(i, 1); continue; }
        pt.vx *= Math.pow(0.4, dt);
        pt.vy = pt.vy * Math.pow(0.5, dt) - 65 * dt;
        pt.x += pt.vx * dt; pt.y += pt.vy * dt;
        pt.size += 22 * dt;
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.age += dt;
        if (sp.age >= sp.life) { sparks.splice(i, 1); continue; }
        sp.px = sp.x; sp.py = sp.y;
        sp.vx *= Math.pow(0.55, dt);
        sp.vy -= 75 * dt;
        sp.x += sp.vx * dt; sp.y += sp.vy * dt;
      }
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.age += dt;
        if (rp.age >= rp.life) ripples.splice(i, 1);
      }

      // Render cursor layer cleanly
      dctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      dctx.clearRect(0, 0, W, H);

      if (visible && cursorDragon.ok) {
        // Click impact scorch ring
        for (let i = 0; i < ripples.length; i++) {
          const rp = ripples[i];
          const k = rp.age / rp.life;
          const r = 3 + k * rp.maxR;
          const a = (1 - k) * 0.72;
          dctx.save();
          dctx.globalCompositeOperation = 'lighter';
          dctx.strokeStyle = `rgba(255, 174, 52, ${a.toFixed(3)})`;
          dctx.lineWidth = Math.max(0.8, (1 - k) * 2.5);
          dctx.beginPath(); dctx.arc(rp.x, rp.y, r, 0, Math.PI * 2); dctx.stroke();
          dctx.restore();
        }

        // Flame plumes & sparks
        dctx.save();
        dctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < plumes.length; i++) {
          const pt = plumes[i];
          const t = pt.age / pt.life;
          const a = Math.sin(t * Math.PI) * 0.55 * pt.hot;
          const g = Math.round(230 - t * 175);
          const rg = dctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, pt.size);
          rg.addColorStop(0, `rgba(255, ${Math.min(255, g + 35)}, 140, ${a.toFixed(3)})`);
          rg.addColorStop(0.5, `rgba(255, ${Math.max(40, g - 40)}, 8, ${(a * 0.65).toFixed(3)})`);
          rg.addColorStop(1, 'rgba(200, 20, 0, 0)');
          dctx.fillStyle = rg;
          dctx.beginPath(); dctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); dctx.fill();
        }
        dctx.lineCap = 'round';
        for (let i = 0; i < sparks.length; i++) {
          const sp = sparks[i];
          const t = sp.age / sp.life;
          const a = (1 - t) * 0.92;
          dctx.lineWidth = Math.max(0.8, (1 - t) * 1.8);
          dctx.strokeStyle = t < 0.4 ? `rgba(255, 245, 190, ${a.toFixed(3)})` : `rgba(255, 128, 26, ${a.toFixed(3)})`;
          dctx.beginPath(); dctx.moveTo(sp.px, sp.py); dctx.lineTo(sp.x, sp.y); dctx.stroke();
        }
        dctx.restore();

        // Active roaring jet from mini dragon's jaws onto pointer target & flickering tail flame
        if (activeFire > 0.06) {
          const spitLen = (18 + activeFire * 26);
          const spitAng = tilt - 2.38;
          const jetEndX = mouthX + Math.cos(spitAng) * spitLen;
          const jetEndY = mouthY + Math.sin(spitAng) * spitLen;
          drawMiniFlame(dctx, mouthX, mouthY, jetEndX, jetEndY, 2.2, 8.5 * activeFire + 2, 3.2, 1.1, activeFire * 0.95, false);
          drawMiniFlame(dctx, mouthX, mouthY, (mouthX + jetEndX) * 0.52, (mouthY + jetEndY) * 0.52, 1.2, 4.2 * activeFire + 1, 1.6, 2.7, activeFire, true);

          if (scrollSurge > 0.12 || biteBurst > 0.25) {
            const tailLen = (10 + Math.max(scrollSurge, biteBurst) * 16);
            const tAng = tilt + 0.72;
            drawMiniFlame(dctx, tailX, tailY, tailX + Math.cos(tAng) * tailLen, tailY + Math.sin(tAng) * tailLen, 1.5, 4.5, 2.4, 4.2, Math.max(scrollSurge, biteBurst) * 0.85, false);
          }
        }

        // Crisp miniature sculpted dragon sprite anchored around snout pointer hotspot (no per-frame shadowBlur stall)
        dctx.save();
        dctx.translate(originX, originY);
        dctx.rotate(tilt);
        dctx.drawImage(cursorDragon.img, -SNOUT_NX * size, -SNOUT_NY * size, size, size);
        dctx.restore();

        // Incandescent molten eye flare + tiny precision pointer ember at true mouse coordinate (px, py)
        const eyeBoost = cl(0.35 + hoverSmooth * 0.45 + activeFire * 0.85);
        dctx.save();
        dctx.globalCompositeOperation = 'lighter';
        const eg = dctx.createRadialGradient(eyeX, eyeY, 0, eyeX, eyeY, 9 + activeFire * 8);
        eg.addColorStop(0, `rgba(255, 248, 200, ${(0.75 * eyeBoost).toFixed(3)})`);
        eg.addColorStop(0.45, `rgba(255, 150, 32, ${(0.42 * eyeBoost).toFixed(3)})`);
        eg.addColorStop(1, 'rgba(255, 60, 0, 0)');
        dctx.fillStyle = eg;
        dctx.beginPath(); dctx.arc(eyeX, eyeY, 9 + activeFire * 8, 0, Math.PI * 2); dctx.fill();

        const pg = dctx.createRadialGradient(px, py, 0, px, py, 4.5 + hoverSmooth * 2.5);
        pg.addColorStop(0, 'rgba(255, 252, 232, 0.95)');
        pg.addColorStop(0.45, 'rgba(242, 218, 131, 0.55)');
        pg.addColorStop(1, 'rgba(212, 175, 55, 0)');
        dctx.fillStyle = pg;
        dctx.beginPath(); dctx.arc(px, py, 4.5 + hoverSmooth * 2.5, 0, Math.PI * 2); dctx.fill();
        dctx.restore();
      }

      const animating = activeFire > 0.01 || plumes.length || sparks.length || ripples.length || speed > 0.15 || Math.abs(hoverTarget - hoverSmooth) > 0.01;
      if (visible && (animating || idleT < 0.6)) {
        idleT += animating ? 0 : dt;
        raf = requestAnimationFrame(tick);
      }
    };

    wake();
  })();

  // Automatic fullscreen on open (or first gesture if blocked by browser policy) + F key exit/toggle
  (() => {
    const docEl = document.documentElement;
    if (!document.fullscreenEnabled && !docEl.webkitRequestFullscreen) return;

    let userExited = false;
    let enteredOnce = false;
    let armed = false;

    const getFsEl = () => document.fullscreenElement || document.webkitFullscreenElement || null;

    const enterFullscreen = () => {
      if (getFsEl()) return Promise.resolve();
      const fn = docEl.requestFullscreen || docEl.webkitRequestFullscreen;
      if (!fn) return Promise.resolve();
      try {
        const res = fn.call(docEl);
        return res && typeof res.catch === 'function' ? res.catch(() => {}) : Promise.resolve();
      } catch {
        return Promise.resolve();
      }
    };

    const exitFullscreen = () => {
      const fn = document.exitFullscreen || document.webkitExitFullscreen;
      if (!getFsEl() || !fn) return Promise.resolve();
      try {
        const res = fn.call(document);
        return res && typeof res.catch === 'function' ? res.catch(() => {}) : Promise.resolve();
      } catch {
        return Promise.resolve();
      }
    };

    const disarm = () => {
      if (!armed) return;
      armed = false;
      removeEventListener('pointerdown', onFirstGesture, true);
      removeEventListener('click', onFirstGesture, true);
      removeEventListener('touchend', onFirstGesture, true);
      removeEventListener('keydown', onFirstGesture, true);
    };

    const onFirstGesture = (e) => {
      if (e.type === 'keydown' && (e.key === 'Escape' || e.key.toLowerCase() === 'f')) return;
      if (!userExited && !getFsEl()) {
        enterFullscreen().then(() => {
          if (getFsEl()) disarm();
        });
      }
    };

    const arm = () => {
      if (armed || userExited || getFsEl()) return;
      armed = true;
      addEventListener('pointerdown', onFirstGesture, true);
      addEventListener('click', onFirstGesture, true);
      addEventListener('touchend', onFirstGesture, true);
      addEventListener('keydown', onFirstGesture, true);
    };

    const tryInitialFullscreen = () => {
      if (userExited || getFsEl()) return;
      const canSilent = !navigator.userActivation || navigator.userActivation.isActive;
      if (canSilent) {
        enterFullscreen().then(() => {
          if (!getFsEl()) arm();
        });
      } else {
        arm();
      }
    };

    const onFsChange = () => {
      if (getFsEl()) {
        enteredOnce = true;
        userExited = false;
        disarm();
      } else if (enteredOnce) {
        userExited = true;
        disarm();
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);

    addEventListener('keydown', (e) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target && e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return;
      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        if (getFsEl()) {
          userExited = true;
          disarm();
          exitFullscreen();
        } else {
          userExited = false;
          disarm();
          enterFullscreen();
        }
      }
    });

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', tryInitialFullscreen, { once: true });
    } else {
      tryInitialFullscreen();
    }
  })();
})();
