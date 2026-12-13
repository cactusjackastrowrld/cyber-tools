(() => {
  const MM_TO_PT = 72 / 25.4;

  const PAPER_SIZES_MM = {
    A4: [210, 297],
    Letter: [215.9, 279.4],
    Legal: [215.9, 355.6],
    A5: [148, 210],
    A3: [297, 420],
  };

  const EXACT_PRESETS_MM = {
    id_card: { w: 85.6, h: 54 },
    passport_ke: { w: 35, h: 45 },
    passport_us: { w: 51, h: 51 },
  };

  const state = {
    items: [], // { id, name, file, origUrl, previewUrl, hash, rotation, crop:{x,y,w,h}, enhanced }
    nextId: 1,
    editingId: null,
  };

  // DOM refs
  const dropZone = document.getElementById("dropZone");
  const fileInput = document.getElementById("fileInput");
  const folderInput = document.getElementById("folderInput");
  const chkDedup = document.getElementById("chkDedup");
  const btnAutoCropAll = document.getElementById("btnAutoCropAll");
  const btnEnhanceAll = document.getElementById("btnEnhanceAll");
  const statsBar = document.getElementById("statsBar");
  const statUnique = document.getElementById("statUnique");
  const statPages = document.getElementById("statPages");
  const statDupes = document.getElementById("statDupes");

  const selSizeMode = document.getElementById("selSizeMode");
  const gridOptionsBox = document.getElementById("gridOptionsBox");
  const customMmBox = document.getElementById("customMmBox");
  const selPerPage = document.getElementById("selPerPage");
  const customGridRow = document.getElementById("customGridRow");
  const inpCols = document.getElementById("inpCols");
  const inpRows = document.getElementById("inpRows");
  const rngScale = document.getElementById("rngScale");
  const lblScale = document.getElementById("lblScale");
  const inpExactW = document.getElementById("inpExactW");
  const inpExactH = document.getElementById("inpExactH");
  const selPaper = document.getElementById("selPaper");
  const selOrientation = document.getElementById("selOrientation");
  const selFit = document.getElementById("selFit");
  const inpMargin = document.getElementById("inpMargin");
  const inpGap = document.getElementById("inpGap");
  const chkCutLines = document.getElementById("chkCutLines");
  const inpFilename = document.getElementById("inpFilename");
  const btnClear = document.getElementById("btnClear");
  const btnExport = document.getElementById("btnExport");
  const previewList = document.getElementById("previewList");
  const previewTitle = document.getElementById("previewTitle");
  const statusText = document.getElementById("statusText");

  // Crop Modal DOM
  const cropModal = document.getElementById("cropModal");
  const cropCanvas = document.getElementById("cropCanvas");
  const btnCropClose = document.getElementById("btnCropClose");
  const btnCropAuto = document.getElementById("btnCropAuto");
  const btnCropRotate = document.getElementById("btnCropRotate");
  const btnCropReset = document.getElementById("btnCropReset");
  const btnCropApply = document.getElementById("btnCropApply");

  function naturalSort(a, b) {
    return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" });
  }

  async function hashBuffer(arrayBuffer) {
    if (window.crypto && crypto.subtle) {
      const digest = await crypto.subtle.digest("SHA-256", arrayBuffer);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    }
    const bytes = new Uint8Array(arrayBuffer);
    let h1 = 0xdeadbeef ^ bytes.length;
    let h2 = 0x41c6ce57 ^ bytes.length;
    for (let i = 0; i < bytes.length; i++) {
      const ch = bytes[i];
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    return `${bytes.length}-${(h2 >>> 0).toString(16)}-${(h1 >>> 0).toString(16)}`;
  }

  function loadImageElement(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = url;
    });
  }

  function isUnmodified(item) {
    return (
      item.rotation === 0 &&
      !item.enhanced &&
      item.crop.x === 0 &&
      item.crop.y === 0 &&
      item.crop.w === 1 &&
      item.crop.h === 1
    );
  }

  /**
   * Renders an item with its current rotation, crop, and scan-enhance to a canvas.
   */
  async function renderItemToCanvas(item, maxDim = 2200) {
    const img = await loadImageElement(item.origUrl);
    const rot = ((item.rotation % 360) + 360) % 360;
    const swap = rot === 90 || rot === 270;
    const rotW = swap ? img.naturalHeight : img.naturalWidth;
    const rotH = swap ? img.naturalWidth : img.naturalHeight;

    // 1. Rotate into full rotated canvas (capped to maxDim for speed)
    const scale = Math.min(1, maxDim / Math.max(rotW, rotH));
    const rw = Math.max(1, Math.round(rotW * scale));
    const rh = Math.max(1, Math.round(rotH * scale));

    const rotCanvas = document.createElement("canvas");
    rotCanvas.width = rw;
    rotCanvas.height = rh;
    const rctx = rotCanvas.getContext("2d", { willReadFrequently: true });
    rctx.fillStyle = "#ffffff";
    rctx.fillRect(0, 0, rw, rh);
    rctx.translate(rw / 2, rh / 2);
    rctx.rotate((rot * Math.PI) / 180);
    if (swap) {
      rctx.drawImage(img, -rh / 2, -rw / 2, rh, rw);
    } else {
      rctx.drawImage(img, -rw / 2, -rh / 2, rw, rh);
    }

    // 2. Crop from rotated canvas
    const sx = Math.round(item.crop.x * rw);
    const sy = Math.round(item.crop.y * rh);
    const sw = Math.max(1, Math.round(item.crop.w * rw));
    const sh = Math.max(1, Math.round(item.crop.h * rh));

    const out = document.createElement("canvas");
    out.width = sw;
    out.height = sh;
    const octx = out.getContext("2d", { willReadFrequently: true });
    octx.drawImage(rotCanvas, sx, sy, sw, sh, 0, 0, sw, sh);

    // 3. Optional CamScanner enhance
    if (item.enhanced) {
      Astro.applyScanEnhance(octx, sw, sh);
    }
    return out;
  }

  async function refreshItemPreview(item) {
    if (isUnmodified(item)) {
      if (item.previewUrl && item.previewUrl !== item.origUrl) {
        URL.revokeObjectURL(item.previewUrl);
      }
      item.previewUrl = item.origUrl;
      return;
    }
    const canvas = await renderItemToCanvas(item, 900);
    const blob = await new Promise((res) => canvas.toBlob(res, "image/jpeg", 0.88));
    if (item.previewUrl && item.previewUrl !== item.origUrl) {
      URL.revokeObjectURL(item.previewUrl);
    }
    item.previewUrl = URL.createObjectURL(blob);
  }

  function getPageMm() {
    const [w, h] = PAPER_SIZES_MM[selPaper.value] || PAPER_SIZES_MM.A4;
    return selOrientation.value === "landscape" ? { width: h, height: w } : { width: w, height: h };
  }

  /**
   * Computes exact cell boxes (in mm from top-left) for a single page.
   */
  function getPageLayoutMm() {
    const pageMm = getPageMm();
    const margin = Math.max(0, parseFloat(inpMargin.value) || 0);
    const gap = Math.max(0, parseFloat(inpGap.value) || 0);
    const mode = selSizeMode.value;
    const availW = Math.max(10, pageMm.width - 2 * margin);
    const availH = Math.max(10, pageMm.height - 2 * margin);

    let cols, rows, cellW, cellH, offsetX, offsetY;

    if (mode === "grid") {
      const val = selPerPage.value;
      if (val === "custom") {
        cols = Math.max(1, Math.min(8, parseInt(inpCols.value, 10) || 2));
        rows = Math.max(1, Math.min(8, parseInt(inpRows.value, 10) || 2));
      } else {
        const n = parseInt(val, 10);
        const lMap = { 1: [1, 1], 2: [2, 1], 4: [2, 2], 6: [3, 2], 8: [4, 2], 9: [3, 3] };
        const pMap = { 1: [1, 1], 2: [1, 2], 4: [2, 2], 6: [2, 3], 8: [2, 4], 9: [3, 3] };
        [cols, rows] = (selOrientation.value === "landscape" ? lMap : pMap)[n] || [2, 2];
      }
      const scale = Math.max(0.3, Math.min(1, (parseInt(rngScale.value, 10) || 100) / 100));
      const baseCellW = (availW - (cols - 1) * gap) / cols;
      const baseCellH = (availH - (rows - 1) * gap) / rows;
      cellW = baseCellW * scale;
      cellH = baseCellH * scale;
      const totalW = cols * cellW + (cols - 1) * gap;
      const totalH = rows * cellH + (rows - 1) * gap;
      offsetX = (pageMm.width - totalW) / 2;
      offsetY = (pageMm.height - totalH) / 2;
    } else {
      const dims =
        mode === "custom_mm"
          ? {
              w: Math.max(15, parseFloat(inpExactW.value) || 85.6),
              h: Math.max(15, parseFloat(inpExactH.value) || 54),
            }
          : EXACT_PRESETS_MM[mode];
      cellW = Math.min(dims.w, availW);
      cellH = Math.min(dims.h, availH);
      cols = Math.max(1, Math.floor((availW + gap) / (cellW + gap)));
      rows = Math.max(1, Math.floor((availH + gap) / (cellH + gap)));
      const totalW = cols * cellW + (cols - 1) * gap;
      offsetX = (pageMm.width - totalW) / 2;
      offsetY = margin;
    }

    const cells = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        cells.push({
          x: offsetX + c * (cellW + gap),
          y: offsetY + r * (cellH + gap),
          w: cellW,
          h: cellH,
        });
      }
    }

    return { pageMm, cols, rows, cellW, cellH, cells };
  }

  function getActiveItems() {
    if (!chkDedup.checked) return state.items;
    const seen = new Set();
    const out = [];
    for (const item of state.items) {
      if (seen.has(item.hash)) continue;
      seen.add(item.hash);
      out.push(item);
    }
    return out;
  }

  async function addFiles(fileList) {
    const files = Array.from(fileList)
      .filter((f) => f.type.startsWith("image/") || /\.(jpe?g|png|webp|bmp|gif)$/i.test(f.name))
      .sort(naturalSort);

    if (!files.length) {
      Astro.showToast("No image files found.");
      return;
    }

    statusText.textContent = `Loading ${files.length} image(s)...`;

    for (const file of files) {
      const buf = await file.arrayBuffer();
      const hash = await hashBuffer(buf);
      const url = URL.createObjectURL(file);
      state.items.push({
        id: state.nextId++,
        name: file.name,
        file,
        origUrl: url,
        previewUrl: url,
        hash,
        rotation: 0,
        crop: { x: 0, y: 0, w: 1, h: 1 },
        enhanced: false,
      });
    }

    renderPreview();
    Astro.showToast(`Added ${files.length} image(s).`);
  }

  function removeItem(id) {
    const idx = state.items.findIndex((x) => x.id === id);
    if (idx !== -1) {
      const it = state.items[idx];
      URL.revokeObjectURL(it.origUrl);
      if (it.previewUrl && it.previewUrl !== it.origUrl) URL.revokeObjectURL(it.previewUrl);
      state.items.splice(idx, 1);
      renderPreview();
    }
  }

  function moveItem(id, dir) {
    const idx = state.items.findIndex((x) => x.id === id);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= state.items.length) return;
    [state.items[idx], state.items[target]] = [state.items[target], state.items[idx]];
    renderPreview();
  }

  async function rotateItem(id) {
    const item = state.items.find((x) => x.id === id);
    if (!item) return;
    item.rotation = (item.rotation + 90) % 360;
    // Reset crop when rotating so box doesn't misalign
    item.crop = { x: 0, y: 0, w: 1, h: 1 };
    await refreshItemPreview(item);
    renderPreview();
  }

  async function toggleEnhanceItem(id) {
    const item = state.items.find((x) => x.id === id);
    if (!item) return;
    item.enhanced = !item.enhanced;
    await refreshItemPreview(item);
    renderPreview();
  }

  async function autoCropAll() {
    const active = getActiveItems();
    if (!active.length) return;
    btnAutoCropAll.disabled = true;
    statusText.textContent = "Auto-cropping borders on all images...";
    for (const item of active) {
      item.crop = { x: 0, y: 0, w: 1, h: 1 };
      const canvas = await renderItemToCanvas(item, 600);
      item.crop = Astro.detectAutoCropRect(canvas);
      await refreshItemPreview(item);
    }
    btnAutoCropAll.disabled = false;
    renderPreview();
    Astro.showToast(`Auto-cropped ${active.length} image(s)!`);
  }

  async function toggleEnhanceAll() {
    const active = getActiveItems();
    if (!active.length) return;
    const anyOff = active.some((x) => !x.enhanced);
    btnEnhanceAll.disabled = true;
    statusText.textContent = anyOff ? "Applying Scan Enhance..." : "Removing Scan Enhance...";
    for (const item of active) {
      item.enhanced = anyOff;
      await refreshItemPreview(item);
    }
    btnEnhanceAll.disabled = false;
    renderPreview();
    Astro.showToast(anyOff ? "Scan Enhance ON for all images!" : "Scan Enhance turned OFF.");
  }

  function clearAll() {
    for (const it of state.items) {
      URL.revokeObjectURL(it.origUrl);
      if (it.previewUrl && it.previewUrl !== it.origUrl) URL.revokeObjectURL(it.previewUrl);
    }
    state.items = [];
    fileInput.value = "";
    folderInput.value = "";
    renderPreview();
  }

  function renderPreview() {
    const active = getActiveItems();
    const skippedDupes = state.items.length - active.length;
    const layout = getPageLayoutMm();
    const perPage = layout.cells.length;
    const totalPages = Math.ceil(active.length / perPage);
    const fitMode = selFit.value;
    const objectFit = fitMode === "stretch" ? "fill" : fitMode;
    const cutLines = chkCutLines.checked;

    const hasItems = state.items.length > 0;
    btnClear.disabled = !hasItems;
    btnExport.disabled = active.length === 0;
    btnAutoCropAll.disabled = active.length === 0;
    btnEnhanceAll.disabled = active.length === 0;

    if (!hasItems) {
      statsBar.classList.add("hidden");
      previewTitle.textContent = "Live Page Preview";
      statusText.textContent = "Hover any image to Crop, Rotate, Scan-Enhance, or Reorder";
      previewList.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">🪐</div>
          <p>Ready for Cyber Print Jobs</p>
          <span>Add photos, IDs, or DLs on the left — auto-crop, rotate upside-down scans, and export print-ready PDFs.</span>
        </div>`;
      return;
    }

    statsBar.classList.remove("hidden");
    statUnique.textContent = `${active.length} image${active.length === 1 ? "" : "s"}`;
    statPages.textContent = `${totalPages} page${totalPages === 1 ? "" : "s"}`;
    if (skippedDupes > 0) {
      statDupes.textContent = `${skippedDupes} duplicate${skippedDupes === 1 ? "" : "s"} skipped`;
      statDupes.classList.remove("hidden");
    } else {
      statDupes.classList.add("hidden");
    }

    const sizeLabel =
      selSizeMode.value === "grid"
        ? `${layout.cols}×${layout.rows} grid (${Math.round(layout.cellW)}×${Math.round(layout.cellH)} mm)`
        : `${layout.cellW.toFixed(1)}×${layout.cellH.toFixed(1)} mm (${perPage}/page)`;

    previewTitle.textContent = `Live Page Preview (${totalPages} page${totalPages === 1 ? "" : "s"})`;
    statusText.textContent = `${selPaper.value} ${selOrientation.value} · ${sizeLabel}`;

    previewList.innerHTML = "";
    const { pageMm, cells } = layout;

    for (let p = 0; p < totalPages; p++) {
      const wrapper = document.createElement("div");
      wrapper.className = "page-wrapper";

      const label = document.createElement("div");
      label.className = "page-label";
      label.textContent = `Page ${p + 1} of ${totalPages}`;
      wrapper.appendChild(label);

      const sheet = document.createElement("div");
      sheet.className = `page-sheet ${selOrientation.value}`;
      sheet.style.aspectRatio = `${pageMm.width} / ${pageMm.height}`;

      for (let i = 0; i < perPage; i++) {
        const item = active[p * perPage + i];
        if (!item) break;
        const box = cells[i];

        const cell = document.createElement("div");
        cell.className = `sheet-cell${cutLines ? " cut-lines" : ""}`;
        cell.style.left = `${(box.x / pageMm.width) * 100}%`;
        cell.style.top = `${(box.y / pageMm.height) * 100}%`;
        cell.style.width = `${(box.w / pageMm.width) * 100}%`;
        cell.style.height = `${(box.h / pageMm.height) * 100}%`;

        const img = document.createElement("img");
        img.src = item.previewUrl;
        img.alt = item.name;
        img.style.objectFit = objectFit;
        cell.appendChild(img);

        const nameTag = document.createElement("span");
        nameTag.className = "cell-name";
        nameTag.textContent = item.name + (item.enhanced ? " ✨" : "");
        cell.appendChild(nameTag);

        const toolbar = document.createElement("div");
        toolbar.className = "cell-toolbar";

        const makeBtn = (icon, title, fn, extraClass = "") => {
          const b = document.createElement("button");
          b.className = `cell-btn ${extraClass}`;
          b.title = title;
          b.textContent = icon;
          b.addEventListener("click", (e) => {
            e.stopPropagation();
            fn();
          });
          return b;
        };

        toolbar.appendChild(makeBtn("✂️", "Crop / Auto-Crop", () => openCropModal(item.id)));
        toolbar.appendChild(makeBtn("↻", "Rotate 90°", () => rotateItem(item.id)));
        toolbar.appendChild(makeBtn("✨", "Toggle Scan Enhance", () => toggleEnhanceItem(item.id)));
        toolbar.appendChild(makeBtn("◀", "Move Left", () => moveItem(item.id, -1)));
        toolbar.appendChild(makeBtn("▶", "Move Right", () => moveItem(item.id, 1)));
        toolbar.appendChild(makeBtn("×", "Remove", () => removeItem(item.id), "del"));

        cell.appendChild(toolbar);
        sheet.appendChild(cell);
      }

      wrapper.appendChild(sheet);
      previewList.appendChild(wrapper);
    }
  }

  // ==================== MANUAL & AUTO CROP MODAL ====================
  let cropState = {
    item: null,
    baseCanvas: null,
    rect: { x: 0, y: 0, w: 1, h: 1 },
    dragging: false,
    startX: 0,
    startY: 0,
  };

  async function loadCropModalCanvas(item) {
    const tempItem = { ...item, crop: { x: 0, y: 0, w: 1, h: 1 } };
    cropState.baseCanvas = await renderItemToCanvas(tempItem, 900);
    cropCanvas.width = cropState.baseCanvas.width;
    cropCanvas.height = cropState.baseCanvas.height;
    drawCropOverlay();
  }

  function drawCropOverlay() {
    const ctx = cropCanvas.getContext("2d");
    const w = cropCanvas.width;
    const h = cropCanvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(cropState.baseCanvas, 0, 0);

    // Darken outside crop rect
    const rx = cropState.rect.x * w;
    const ry = cropState.rect.y * h;
    const rw = cropState.rect.w * w;
    const rh = cropState.rect.h * h;

    ctx.fillStyle = "rgba(5, 3, 15, 0.58)";
    ctx.fillRect(0, 0, w, ry);
    ctx.fillRect(0, ry + rh, w, h - (ry + rh));
    ctx.fillRect(0, ry, rx, rh);
    ctx.fillRect(rx + rw, ry, w - (rx + rw), rh);

    ctx.strokeStyle = "#2ee6ff";
    ctx.lineWidth = Math.max(2, w / 260);
    ctx.strokeRect(rx, ry, rw, rh);
  }

  async function openCropModal(id) {
    const item = state.items.find((x) => x.id === id);
    if (!item) return;
    cropState.item = item;
    cropState.rect = { ...item.crop };
    cropModal.classList.remove("hidden");
    await loadCropModalCanvas(item);
  }

  function canvasRelPos(e) {
    const bounds = cropCanvas.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - bounds.left) / bounds.width));
    const y = Math.max(0, Math.min(1, (e.clientY - bounds.top) / bounds.height));
    return { x, y };
  }

  cropCanvas.addEventListener("pointerdown", (e) => {
    cropCanvas.setPointerCapture(e.pointerId);
    const p = canvasRelPos(e);
    cropState.dragging = true;
    cropState.startX = p.x;
    cropState.startY = p.y;
    cropState.rect = { x: p.x, y: p.y, w: 0.01, h: 0.01 };
    drawCropOverlay();
  });

  cropCanvas.addEventListener("pointermove", (e) => {
    if (!cropState.dragging) return;
    const p = canvasRelPos(e);
    const x = Math.min(cropState.startX, p.x);
    const y = Math.min(cropState.startY, p.y);
    const w = Math.max(0.05, Math.abs(p.x - cropState.startX));
    const h = Math.max(0.05, Math.abs(p.y - cropState.startY));
    cropState.rect = { x, y, w: Math.min(w, 1 - x), h: Math.min(h, 1 - y) };
    drawCropOverlay();
  });

  cropCanvas.addEventListener("pointerup", () => {
    cropState.dragging = false;
  });

  btnCropAuto.addEventListener("click", () => {
    if (!cropState.baseCanvas) return;
    cropState.rect = Astro.detectAutoCropRect(cropState.baseCanvas);
    drawCropOverlay();
  });

  btnCropRotate.addEventListener("click", async () => {
    if (!cropState.item) return;
    cropState.item.rotation = (cropState.item.rotation + 90) % 360;
    cropState.rect = { x: 0, y: 0, w: 1, h: 1 };
    await loadCropModalCanvas(cropState.item);
  });

  btnCropReset.addEventListener("click", () => {
    cropState.rect = { x: 0, y: 0, w: 1, h: 1 };
    drawCropOverlay();
  });

  btnCropClose.addEventListener("click", () => {
    cropModal.classList.add("hidden");
  });

  btnCropApply.addEventListener("click", async () => {
    if (!cropState.item) return;
    cropState.item.crop = { ...cropState.rect };
    await refreshItemPreview(cropState.item);
    cropModal.classList.add("hidden");
    renderPreview();
    Astro.showToast("Crop applied!");
  });

  // ==================== PDF EXPORT ====================
  async function itemToEmbeddableImage(pdfDoc, item) {
    if (isUnmodified(item)) {
      const type = (item.file.type || "").toLowerCase();
      const bytes = new Uint8Array(await item.file.arrayBuffer());
      if (type === "image/jpeg" || type === "image/jpg" || /\.jpe?g$/i.test(item.name)) {
        return pdfDoc.embedJpg(bytes);
      }
      if (type === "image/png" || /\.png$/i.test(item.name)) {
        return pdfDoc.embedPng(bytes);
      }
    }
    const canvas = await renderItemToCanvas(item, 2400);
    const blob = await new Promise((res) => canvas.toBlob(res, "image/jpeg", 0.92));
    return pdfDoc.embedJpg(new Uint8Array(await blob.arrayBuffer()));
  }

  async function exportPdf() {
    const active = getActiveItems();
    if (!active.length) return;
    if (typeof PDFLib === "undefined") {
      Astro.showToast("PDF library not loaded yet. Check your internet connection.");
      return;
    }

    btnExport.disabled = true;
    btnExport.textContent = "Building PDF...";

    try {
      const { PDFDocument, rgb, pushGraphicsState, popGraphicsState, moveTo, lineTo, closePath, clip, endPath } = PDFLib;
      const pdfDoc = await PDFDocument.create();
      const layout = getPageLayoutMm();
      const { pageMm, cells } = layout;
      const pageW = pageMm.width * MM_TO_PT;
      const pageH = pageMm.height * MM_TO_PT;
      const perPage = cells.length;
      const totalPages = Math.ceil(active.length / perPage);
      const fitMode = selFit.value;
      const cutLines = chkCutLines.checked;

      for (let p = 0; p < totalPages; p++) {
        statusText.textContent = `Building PDF: page ${p + 1} of ${totalPages}...`;
        const page = pdfDoc.addPage([pageW, pageH]);

        for (let idx = 0; idx < perPage; idx++) {
          const item = active[p * perPage + idx];
          if (!item) break;
          const box = cells[idx];

          const cellX = box.x * MM_TO_PT;
          const cellW = box.w * MM_TO_PT;
          const cellH = box.h * MM_TO_PT;
          const cellY = pageH - (box.y + box.h) * MM_TO_PT;

          const img = await itemToEmbeddableImage(pdfDoc, item);
          const imgRatio = img.width / img.height;
          const cellRatio = cellW / cellH;

          if (fitMode === "stretch") {
            page.drawImage(img, { x: cellX, y: cellY, width: cellW, height: cellH });
          } else if (fitMode === "contain") {
            let drawW, drawH;
            if (imgRatio > cellRatio) {
              drawW = cellW;
              drawH = cellW / imgRatio;
            } else {
              drawH = cellH;
              drawW = cellH * imgRatio;
            }
            page.drawImage(img, {
              x: cellX + (cellW - drawW) / 2,
              y: cellY + (cellH - drawH) / 2,
              width: drawW,
              height: drawH,
            });
          } else {
            let drawW, drawH;
            if (imgRatio > cellRatio) {
              drawH = cellH;
              drawW = cellH * imgRatio;
            } else {
              drawW = cellW;
              drawH = cellW / imgRatio;
            }
            page.pushOperators(
              pushGraphicsState(),
              moveTo(cellX, cellY),
              lineTo(cellX + cellW, cellY),
              lineTo(cellX + cellW, cellY + cellH),
              lineTo(cellX, cellY + cellH),
              closePath(),
              clip(),
              endPath()
            );
            page.drawImage(img, {
              x: cellX + (cellW - drawW) / 2,
              y: cellY + (cellH - drawH) / 2,
              width: drawW,
              height: drawH,
            });
            page.pushOperators(popGraphicsState());
          }

          if (cutLines) {
            page.drawRectangle({
              x: cellX,
              y: cellY,
              width: cellW,
              height: cellH,
              borderColor: rgb(0.55, 0.55, 0.55),
              borderWidth: 0.6,
              borderDashArray: [4, 3],
            });
          }
        }
      }

      const pdfBytes = await pdfDoc.save();
      let fname = (inpFilename.value || "astroworld_print.pdf").trim();
      if (!fname.toLowerCase().endsWith(".pdf")) fname += ".pdf";
      Astro.downloadBlob(new Blob([pdfBytes], { type: "application/pdf" }), fname);
      Astro.showToast(`Downloaded ${fname} (${totalPages} pages)!`);
    } catch (err) {
      console.error(err);
      Astro.showToast(`PDF error: ${err.message}`);
    } finally {
      btnExport.disabled = false;
      btnExport.textContent = "Download PDF";
      renderPreview();
    }
  }

  // Event listeners
  fileInput.addEventListener("change", (e) => addFiles(e.target.files));
  folderInput.addEventListener("change", (e) => addFiles(e.target.files));

  dropZone.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropZone.classList.add("dragover");
  });
  dropZone.addEventListener("dragleave", () => dropZone.classList.remove("dragover"));
  dropZone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropZone.classList.remove("dragover");
    if (e.dataTransfer.files) addFiles(e.dataTransfer.files);
  });

  selSizeMode.addEventListener("change", () => {
    const m = selSizeMode.value;
    gridOptionsBox.classList.toggle("hidden", m !== "grid");
    customMmBox.classList.toggle("hidden", m !== "custom_mm");
    if (m === "id_card" || m === "passport_ke" || m === "passport_us") {
      chkCutLines.checked = true;
      selOrientation.value = "portrait";
    }
    renderPreview();
  });

  selPerPage.addEventListener("change", () => {
    customGridRow.classList.toggle("hidden", selPerPage.value !== "custom");
    renderPreview();
  });

  rngScale.addEventListener("input", () => {
    lblScale.textContent = `${rngScale.value}%`;
    renderPreview();
  });

  [chkDedup, inpCols, inpRows, inpExactW, inpExactH, selPaper, selOrientation, selFit, inpMargin, inpGap, chkCutLines].forEach(
    (el) => {
      el.addEventListener("input", renderPreview);
      el.addEventListener("change", renderPreview);
    }
  );

  btnAutoCropAll.addEventListener("click", autoCropAll);
  btnEnhanceAll.addEventListener("click", toggleEnhanceAll);
  btnClear.addEventListener("click", clearAll);
  btnExport.addEventListener("click", exportPdf);
})();
