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

  // Configure PDF.js worker once loaded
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
      const count = Math.min(120, Math.floor((starCanvas.width * starCanvas.height) / 14000));
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * starCanvas.width,
        y: Math.random() * starCanvas.height,
        r: Math.random() * 1.4 + 0.3,
        a: Math.random() * 0.65 + 0.2,
        da: (Math.random() - 0.5) * 0.015,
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
   * Smart Auto-Crop for IDs, DLs, scanned documents, and photos with borders/table backgrounds.
   * Samples the 4 corner regions to estimate background color, then finds the tight bounding
   * box of foreground pixels that differ from the background.
   */
  function detectAutoCropRect(imgOrCanvas) {
    const maxSample = 320;
    const srcW = imgOrCanvas.naturalWidth || imgOrCanvas.width;
    const srcH = imgOrCanvas.naturalHeight || imgOrCanvas.height;
    const scale = Math.min(1, maxSample / Math.max(srcW, srcH));
    const w = Math.max(16, Math.round(srcW * scale));
    const h = Math.max(16, Math.round(srcH * scale));

    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(imgOrCanvas, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;

    // Sample border strips (top/bottom/left/right 4% edges) to estimate median background color
    const borderR = [], borderG = [], borderB = [];
    const bandX = Math.max(2, Math.floor(w * 0.04));
    const bandY = Math.max(2, Math.floor(h * 0.04));

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (x < bandX || x >= w - bandX || y < bandY || y >= h - bandY) {
          const i = (y * w + x) * 4;
          borderR.push(data[i]);
          borderG.push(data[i + 1]);
          borderB.push(data[i + 2]);
        }
      }
    }
    borderR.sort((a, b) => a - b);
    borderG.sort((a, b) => a - b);
    borderB.sort((a, b) => a - b);
    const mid = Math.floor(borderR.length / 2);
    const bgR = borderR[mid];
    const bgG = borderG[mid];
    const bgB = borderB[mid];

    // Row & column foreground density
    const threshold = 38;
    const rowFg = new Int32Array(h);
    const colFg = new Int32Array(w);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const diff =
          Math.abs(data[i] - bgR) +
          Math.abs(data[i + 1] - bgG) +
          Math.abs(data[i + 2] - bgB);
        if (diff > threshold) {
          rowFg[y]++;
          colFg[x]++;
        }
      }
    }

    const minRowHits = Math.max(3, Math.floor(w * 0.08));
    const minColHits = Math.max(3, Math.floor(h * 0.08));

    let top = 0;
    while (top < h - 1 && rowFg[top] < minRowHits) top++;
    let bottom = h - 1;
    while (bottom > top && rowFg[bottom] < minRowHits) bottom--;

    let left = 0;
    while (left < w - 1 && colFg[left] < minColHits) left++;
    let right = w - 1;
    while (right > left && colFg[right] < minColHits) right--;

    // Guard against over-cropping tiny regions (must keep at least 20% area)
    const cropW = right - left + 1;
    const cropH = bottom - top + 1;
    if (cropW < w * 0.2 || cropH < h * 0.2) {
      return { x: 0, y: 0, w: 1, h: 1 };
    }

    // Small 1% safety pad so edges of IDs/cards aren't shaved off
    const padX = Math.max(1, Math.round(w * 0.01));
    const padY = Math.max(1, Math.round(h * 0.01));
    left = Math.max(0, left - padX);
    top = Math.max(0, top - padY);
    right = Math.min(w - 1, right + padX);
    bottom = Math.min(h - 1, bottom + padY);

    return {
      x: left / w,
      y: top / h,
      w: (right - left + 1) / w,
      h: (bottom - top + 1) / h,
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
      // Gently whiten near-white paper backgrounds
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

  return {
    showToast,
    downloadBlob,
    formatBytes,
    detectAutoCropRect,
    applyScanEnhance,
  };
})();
