window.Astro = (() => {
  const toastEl = document.getElementById("toast");
  let toastTimer = null;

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
  });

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
   * Upgraded Dual-Pass Auto-Crop for IDs, Business Cards, Scanned Documents, and Photos.
   * Uses per-side background estimation + Sobel gradient energy so uneven lighting
   * and light-grey scanner beds are trimmed accurately.
   * Returns { x, y, w, h, changed: boolean } in normalized 0..1 coordinates.
   */
  function detectAutoCropRect(imgOrCanvas) {
    const maxSample = 280;
    const srcW = imgOrCanvas.naturalWidth || imgOrCanvas.width;
    const srcH = imgOrCanvas.naturalHeight || imgOrCanvas.height;
    const scale = Math.min(1, maxSample / Math.max(srcW, srcH));
    const w = Math.max(24, Math.round(srcW * scale));
    const h = Math.max(24, Math.round(srcH * scale));

    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(imgOrCanvas, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;

    // Sample median color of each edge separately
    function edgeMedian(pixels) {
      const rs = [], gs = [], bs = [];
      for (const idx of pixels) {
        rs.push(data[idx]);
        gs.push(data[idx + 1]);
        bs.push(data[idx + 2]);
      }
      rs.sort((a, b) => a - b);
      gs.sort((a, b) => a - b);
      bs.sort((a, b) => a - b);
      const m = Math.floor(rs.length / 2);
      return [rs[m], gs[m], bs[m]];
    }

    const topPx = [], botPx = [], leftPx = [], rightPx = [];
    for (let x = 0; x < w; x++) {
      topPx.push((0 * w + x) * 4, (1 * w + x) * 4);
      botPx.push(((h - 1) * w + x) * 4, ((h - 2) * w + x) * 4);
    }
    for (let y = 0; y < h; y++) {
      leftPx.push((y * w + 0) * 4, (y * w + 1) * 4);
      rightPx.push((y * w + (w - 1)) * 4, (y * w + (w - 2)) * 4);
    }
    const bgTop = edgeMedian(topPx);
    const bgBot = edgeMedian(botPx);
    const bgLeft = edgeMedian(leftPx);
    const bgRight = edgeMedian(rightPx);

    // Grayscale for gradient energy (catches white cards on light scanner beds!)
    const gray = new Float32Array(w * h);
    for (let i = 0, p = 0; p < w * h; i += 4, p++) {
      gray[p] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    }

    const colorThresh = 32;
    const gradThresh = 18;

    function rowHasContent(y, bgRef) {
      let hits = 0;
      for (let x = 2; x < w - 2; x++) {
        const i = (y * w + x) * 4;
        const cdiff =
          Math.abs(data[i] - bgRef[0]) +
          Math.abs(data[i + 1] - bgRef[1]) +
          Math.abs(data[i + 2] - bgRef[2]);
        const gy = y > 0 && y < h - 1 ? Math.abs(gray[(y + 1) * w + x] - gray[(y - 1) * w + x]) : 0;
        const gx = Math.abs(gray[y * w + (x + 1)] - gray[y * w + (x - 1)]);
        if (cdiff > colorThresh || gx + gy > gradThresh * 2) hits++;
      }
      return hits >= Math.max(4, Math.floor(w * 0.06));
    }

    function colHasContent(x, bgRef) {
      let hits = 0;
      for (let y = 2; y < h - 2; y++) {
        const i = (y * w + x) * 4;
        const cdiff =
          Math.abs(data[i] - bgRef[0]) +
          Math.abs(data[i + 1] - bgRef[1]) +
          Math.abs(data[i + 2] - bgRef[2]);
        const gx = x > 0 && x < w - 1 ? Math.abs(gray[y * w + (x + 1)] - gray[y * w + (x - 1)]) : 0;
        const gy = Math.abs(gray[(y + 1) * w + x] - gray[(y - 1) * w + x]);
        if (cdiff > colorThresh || gx + gy > gradThresh * 2) hits++;
      }
      return hits >= Math.max(4, Math.floor(h * 0.06));
    }

    let top = 0;
    while (top < h * 0.4 && !rowHasContent(top, bgTop)) top++;
    let bottom = h - 1;
    while (bottom > h * 0.6 && !rowHasContent(bottom, bgBot)) bottom--;
    let left = 0;
    while (left < w * 0.4 && !colHasContent(left, bgLeft)) left++;
    let right = w - 1;
    while (right > w * 0.6 && !colHasContent(right, bgRight)) right--;

    const cropW = right - left + 1;
    const cropH = bottom - top + 1;
    if (cropW < w * 0.25 || cropH < h * 0.25) {
      return { x: 0, y: 0, w: 1, h: 1, changed: false };
    }

    const changed = top > 2 || left > 2 || bottom < h - 3 || right < w - 3;
    if (!changed) {
      return { x: 0, y: 0, w: 1, h: 1, changed: false };
    }

    // Small 1% safety margin
    const padX = Math.max(1, Math.round(w * 0.008));
    const padY = Math.max(1, Math.round(h * 0.008));
    left = Math.max(0, left - padX);
    top = Math.max(0, top - padY);
    right = Math.min(w - 1, right + padX);
    bottom = Math.min(h - 1, bottom + padY);

    return {
      x: left / w,
      y: top / h,
      w: (right - left + 1) / w,
      h: (bottom - top + 1) / h,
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
   * Fast Passport Photo Background Replacer (Blue / White / Green / Red / Custom).
   * Uses BFS flood-fill starting from the outer border (top + upper left/right)
   * so the person's face & clothes are preserved while replacing the backdrop cleanly.
   */
  function replacePassportBackground(ctx, width, height, targetHex, tolerance = 58) {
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

    // Sample seed background color from top-left & top-right corners
    const seedCoords = [
      [2, 2],
      [width - 3, 2],
      [Math.floor(width * 0.15), 2],
      [Math.floor(width * 0.85), 2],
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
    const queue = new Int32Array(total);
    let head = 0, tail = 0;

    function trySeed(x, y) {
      const p = y * width + x;
      if (visited[p]) return;
      const i = p * 4;
      const dr = d[i] - sr;
      const dg = d[i + 1] - sg;
      const db = d[i + 2] - sb;
      if (dr * dr + dg * dg + db * db <= tolSq * 1.4) {
        visited[p] = 1;
        mask[p] = 1;
        queue[tail++] = p;
      }
    }

    // Seed along top border and upper 80% of left/right borders
    for (let x = 0; x < width; x++) trySeed(x, 0);
    const sideLimit = Math.floor(height * 0.85);
    for (let y = 0; y < sideLimit; y++) {
      trySeed(0, y);
      trySeed(width - 1, y);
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
        // Compare against both global seed AND immediate neighbor for smooth gradients
        const dr1 = d[ni] - sr, dg1 = d[ni + 1] - sg, db1 = d[ni + 2] - sb;
        const dr2 = d[ni] - pr, dg2 = d[ni + 1] - pg, db2 = d[ni + 2] - pb;
        if (dr1 * dr1 + dg1 * dg1 + db1 * db1 <= tolSq || (dr2 * dr2 + dg2 * dg2 + db2 * db2 <= 220 && dr1 * dr1 + dg1 * dg1 + db1 * db1 <= tolSq * 1.8)) {
          visited[np] = 1;
          mask[np] = 1;
          queue[tail++] = np;
        }
      }
    }

    // Apply target color with 1px soft edge feathering
    for (let p = 0; p < total; p++) {
      const i = p * 4;
      if (mask[p]) {
        d[i] = tr;
        d[i + 1] = tg;
        d[i + 2] = tb;
      } else {
        // Soften 1px fringe adjacent to background
        const x = p % width;
        const y = (p - x) / width;
        let bgNeighbors = 0;
        if (x > 0 && mask[p - 1]) bgNeighbors++;
        if (x < width - 1 && mask[p + 1]) bgNeighbors++;
        if (y > 0 && mask[p - width]) bgNeighbors++;
        if (y < height - 1 && mask[p + width]) bgNeighbors++;
        if (bgNeighbors >= 2) {
          const blend = 0.45;
          d[i] = Math.round(d[i] * (1 - blend) + tr * blend);
          d[i + 1] = Math.round(d[i + 1] * (1 - blend) + tg * blend);
          d[i + 2] = Math.round(d[i + 2] * (1 - blend) + tb * blend);
        }
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }

  return {
    showToast,
    downloadBlob,
    formatBytes,
    detectAutoCropRect,
    applyScanEnhance,
    replacePassportBackground,
  };
})();
