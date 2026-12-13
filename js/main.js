window.Astro = (() => {
  const toastEl = document.getElementById("toast");
  const loaderEl = document.getElementById("appLoader");
  const loaderTextEl = document.getElementById("loaderText");
  let toastTimer = null;

  function showLoading(msg = "Working…") {
    if (!loaderEl) return;
    if (loaderTextEl) loaderTextEl.textContent = msg;
    loaderEl.classList.remove("fade-out");
  }

  function hideLoading() {
    if (!loaderEl) return;
    loaderEl.classList.add("fade-out");
  }

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add("hidden"), 3400);
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  window.addEventListener("load", () => {
    if (window.pdfjsLib) {
      pdfjsLib.GlobalWorkerOptions.workerSrc =
        "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
    }
    setTimeout(hideLoading, 380);
  });
  // Failsafe so splash never stays stuck if a CDN script is slow
  setTimeout(hideLoading, 1800);

  // Tab navigation
  document.querySelectorAll(".tabs .chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.tab;
      document.querySelectorAll(".tabs .chip").forEach((b) => {
        b.classList.toggle("on", b === btn);
        b.setAttribute("aria-selected", b === btn ? "true" : "false");
      });
      document.querySelectorAll(".tab-panel").forEach((panel) => {
        panel.classList.toggle("active", panel.id === `tab-${target}`);
      });
    });
  });

  // Subtle cosmic starfield background (Astroworld vibe)
  const starCanvas = document.getElementById("stars");
  if (starCanvas) {
    const ctx = starCanvas.getContext("2d");
    let stars = [];
    function initStars() {
      starCanvas.width = window.innerWidth;
      starCanvas.height = window.innerHeight;
      const count = Math.min(90, Math.floor((starCanvas.width * starCanvas.height) / 18000));
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * starCanvas.width,
        y: Math.random() * starCanvas.height,
        r: Math.random() * 1.4 + 0.3,
        a: Math.random() * 0.65 + 0.2,
        da: (Math.random() - 0.5) * 0.012,
      }));
    }
    function drawStars() {
      ctx.clearRect(0, 0, starCanvas.width, starCanvas.height);
      for (const s of stars) {
        s.a += s.da;
        if (s.a < 0.15 || s.a > 0.85) s.da *= -1;
        ctx.fillStyle = `rgba(244, 240, 255, ${s.a.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      requestAnimationFrame(drawStars);
    }
    initStars();
    drawStars();
    window.addEventListener("resize", initStars);
  }

  /**
   * Smart Auto-Crop for Passport Scans, IDs, Business Cards, and Documents.
   * Finds the dominant backdrop color (ignoring thin outer scanner/screenshot rims),
   * then finds the tight bounding box of the main foreground subject (works even when
   * a small passport photo or card sits in one corner of a full A4 scan!).
   */
  function detectAutoCropRect(imgOrCanvas) {
    const maxSample = 300;
    const srcW = imgOrCanvas.naturalWidth || imgOrCanvas.width;
    const srcH = imgOrCanvas.naturalHeight || imgOrCanvas.height;
    const scale = Math.min(1, maxSample / Math.max(srcW, srcH));
    const w = Math.max(32, Math.round(srcW * scale));
    const h = Math.max(32, Math.round(srcH * scale));

    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(imgOrCanvas, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;

    // Ignore outermost 3% rim (removes black screenshot borders / scanner lid edges)
    const rimX = Math.max(2, Math.floor(w * 0.03));
    const rimY = Math.max(2, Math.floor(h * 0.03));

    // Find dominant background color via 16-level quantized RGB histogram inside the rim
    const hist = new Map();
    for (let y = rimY; y < h - rimY; y++) {
      for (let x = rimX; x < w - rimX; x++) {
        const i = (y * w + x) * 4;
        const qr = data[i] >> 4;
        const qg = data[i + 1] >> 4;
        const qb = data[i + 2] >> 4;
        const key = (qr << 8) | (qg << 4) | qb;
        hist.set(key, (hist.get(key) || 0) + 1);
      }
    }

    let bestKey = 0;
    let bestCount = 0;
    for (const [k, cnt] of hist.entries()) {
      if (cnt > bestCount) {
        bestCount = cnt;
        bestKey = k;
      }
    }

    const bgR = ((bestKey >> 8) & 0xf) * 16 + 8;
    const bgG = ((bestKey >> 4) & 0xf) * 16 + 8;
    const bgB = (bestKey & 0xf) * 16 + 8;

    // Build foreground row/column counts (pixels clearly different from dominant backdrop)
    const diffThresh = 46;
    const rowHits = new Int32Array(h);
    const colHits = new Int32Array(w);

    for (let y = rimY; y < h - rimY; y++) {
      for (let x = rimX; x < w - rimX; x++) {
        const i = (y * w + x) * 4;
        const d =
          Math.abs(data[i] - bgR) +
          Math.abs(data[i + 1] - bgG) +
          Math.abs(data[i + 2] - bgB);
        if (d > diffThresh) {
          rowHits[y]++;
          colHits[x]++;
        }
      }
    }

    const minRowHits = Math.max(3, Math.floor(w * 0.04));
    const minColHits = Math.max(3, Math.floor(h * 0.04));

    let top = rimY;
    while (top < h - rimY - 1 && rowHits[top] < minRowHits) top++;
    let bottom = h - rimY - 1;
    while (bottom > top && rowHits[bottom] < minRowHits) bottom--;

    let left = rimX;
    while (left < w - rimX - 1 && colHits[left] < minColHits) left++;
    let right = w - rimX - 1;
    while (right > left && colHits[right] < minColHits) right--;

    const cropW = right - left + 1;
    const cropH = bottom - top + 1;
    if (cropW < w * 0.06 || cropH < h * 0.06) {
      return { x: 0, y: 0, w: 1, h: 1, changed: false };
    }

    const changed = top > rimY + 2 || left > rimX + 2 || bottom < h - rimY - 3 || right < w - rimX - 3;
    if (!changed) {
      return { x: 0, y: 0, w: 1, h: 1, changed: false };
    }

    return {
      x: left / w,
      y: top / h,
      w: cropW / w,
      h: cropH / h,
      changed: true,
    };
  }

  /**
   * "CamScanner" style document enhancement: boosts contrast and whitens paper/ID background.
   */
  function applyScanEnhance(ctx, width, height) {
    const imgData = ctx.getImageData(0, 0, width, height);
    const d = imgData.data;
    const contrast = 1.32;
    const brightness = 14;
    for (let i = 0; i < d.length; i += 4) {
      let r = (d[i] - 128) * contrast + 128 + brightness;
      let g = (d[i + 1] - 128) * contrast + 128 + brightness;
      let b = (d[i + 2] - 128) * contrast + 128 + brightness;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      if (lum > 218) {
        r = Math.min(255, r + 18);
        g = Math.min(255, g + 18);
        b = Math.min(255, b + 18);
      }
      d[i] = Math.max(0, Math.min(255, r));
      d[i + 1] = Math.max(0, Math.min(255, g));
      d[i + 2] = Math.max(0, Math.min(255, b));
    }
    ctx.putImageData(imgData, 0, 0);
  }

  /**
   * Fast Passport Photo Background Replacer (Blue / White / Green / Red / Sky).
   * Seeds ONLY along the top border & upper 45% of left/right borders (never near shoulders/clothes!)
   * and uses a strict local-edge barrier so hair, skin, and clothing stay untouched.
   */
  function replacePassportBackground(ctx, width, height, targetHex, tolerance = 38) {
    if (!targetHex || targetHex === "original") return;
    const hex = targetHex.replace("#", "");
    const tr = parseInt(hex.slice(0, 2), 16);
    const tg = parseInt(hex.slice(2, 4), 16);
    const tb = parseInt(hex.slice(4, 6), 16);

    const imgData = ctx.getImageData(0, 0, width, height);
    const d = imgData.data;
    const total = width * height;
    const visited = new Uint8Array(total);
    const mask = new Uint8Array(total);

    // Sample seed background color slightly inset (6%) so 1-4px dashed cut-line borders
    // on cropped passport photos never fool the sampler!
    const inX = Math.max(2, Math.floor(width * 0.06));
    const inY = Math.max(2, Math.floor(height * 0.06));
    const seedCoords = [
      [inX, inY],
      [Math.max(0, width - 1 - inX), inY],
      [Math.floor(width * 0.16), inY],
      [Math.floor(width * 0.84), inY],
    ];
    let sr = 0, sg = 0, sb = 0;
    for (const [sx, sy] of seedCoords) {
      const idx = (sy * width + sx) * 4;
      sr += d[idx];
      sg += d[idx + 1];
      sb += d[idx + 2];
    }
    sr /= seedCoords.length;
    sg /= seedCoords.length;
    sb /= seedCoords.length;

    const tolSq = tolerance * tolerance * 3;
    const stepBarrierSq = 32 * 32 * 3; // stops cleanly at clothing/hair/skin boundaries
    const queue = new Int32Array(total);
    let head = 0, tail = 0;

    function isLikelySkin(r, g, b) {
      return r > 75 && g > 40 && b > 20 && r > g && r > b && Math.abs(r - g) > 12;
    }

    function trySeed(x, y) {
      if (x < 0 || x >= width || y < 0 || y >= height) return;
      const p = y * width + x;
      if (visited[p]) return;
      const i = p * 4;
      if (isLikelySkin(d[i], d[i + 1], d[i + 2])) return;
      const dr = d[i] - sr;
      const dg = d[i + 1] - sg;
      const db = d[i + 2] - sb;
      if (dr * dr + dg * dg + db * db <= tolSq * 1.2) {
        visited[p] = 1;
        mask[p] = 1;
        queue[tail++] = p;
      }
    }

    // Seed along top & inset-top + upper 45% of left/right (skips outer cut-lines, never touches clothes!)
    for (let x = 0; x < width; x++) {
      trySeed(x, 0);
      trySeed(x, inY);
    }
    const sideLimit = Math.floor(height * 0.45);
    for (let y = 0; y < sideLimit; y++) {
      trySeed(0, y);
      trySeed(inX, y);
      trySeed(width - 1, y);
      trySeed(width - 1 - inX, y);
    }

    while (head < tail) {
      const p = queue[head++];
      const x = p % width;
      const y = (p - x) / width;
      const pi = p * 4;
      const pr = d[pi], pg = d[pi + 1], pb = d[pi + 2];

      const neighbors = [
        x > 0 ? p - 1 : -1,
        x < width - 1 ? p + 1 : -1,
        y > 0 ? p - width : -1,
        y < height - 1 ? p + width : -1,
      ];

      for (const np of neighbors) {
        if (np < 0 || visited[np]) continue;
        const ni = np * 4;
        if (isLikelySkin(d[ni], d[ni + 1], d[ni + 2])) continue;
        const dr1 = d[ni] - sr, dg1 = d[ni + 1] - sg, db1 = d[ni + 2] - sb;
        const dr2 = d[ni] - pr, dg2 = d[ni + 1] - pg, db2 = d[ni + 2] - pb;
        const distSeed = dr1 * dr1 + dg1 * dg1 + db1 * db1;
        const distStep = dr2 * dr2 + dg2 * dg2 + db2 * db2;
        if (distSeed <= tolSq && distStep <= stepBarrierSq) {
          visited[np] = 1;
          mask[np] = 1;
          queue[tail++] = np;
        }
      }
    }

    // Apply target color with subtle 1px anti-aliased fringe
    for (let p = 0; p < total; p++) {
      const i = p * 4;
      if (mask[p]) {
        d[i] = tr;
        d[i + 1] = tg;
        d[i + 2] = tb;
      } else {
        const x = p % width;
        const y = (p - x) / width;
        let bgNeighbors = 0;
        if (x > 0 && mask[p - 1]) bgNeighbors++;
        if (x < width - 1 && mask[p + 1]) bgNeighbors++;
        if (y > 0 && mask[p - width]) bgNeighbors++;
        if (y < height - 1 && mask[p + width]) bgNeighbors++;
        if (bgNeighbors >= 2) {
          const blend = 0.4;
          d[i] = Math.round(d[i] * (1 - blend) + tr * blend);
          d[i + 1] = Math.round(d[i + 1] * (1 - blend) + tg * blend);
          d[i + 2] = Math.round(d[i + 2] * (1 - blend) + tb * blend);
        }
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }

  return {
    showLoading,
    hideLoading,
    showToast,
    downloadBlob,
    formatBytes,
    detectAutoCropRect,
    applyScanEnhance,
    replacePassportBackground,
  };
})();
