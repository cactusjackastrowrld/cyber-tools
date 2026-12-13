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

  const BG_PRESETS = [
    { key: "original", label: "Original", color: "transparent" },
    { key: "#0047FF", label: "Blue", color: "#0047FF" },
    { key: "#FFFFFF", label: "White", color: "#FFFFFF" },
    { key: "#00A651", label: "Green", color: "#00A651" },
    { key: "#D90429", label: "Red", color: "#D90429" },
    { key: "#38BDF8", label: "Sky", color: "#38BDF8" },
  ];

  const state = {
    // slots is a sparse array of item objects or null (allows dragging to any slot & blank pages!)
    slots: [], // each non-null: { id, name, file, origUrl, previewUrl, hash, rotation, crop:{x,y,w,h}, enhanced, bgColor, bgTol }
    pageOrients: {}, // optional per-page orientation overrides: { [pageIdx]: 'portrait'|'landscape' }
    extraPages: 0,
    nextId: 1,
    dragFromSlot: null,
  };

  // DOM refs
  const dropZone = document.getElementById("dropZone");
  const fileInput = document.getElementById("fileInput");
  const folderInput = document.getElementById("folderInput");
  const chkDedup = document.getElementById("chkDedup");
  const btnAutoCropAll = document.getElementById("btnAutoCropAll");
  const btnEnhanceAll = document.getElementById("btnEnhanceAll");
  const btnRevertEnhance = document.getElementById("btnRevertEnhance"); // now "Revert All"
  const btnUndo = document.getElementById("btnUndo");
  const btnAddPage = document.getElementById("btnAddPage");
  const statsBar = document.getElementById("statsBar");
  const statUnique = document.getElementById("statUnique");
  const statPages = document.getElementById("statPages");
  const statDupes = document.getElementById("statDupes");

  const selSizeMode = document.getElementById("selSizeMode");
  const chkGridCustomSize = document.getElementById("chkGridCustomSize");
  const gridCustomSizeBox = document.getElementById("gridCustomSizeBox");
  const btnGridResetDefaults = document.getElementById("btnGridResetDefaults");
  const selPerPage = document.getElementById("selPerPage");
  const chkGridCustomPos = document.getElementById("chkGridCustomPos");
  const gridPosBox = document.getElementById("gridPosBox");
  const selGridAlign = document.getElementById("selGridAlign");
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
  const btnGridPrint = document.getElementById("btnGridPrint");
  const btnExport = document.getElementById("btnExport");
  const previewList = document.getElementById("previewList");
  const previewTitle = document.getElementById("previewTitle");
  const statusText = document.getElementById("statusText");

  // Drag Copy/Move Popover
  const dropActionMenu = document.getElementById("dropActionMenu");
  const btnDropCopy = document.getElementById("btnDropCopy");
  const btnDropMove = document.getElementById("btnDropMove");
  const btnDropCancel = document.getElementById("btnDropCancel");
  let pendingDrop = null;

  // Crop & BG Modal DOM
  const cropModal = document.getElementById("cropModal");
  const cropCanvas = document.getElementById("cropCanvas");
  const btnCropClose = document.getElementById("btnCropClose");
  const btnCropAuto = document.getElementById("btnCropAuto");
  const btnCropRotate = document.getElementById("btnCropRotate");
  const btnCropReset = document.getElementById("btnCropReset");
  const btnCropFillA4 = document.getElementById("btnCropFillA4");
  const btnCropApply = document.getElementById("btnCropApply");
  const bgSwatchesEl = document.getElementById("bgSwatches");
  const rngBgTol = document.getElementById("rngBgTol");
  const lblBgTol = document.getElementById("lblBgTol");

  let skippedDupesCount = 0;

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
      h1 = Math.imul(h1 ^ bytes[i], 2654435761);
      h2 = Math.imul(h2 ^ bytes[i], 1597334677);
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
      (!item.bgColor || item.bgColor === "original") &&
      item.crop.x === 0 &&
      item.crop.y === 0 &&
      item.crop.w === 1 &&
      item.crop.h === 1
    );
  }

  function cloneItem(item) {
    return {
      ...item,
      id: state.nextId++,
      crop: { ...item.crop },
      // Share origUrl safely; previewUrl will be regenerated if edited independently
      sharedOrig: true,
    };
  }

  async function renderItemToCanvas(item, maxDim = 2000) {
    const img = await loadImageElement(item.origUrl);
    const rot = ((item.rotation % 360) + 360) % 360;
    const swap = rot === 90 || rot === 270;
    const rotW = swap ? img.naturalHeight : img.naturalWidth;
    const rotH = swap ? img.naturalWidth : img.naturalHeight;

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

    const sx = Math.round(item.crop.x * rw);
    const sy = Math.round(item.crop.y * rh);
    const sw = Math.max(1, Math.round(item.crop.w * rw));
    const sh = Math.max(1, Math.round(item.crop.h * rh));

    const out = document.createElement("canvas");
    out.width = sw;
    out.height = sh;
    const octx = out.getContext("2d", { willReadFrequently: true });
    octx.drawImage(rotCanvas, sx, sy, sw, sh, 0, 0, sw, sh);

    if (item.bgColor && item.bgColor !== "original") {
      Astro.replacePassportBackground(octx, sw, sh, item.bgColor, item.bgTol || 58);
    }
    if (item.enhanced) {
      Astro.applyScanEnhance(octx, sw, sh);
    }
    return out;
  }

  async function refreshItemPreview(item) {
    if (isUnmodified(item)) {
      item.previewUrl = item.origUrl;
      return;
    }
    const canvas = await renderItemToCanvas(item, 720);
    const blob = await new Promise((res) => canvas.toBlob(res, "image/jpeg", 0.88));
    item.previewUrl = URL.createObjectURL(blob);
  }

  function getPageOrient(pageIdx) {
    return state.pageOrients[pageIdx] || selOrientation.value;
  }

  function getPageMm(orientOverride) {
    const orient = orientOverride || selOrientation.value;
    const [w, h] = PAPER_SIZES_MM[selPaper.value] || PAPER_SIZES_MM.A4;
    return orient === "landscape" ? { width: h, height: w } : { width: w, height: h };
  }

  // Returns [cols, rows] for the chosen Row/Column format, or null for "auto"
  function getChosenGrid(orient) {
    const val = selPerPage.value;
    if (val === "auto") return null;
    if (val === "custom") {
      return [
        Math.max(1, Math.min(8, parseInt(inpCols.value, 10) || 2)),
        Math.max(1, Math.min(8, parseInt(inpRows.value, 10) || 2)),
      ];
    }
    const map = {
      "1": [1, 1],
      "2_row": [2, 1],
      "2_col": [1, 2],
      "3_row": [3, 1],
      "3_col": [1, 3],
      "4": [2, 2],
      "6_row": [3, 2],
      "6_col": [2, 3],
      "8": orient === "landscape" ? [4, 2] : [2, 4],
      "9": [3, 3],
    };
    return map[val] || null;
  }

  function getDefaultGridForMode(mode, orient) {
    if (mode === "grid_1") return [1, 1];
    if (mode === "grid_2") return orient === "landscape" ? [2, 1] : [1, 2];
    if (mode === "grid_4") return [2, 2];
    if (mode === "grid_6") return orient === "landscape" ? [3, 2] : [2, 3];
    if (mode === "grid_9") return [3, 3];
    return [2, 2];
  }

  function getPageLayoutMm(orientOverride) {
    const orient = orientOverride || selOrientation.value;
    const pageMm = getPageMm(orient);
    const margin = Math.max(0, parseFloat(inpMargin.value) || 0);
    const gap = Math.max(0, parseFloat(inpGap.value) || 0);
    const mode = selSizeMode.value;
    const customSizeOn = !!(chkGridCustomSize && chkGridCustomSize.checked);
    const customPosOn = !!(chkGridCustomPos && chkGridCustomPos.checked);
    const align = customPosOn && selGridAlign ? selGridAlign.value : "center_center";
    const availW = Math.max(10, pageMm.width - 2 * margin);
    const availH = Math.max(10, pageMm.height - 2 * margin);

    let cols, rows, cellW, cellH, totalW, totalH;
    const chosenGrid = customSizeOn ? getChosenGrid(orient) : null;
    const isGridMode = mode.startsWith("grid");

    if (isGridMode) {
      [cols, rows] = chosenGrid || getDefaultGridForMode(mode, orient);
      const scale = customSizeOn
        ? Math.max(0.3, Math.min(1, (parseInt(rngScale.value, 10) || 100) / 100))
        : 1;
      const baseCellW = (availW - (cols - 1) * gap) / cols;
      const baseCellH = (availH - (rows - 1) * gap) / rows;
      cellW = baseCellW * scale;
      cellH = baseCellH * scale;
      totalW = cols * cellW + (cols - 1) * gap;
      totalH = rows * cellH + (rows - 1) * gap;
    } else {
      const dims =
        mode === "custom_mm"
          ? {
              w: Math.max(15, parseFloat(inpExactW.value) || 85.6),
              h: Math.max(15, parseFloat(inpExactH.value) || 54),
            }
          : EXACT_PRESETS_MM[mode] || EXACT_PRESETS_MM.passport_ke;
      cellW = Math.min(dims.w, availW);
      cellH = Math.min(dims.h, availH);
      cols = Math.max(1, Math.floor((availW + gap) / (cellW + gap)));
      rows = Math.max(1, Math.floor((availH + gap) / (cellH + gap)));
      if (chosenGrid) {
        cols = Math.min(cols, chosenGrid[0]);
        rows = Math.min(rows, chosenGrid[1]);
      }
      totalW = cols * cellW + (cols - 1) * gap;
      totalH = rows * cellH + (rows - 1) * gap;
    }

    let offsetX = (pageMm.width - totalW) / 2;
    let offsetY = (pageMm.height - totalH) / 2;
    if (align === "top_center") {
      offsetX = (pageMm.width - totalW) / 2;
      offsetY = margin;
    } else if (align === "bottom_center") {
      offsetX = (pageMm.width - totalW) / 2;
      offsetY = pageMm.height - margin - totalH;
    } else if (align === "top_left") {
      offsetX = margin;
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

    return { orient, pageMm, cols, rows, cellW, cellH, cells };
  }

  function findNextFreeSlot(startAt = 0) {
    for (let i = startAt; i < state.slots.length; i++) {
      if (!state.slots[i]) return i;
    }
    return state.slots.length;
  }

  function countFilledSlots() {
    return state.slots.filter(Boolean).length;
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
    const existingHashes = new Set(state.slots.filter(Boolean).map((x) => x.hash));
    let added = 0;
    let skipped = 0;

    for (const file of files) {
      const buf = await file.arrayBuffer();
      const hash = await hashBuffer(buf);
      if (chkDedup.checked && existingHashes.has(hash)) {
        skipped++;
        continue;
      }
      existingHashes.add(hash);
      const url = URL.createObjectURL(file);
      const idx = findNextFreeSlot();
      state.slots[idx] = {
        id: state.nextId++,
        name: file.name,
        file,
        origUrl: url,
        previewUrl: url,
        hash,
        rotation: 0,
        crop: { x: 0, y: 0, w: 1, h: 1 },
        enhanced: false,
        bgColor: "original",
        bgTol: 38,
      };
      added++;
    }

    skippedDupesCount += skipped;
    renderPreview();
    Astro.showToast(
      skipped > 0
        ? `Added ${added} image(s) (${skipped} duplicate${skipped === 1 ? "" : "s"} skipped).`
        : `Added ${added} image(s).`
    );
  }

  function duplicateSlotItem(slotIdx, copies = 1) {
    const item = state.slots[slotIdx];
    if (!item) return;
    pushUndo();
    for (let c = 0; c < copies; c++) {
      const freeIdx = findNextFreeSlot(slotIdx + 1);
      state.slots[freeIdx] = cloneItem(item);
    }
    renderPreview();
    Astro.showToast(`Added ${copies} cop${copies === 1 ? "y" : "ies"} of ${item.name}!`);
  }

  function removeSlot(slotIdx) {
    pushUndo();
    state.slots[slotIdx] = null;
    // Trim trailing nulls
    while (state.slots.length > 0 && !state.slots[state.slots.length - 1]) {
      state.slots.pop();
    }
    renderPreview();
  }

  async function rotateSlot(slotIdx) {
    const item = state.slots[slotIdx];
    if (!item) return;
    pushUndo();
    item.rotation = (item.rotation + 90) % 360;
    item.crop = { x: 0, y: 0, w: 1, h: 1 };
    await refreshItemPreview(item);
    renderPreview();
  }

  async function toggleEnhanceSlot(slotIdx) {
    const item = state.slots[slotIdx];
    if (!item) return;
    pushUndo();
    item.enhanced = !item.enhanced;
    await refreshItemPreview(item);
    renderPreview();
  }

  async function autoCropAll() {
    const filled = state.slots.filter(Boolean);
    if (!filled.length) return;
    pushUndo();
    btnAutoCropAll.disabled = true;
    statusText.textContent = "Auto-cropping borders on all images...";
    let croppedCount = 0;
    for (const item of filled) {
      item.crop = { x: 0, y: 0, w: 1, h: 1 };
      const canvas = await renderItemToCanvas(item, 560);
      const res = Astro.detectAutoCropRect(canvas);
      if (res.changed) {
        item.crop = { x: res.x, y: res.y, w: res.w, h: res.h };
        await refreshItemPreview(item);
        croppedCount++;
      }
    }
    btnAutoCropAll.disabled = false;
    renderPreview();
    Astro.showToast(
      croppedCount > 0
        ? `Auto-cropped ${croppedCount} image(s)!`
        : "No outer borders detected — use ✂️ Crop to adjust manually."
    );
  }

  async function toggleEnhanceAll() {
    const filled = state.slots.filter(Boolean);
    if (!filled.length) return;
    const anyOff = filled.some((x) => !x.enhanced);
    pushUndo();
    btnEnhanceAll.disabled = true;
    for (const item of filled) {
      item.enhanced = anyOff;
      await refreshItemPreview(item);
    }
    btnEnhanceAll.disabled = false;
    renderPreview();
    Astro.showToast(anyOff ? "Scan Enhance ON for all images!" : "Scan Enhance turned OFF.");
  }

  // ==================== UNDO / REVERT ====================
  const undoStack = [];
  const UNDO_LIMIT = 40;

  function snapshotState() {
    return {
      slots: state.slots.slice(),
      extraPages: state.extraPages,
      pageOrients: { ...state.pageOrients },
      props: state.slots.filter(Boolean).map((it) => ({
        item: it,
        rotation: it.rotation,
        crop: { ...it.crop },
        enhanced: it.enhanced,
        bgColor: it.bgColor,
        bgTol: it.bgTol,
      })),
    };
  }

  function pushUndo() {
    undoStack.push(snapshotState());
    if (undoStack.length > UNDO_LIMIT) undoStack.shift();
    if (btnUndo) btnUndo.disabled = false;
  }

  async function undoLast() {
    const snap = undoStack.pop();
    if (!snap) return;
    state.slots = snap.slots.slice();
    state.extraPages = snap.extraPages;
    state.pageOrients = { ...snap.pageOrients };
    for (const p of snap.props) {
      const it = p.item;
      const changed =
        it.rotation !== p.rotation ||
        it.enhanced !== p.enhanced ||
        it.bgColor !== p.bgColor ||
        it.bgTol !== p.bgTol ||
        it.crop.x !== p.crop.x ||
        it.crop.y !== p.crop.y ||
        it.crop.w !== p.crop.w ||
        it.crop.h !== p.crop.h;
      it.rotation = p.rotation;
      it.crop = { ...p.crop };
      it.enhanced = p.enhanced;
      it.bgColor = p.bgColor;
      it.bgTol = p.bgTol;
      if (changed) await refreshItemPreview(it);
    }
    if (btnUndo) btnUndo.disabled = undoStack.length === 0;
    renderPreview();
    Astro.showToast("Undid last change.");
  }

  function resetItemEdits(item) {
    item.rotation = 0;
    item.crop = { x: 0, y: 0, w: 1, h: 1 };
    item.enhanced = false;
    item.bgColor = "original";
    item.bgTol = 38;
  }

  async function revertSlot(slotIdx) {
    const item = state.slots[slotIdx];
    if (!item || isUnmodified(item)) return;
    pushUndo();
    resetItemEdits(item);
    await refreshItemPreview(item);
    renderPreview();
    Astro.showToast(`Reverted ${item.name} to original.`);
  }

  // Revert EVERYTHING (crop, rotation, enhance, background) on every image back to the original
  async function revertAllEnhance() {
    const filled = state.slots.filter(Boolean);
    if (!filled.length) return;
    pushUndo();
    btnRevertEnhance.disabled = true;
    for (const item of filled) {
      if (!isUnmodified(item)) {
        resetItemEdits(item);
        await refreshItemPreview(item);
      }
    }
    renderPreview();
    Astro.showToast("Reverted all images back to their originals (crop, rotation, enhance & background)!");
  }

  function deletePage(pageIndex, perPage) {
    pushUndo();
    const neededPages = Math.max(1, Math.ceil(Math.max(1, state.slots.length) / perPage));
    if (pageIndex >= neededPages && state.extraPages > 0) {
      state.extraPages--;
    } else {
      const start = pageIndex * perPage;
      state.slots.splice(start, perPage);
      while (state.slots.length > 0 && !state.slots[state.slots.length - 1]) {
        state.slots.pop();
      }
    }
    renderPreview();
    Astro.showToast(`Removed Page ${pageIndex + 1}`);
  }

  function clearAll() {
    state.slots = [];
    state.pageOrients = {};
    state.extraPages = 0;
    skippedDupesCount = 0;
    fileInput.value = "";
    folderInput.value = "";
    hideDropMenu();
    renderPreview();
  }

  // ==================== DRAG COPY / MOVE POPOVER ====================
  function showDropMenu(clientX, clientY, fromIdx, toIdx) {
    pendingDrop = { fromIdx, toIdx };
    dropActionMenu.classList.remove("hidden");
    const mw = 210;
    const mh = 95;
    const left = Math.min(window.innerWidth - mw - 12, Math.max(12, clientX - mw / 2));
    const top = Math.min(window.innerHeight - mh - 12, Math.max(12, clientY - 10));
    dropActionMenu.style.left = `${left}px`;
    dropActionMenu.style.top = `${top}px`;
  }

  function hideDropMenu() {
    pendingDrop = null;
    dropActionMenu.classList.add("hidden");
  }

  btnDropCopy.addEventListener("click", () => {
    if (!pendingDrop) return;
    const src = state.slots[pendingDrop.fromIdx];
    if (src) {
      pushUndo();
      state.slots[pendingDrop.toIdx] = cloneItem(src);
      Astro.showToast(`Copied ${src.name} to slot #${pendingDrop.toIdx + 1}!`);
    }
    hideDropMenu();
    renderPreview();
  });

  btnDropMove.addEventListener("click", () => {
    if (!pendingDrop) return;
    const { fromIdx, toIdx } = pendingDrop;
    pushUndo();
    const src = state.slots[fromIdx];
    const dst = state.slots[toIdx] || null;
    state.slots[toIdx] = src;
    state.slots[fromIdx] = dst;
    hideDropMenu();
    renderPreview();
  });

  btnDropCancel.addEventListener("click", hideDropMenu);
  document.addEventListener("click", (e) => {
    if (!dropActionMenu.classList.contains("hidden") && !dropActionMenu.contains(e.target)) {
      hideDropMenu();
    }
  });

  // ==================== LIVE PREVIEW ====================
  function renderPreview() {
    const filledCount = countFilledSlots();
    const layout = getPageLayoutMm();
    const perPage = layout.cells.length;
    const neededPages = Math.max(1, Math.ceil(Math.max(1, state.slots.length) / perPage));
    const totalPages = filledCount === 0 && state.extraPages === 0 ? 0 : neededPages + state.extraPages;
    const fitMode = selFit.value;
    const objectFit = fitMode === "stretch" ? "fill" : fitMode;
    const cutLines = chkCutLines.checked;

    btnClear.disabled = totalPages === 0;
    btnExport.disabled = filledCount === 0;
    if (btnGridPrint) btnGridPrint.disabled = filledCount === 0;
    btnAutoCropAll.disabled = filledCount === 0;
    btnEnhanceAll.disabled = filledCount === 0;
    if (btnRevertEnhance) btnRevertEnhance.disabled = !state.slots.some((x) => x && !isUnmodified(x));
    if (btnUndo) btnUndo.disabled = undoStack.length === 0;
    btnAddPage.disabled = filledCount === 0;

    if (totalPages === 0) {
      statsBar.classList.add("hidden");
      previewTitle.textContent = "Live Page Preview";
      statusText.textContent = "Drag any photo onto any slot to Copy or Move · Click 🎨 to change Passport BG";
      previewList.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">🪐</div>
          <p>Ready for Cyber Print Jobs</p>
          <span>Upload photos or passports — drag to copy/move into any slot, change backgrounds (Blue/White/Green), or add extra pages.</span>
        </div>`;
      return;
    }

    statsBar.classList.remove("hidden");
    statUnique.textContent = `${filledCount} photo${filledCount === 1 ? "" : "s"}`;
    statPages.textContent = `${totalPages} page${totalPages === 1 ? "" : "s"}`;
    if (skippedDupesCount > 0) {
      statDupes.textContent = `${skippedDupesCount} duplicate${skippedDupesCount === 1 ? "" : "s"} skipped`;
      statDupes.classList.remove("hidden");
    } else {
      statDupes.classList.add("hidden");
    }

    const sizeLabel = selSizeMode.value.startsWith("grid")
      ? `${layout.cols}×${layout.rows} grid (${Math.round(layout.cellW)}×${Math.round(layout.cellH)} mm)`
      : `${layout.cellW.toFixed(1)}×${layout.cellH.toFixed(1)} mm (${perPage}/page)`;

    previewTitle.textContent = `Live Page Preview (${totalPages} page${totalPages === 1 ? "" : "s"})`;
    statusText.textContent = `${selPaper.value} ${selOrientation.value} · ${sizeLabel} · Drag any photo to another slot to Copy or Move`;

    previewList.innerHTML = "";
    const { pageMm, cells } = layout;

    for (let p = 0; p < totalPages; p++) {
      const pOrient = getPageOrient(p);
      const pLayout = getPageLayoutMm(pOrient);
      const pPageMm = pLayout.pageMm;
      const pCells = pLayout.cells;

      const wrapper = document.createElement("div");
      wrapper.className = "page-wrapper";

      const pageHead = document.createElement("div");
      pageHead.className = "page-head-row";

      const label = document.createElement("div");
      label.className = "page-label";
      label.textContent = `Page ${p + 1} of ${totalPages} (${pOrient})`;
      pageHead.appendChild(label);

      const pageControls = document.createElement("div");
      pageControls.style.display = "flex";
      pageControls.style.gap = "6px";

      const orientBtn = document.createElement("button");
      orientBtn.className = "page-orient-btn";
      orientBtn.title = "Switch orientation for THIS page only";
      orientBtn.textContent = pOrient === "landscape" ? "🔄 Portrait" : "🔄 Landscape";
      orientBtn.addEventListener("click", () => {
        state.pageOrients[p] = pOrient === "landscape" ? "portrait" : "landscape";
        renderPreview();
      });
      pageControls.appendChild(orientBtn);

      const closePageBtn = document.createElement("button");
      closePageBtn.className = "page-close-btn";
      closePageBtn.title = `Close / Delete Page ${p + 1}`;
      closePageBtn.textContent = "✕ Close Page";
      closePageBtn.addEventListener("click", () => deletePage(p, perPage));
      pageControls.appendChild(closePageBtn);

      pageHead.appendChild(pageControls);
      wrapper.appendChild(pageHead);

      const sheet = document.createElement("div");
      sheet.className = `page-sheet ${pOrient}`;
      sheet.style.aspectRatio = `${pPageMm.width} / ${pPageMm.height}`;

      for (let i = 0; i < perPage; i++) {
        const slotIdx = p * perPage + i;
        const item = state.slots[slotIdx] || null;
        const box = pCells[i] || cells[i];

        const cell = document.createElement("div");
        cell.className = `sheet-cell${cutLines && item ? " cut-lines" : ""}${!item ? " empty-slot" : ""}`;
        cell.style.left = `${(box.x / pPageMm.width) * 100}%`;
        cell.style.top = `${(box.y / pPageMm.height) * 100}%`;
        cell.style.width = `${(box.w / pPageMm.width) * 100}%`;
        cell.style.height = `${(box.h / pPageMm.height) * 100}%`;

        // Allow dropping onto ANY slot (empty or occupied!)
        cell.addEventListener("dragover", (e) => {
          e.preventDefault();
          cell.classList.add("slot-drop-hover");
        });
        cell.addEventListener("dragleave", () => cell.classList.remove("slot-drop-hover"));
        cell.addEventListener("drop", (e) => {
          e.preventDefault();
          cell.classList.remove("slot-drop-hover");
          if (state.dragFromSlot !== null && state.dragFromSlot !== slotIdx) {
            showDropMenu(e.clientX, e.clientY, state.dragFromSlot, slotIdx);
          }
          state.dragFromSlot = null;
        });

        if (item) {
          cell.draggable = true;
          cell.addEventListener("dragstart", (e) => {
            state.dragFromSlot = slotIdx;
            e.dataTransfer.effectAllowed = "copyMove";
            cell.classList.add("dragging-slot");
          });
          cell.addEventListener("dragend", () => {
            cell.classList.remove("dragging-slot");
          });

          const img = document.createElement("img");
          img.src = item.previewUrl;
          img.alt = item.name;
          img.style.objectFit = objectFit;
          img.draggable = false;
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

          toolbar.appendChild(makeBtn("+1", "Duplicate +1 copy", () => duplicateSlotItem(slotIdx, 1)));
          toolbar.appendChild(makeBtn("+4", "Duplicate +4 copies", () => duplicateSlotItem(slotIdx, 4)));
          toolbar.appendChild(makeBtn("🎨", "Crop & Passport Background", () => openCropModal(slotIdx)));
          toolbar.appendChild(makeBtn("↻", "Rotate 90°", () => rotateSlot(slotIdx)));
          toolbar.appendChild(makeBtn("✨", "Scan Enhance", () => toggleEnhanceSlot(slotIdx)));
          if (!isUnmodified(item)) {
            toolbar.appendChild(makeBtn("⟲", "Revert THIS image to original", () => revertSlot(slotIdx)));
          }
          toolbar.appendChild(makeBtn("×", "Remove", () => removeSlot(slotIdx), "del"));

          cell.appendChild(toolbar);
        } else {
          const hint = document.createElement("span");
          hint.className = "empty-slot-hint";
          hint.textContent = `+`;
          cell.appendChild(hint);
        }

        sheet.appendChild(cell);
      }

      wrapper.appendChild(sheet);
      previewList.appendChild(wrapper);
    }
  }

  // ==================== SMOOTH 60FPS CROP & PASSPORT BG MODAL ====================
  let cropState = {
    slotIdx: null,
    item: null,
    baseCanvas: null, // cached preview canvas (with rotation + BG preview, max 640px for 60fps!)
    rect: { x: 0, y: 0, w: 1, h: 1 },
    bgColor: "original",
    bgTol: 58,
    dragging: false,
    startX: 0,
    startY: 0,
    rafId: null,
  };

  function buildBgSwatches() {
    if (!bgSwatchesEl) return;
    bgSwatchesEl.innerHTML = "";
    BG_PRESETS.forEach((p) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `swatch-btn${cropState.bgColor === p.key ? " active" : ""}`;
      btn.innerHTML =
        p.key === "original"
          ? `<span>Original</span>`
          : `<span class="swatch-dot" style="background:${p.color}"></span><span>${p.label}</span>`;
      btn.addEventListener("click", async () => {
        cropState.bgColor = p.key;
        buildBgSwatches();
        await rebuildCropModalBase();
      });
      bgSwatchesEl.appendChild(btn);
    });
  }

  async function rebuildCropModalBase() {
    if (!cropState.item) return;
    // Render the rotated full image without BG first
    const temp = {
      ...cropState.item,
      crop: { x: 0, y: 0, w: 1, h: 1 },
      bgColor: "original",
      bgTol: cropState.bgTol,
    };
    const full = await renderItemToCanvas(temp, 640);

    // If a Passport BG color is chosen, apply it INSIDE the current crop rectangle
    // so you see the exact real result even before clicking Apply!
    if (cropState.bgColor && cropState.bgColor !== "original") {
      const rx = Math.round(cropState.rect.x * full.width);
      const ry = Math.round(cropState.rect.y * full.height);
      const rw = Math.max(4, Math.round(cropState.rect.w * full.width));
      const rh = Math.max(4, Math.round(cropState.rect.h * full.height));
      const sub = document.createElement("canvas");
      sub.width = rw;
      sub.height = rh;
      const sctx = sub.getContext("2d", { willReadFrequently: true });
      sctx.drawImage(full, rx, ry, rw, rh, 0, 0, rw, rh);
      Astro.replacePassportBackground(sctx, rw, rh, cropState.bgColor, cropState.bgTol);
      full.getContext("2d").drawImage(sub, rx, ry);
    }

    cropState.baseCanvas = full;
    cropCanvas.width = full.width;
    cropCanvas.height = full.height;
    scheduleCropDraw();
  }

  function scheduleCropDraw() {
    if (cropState.rafId) return;
    cropState.rafId = requestAnimationFrame(() => {
      cropState.rafId = null;
      drawCropOverlay();
    });
  }

  function drawCropOverlay() {
    if (!cropState.baseCanvas) return;
    const ctx = cropCanvas.getContext("2d");
    const w = cropCanvas.width;
    const h = cropCanvas.height;
    ctx.drawImage(cropState.baseCanvas, 0, 0);

    const rx = Math.round(cropState.rect.x * w);
    const ry = Math.round(cropState.rect.y * h);
    const rw = Math.round(cropState.rect.w * w);
    const rh = Math.round(cropState.rect.h * h);

    ctx.fillStyle = "rgba(5, 3, 15, 0.56)";
    ctx.fillRect(0, 0, w, ry);
    ctx.fillRect(0, ry + rh, w, h - (ry + rh));
    ctx.fillRect(0, ry, rx, rh);
    ctx.fillRect(rx + rw, ry, w - (rx + rw), rh);

    ctx.strokeStyle = "#2ee6ff";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(rx, ry, rw, rh);

    // Draw 4 bright corner handles
    const hs = 8;
    ctx.fillStyle = "#ff3d9a";
    for (const [cx, cy] of [
      [rx, ry],
      [rx + rw, ry],
      [rx, ry + rh],
      [rx + rw, ry + rh],
    ]) {
      ctx.fillRect(cx - hs / 2, cy - hs / 2, hs, hs);
    }
  }

  async function openCropModal(slotIdx) {
    const item = state.slots[slotIdx];
    if (!item) return;
    cropState.slotIdx = slotIdx;
    cropState.item = item;
    cropState.preSnap = snapshotState();
    cropState.origRotation = item.rotation;
    cropState.rect = { ...item.crop };
    cropState.bgColor = item.bgColor || "original";
    cropState.bgTol = item.bgTol || 38;
    if (rngBgTol) {
      rngBgTol.value = cropState.bgTol;
      lblBgTol.textContent = cropState.bgTol;
    }
    buildBgSwatches();
    cropModal.classList.remove("hidden");
    await rebuildCropModalBase();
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
    cropState.rect = { x: p.x, y: p.y, w: 0.02, h: 0.02 };
    scheduleCropDraw();
  });

  cropCanvas.addEventListener("pointermove", (e) => {
    if (!cropState.dragging) return;
    const p = canvasRelPos(e);
    const x = Math.min(cropState.startX, p.x);
    const y = Math.min(cropState.startY, p.y);
    const w = Math.max(0.05, Math.abs(p.x - cropState.startX));
    const h = Math.max(0.05, Math.abs(p.y - cropState.startY));
    cropState.rect = { x, y, w: Math.min(w, 1 - x), h: Math.min(h, 1 - y) };
    scheduleCropDraw();
  });

  cropCanvas.addEventListener("pointerup", () => {
    cropState.dragging = false;
  });

  if (rngBgTol) {
    let tolTimer = null;
    rngBgTol.addEventListener("input", () => {
      cropState.bgTol = parseInt(rngBgTol.value, 10) || 58;
      lblBgTol.textContent = cropState.bgTol;
      clearTimeout(tolTimer);
      tolTimer = setTimeout(() => {
        if (cropState.bgColor !== "original") rebuildCropModalBase();
      }, 90);
    });
  }

  btnCropAuto.addEventListener("click", async () => {
    if (!cropState.baseCanvas) return;
    const res = Astro.detectAutoCropRect(cropState.baseCanvas);
    cropState.rect = { x: res.x, y: res.y, w: res.w, h: res.h };
    if (cropState.bgColor !== "original") {
      await rebuildCropModalBase();
    } else {
      scheduleCropDraw();
    }
    Astro.showToast(
      res.changed ? "Auto-cropped cleanly!" : "No outer border found — drag a box on the image to crop manually."
    );
  });

  btnCropRotate.addEventListener("click", async () => {
    if (!cropState.item) return;
    cropState.item.rotation = (cropState.item.rotation + 90) % 360;
    cropState.rect = { x: 0, y: 0, w: 1, h: 1 };
    await rebuildCropModalBase();
  });

  btnCropReset.addEventListener("click", async () => {
    if (cropState.item) cropState.item.rotation = 0;
    cropState.rect = { x: 0, y: 0, w: 1, h: 1 };
    cropState.bgColor = "original";
    buildBgSwatches();
    await rebuildCropModalBase();
  });

  btnCropClose.addEventListener("click", () => {
    if (cropState.item && typeof cropState.origRotation === "number") {
      cropState.item.rotation = cropState.origRotation;
    }
    cropModal.classList.add("hidden");
  });

  if (btnCropFillA4) {
    btnCropFillA4.addEventListener("click", async () => {
      if (!cropState.item || !cropState.baseCanvas) return;
      if (cropState.preSnap) {
        undoStack.push(cropState.preSnap);
        cropState.preSnap = null;
        if (btnUndo) btnUndo.disabled = false;
      }
      cropState.item.crop = { ...cropState.rect };
      cropState.item.bgColor = cropState.bgColor;
      cropState.item.bgTol = cropState.bgTol;
      await refreshItemPreview(cropState.item);

      // Auto-orient THIS page to match the cropped document & stretch edge-to-edge on A4!
      const cw = cropState.rect.w * cropState.baseCanvas.width;
      const ch = cropState.rect.h * cropState.baseCanvas.height;
      const targetOrient = cw >= ch ? "landscape" : "portrait";
      selSizeMode.value = "grid_1";
      if (chkGridCustomSize) chkGridCustomSize.checked = false;
      syncGridSizeBox();
      selPerPage.value = "auto";
      rngScale.value = "100";
      lblScale.textContent = "100%";
      selPaper.value = "A4";
      const pageIdx = Math.floor((cropState.slotIdx || 0) / Math.max(1, getPageLayoutMm().cells.length));
      state.pageOrients[pageIdx] = targetOrient;
      if (countFilledSlots() <= 1) selOrientation.value = targetOrient;
      selFit.value = "stretch";
      inpMargin.value = "2";
      chkCutLines.checked = false;

      cropModal.classList.add("hidden");
      renderPreview();
      Astro.showToast(`Stretched cropped image to fill full A4 ${targetOrient}!`);
    });
  }

  btnCropApply.addEventListener("click", async () => {
    if (!cropState.item) return;
    if (cropState.preSnap) {
      undoStack.push(cropState.preSnap);
      cropState.preSnap = null;
      if (btnUndo) btnUndo.disabled = false;
    }
    cropState.item.crop = { ...cropState.rect };
    cropState.item.bgColor = cropState.bgColor;
    cropState.item.bgTol = cropState.bgTol;
    await refreshItemPreview(cropState.item);
    cropModal.classList.add("hidden");
    renderPreview();
    Astro.showToast("Saved crop & background!");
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
    const canvas = await renderItemToCanvas(item, 2200);
    const blob = await new Promise((res) => canvas.toBlob(res, "image/jpeg", 0.92));
    return pdfDoc.embedJpg(new Uint8Array(await blob.arrayBuffer()));
  }

  async function exportPdf() {
    if (countFilledSlots() === 0) return;
    if (typeof PDFLib === "undefined") {
      Astro.showToast("PDF library not loaded yet.");
      return;
    }

    btnExport.disabled = true;
    btnExport.textContent = "Building PDF...";
    Astro.showLoading("Building print-ready PDF…");

    try {
      const { PDFDocument, rgb, pushGraphicsState, popGraphicsState, moveTo, lineTo, closePath, clip, endPath } = PDFLib;
      const pdfDoc = await PDFDocument.create();
      const layout = getPageLayoutMm();
      const { pageMm, cells } = layout;
      const pageW = pageMm.width * MM_TO_PT;
      const pageH = pageMm.height * MM_TO_PT;
      const perPage = cells.length;
      const totalPages = Math.max(1, Math.ceil(state.slots.length / perPage)) + state.extraPages;
      const fitMode = selFit.value;
      const cutLines = chkCutLines.checked;

      // Cache embedded images by item id so 4 or 8 copies of the same passport photo embed ONCE!
      const embedCache = new Map();

      for (let p = 0; p < totalPages; p++) {
        // Check if page has at least 1 photo
        let pageHasPhoto = false;
        for (let i = 0; i < perPage; i++) {
          if (state.slots[p * perPage + i]) {
            pageHasPhoto = true;
            break;
          }
        }
        if (!pageHasPhoto) continue;

        statusText.textContent = `Building PDF: page ${p + 1}...`;
        const pLayout = getPageLayoutMm(getPageOrient(p));
        const pW = pLayout.pageMm.width * MM_TO_PT;
        const pH = pLayout.pageMm.height * MM_TO_PT;
        const page = pdfDoc.addPage([pW, pH]);

        for (let idx = 0; idx < perPage; idx++) {
          const item = state.slots[p * perPage + idx];
          if (!item) continue;
          const box = pLayout.cells[idx] || cells[idx];

          const cellX = box.x * MM_TO_PT;
          const cellW = box.w * MM_TO_PT;
          const cellH = box.h * MM_TO_PT;
          const cellY = pH - (box.y + box.h) * MM_TO_PT;

          const cacheKey = `${item.hash}|${item.rotation}|${item.enhanced}|${item.bgColor}|${item.bgTol}|${item.crop.x.toFixed(3)},${item.crop.y.toFixed(3)},${item.crop.w.toFixed(3)},${item.crop.h.toFixed(3)}`;
          let img = embedCache.get(cacheKey);
          if (!img) {
            img = await itemToEmbeddableImage(pdfDoc, item);
            embedCache.set(cacheKey, img);
          }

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
      Astro.showToast(`Downloaded ${fname}!`);
    } catch (err) {
      console.error(err);
      Astro.showToast(`PDF error: ${err.message}`);
    } finally {
      Astro.hideLoading();
      btnExport.disabled = false;
      btnExport.textContent = "📄 Download PDF";
      renderPreview();
    }
  }

  async function printGridPages() {
    if (countFilledSlots() === 0) return;
    const layout = getPageLayoutMm();
    const perPage = layout.cells.length;
    const totalPages = Math.max(1, Math.ceil(state.slots.length / perPage)) + state.extraPages;
    const fitMode = selFit.value;
    const cutLines = chkCutLines.checked;

    Astro.showLoading("Preparing pages to print…");
    try {
      const pxPerMm = 5;
      const renderedPages = [];
      const canvasCache = new Map();

      for (let p = 0; p < totalPages; p++) {
        let hasAny = false;
        for (let i = 0; i < perPage; i++) {
          if (state.slots[p * perPage + i]) {
            hasAny = true;
            break;
          }
        }
        if (!hasAny) continue;

        const pLayout = getPageLayoutMm(getPageOrient(p));
        const { pageMm, cells } = pLayout;
        const c = document.createElement("canvas");
        c.width = Math.round(pageMm.width * pxPerMm);
        c.height = Math.round(pageMm.height * pxPerMm);
        const ctx = c.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, c.width, c.height);

        for (let idx = 0; idx < perPage; idx++) {
          const item = state.slots[p * perPage + idx];
          if (!item) continue;
          const box = cells[idx] || layout.cells[idx];
          const x = box.x * pxPerMm;
          const y = box.y * pxPerMm;
          const w = box.w * pxPerMm;
          const h = box.h * pxPerMm;

          const key = `${item.hash}|${item.rotation}|${item.enhanced}|${item.bgColor}|${item.bgTol}|${item.crop.x.toFixed(3)},${item.crop.y.toFixed(3)},${item.crop.w.toFixed(3)},${item.crop.h.toFixed(3)}`;
          let srcCanvas = canvasCache.get(key);
          if (!srcCanvas) {
            srcCanvas = await renderItemToCanvas(item, 1800);
            canvasCache.set(key, srcCanvas);
          }

          const imgRatio = srcCanvas.width / srcCanvas.height;
          const cellRatio = w / h;

          ctx.save();
          ctx.beginPath();
          ctx.rect(x, y, w, h);
          ctx.clip();

          if (fitMode === "stretch") {
            ctx.drawImage(srcCanvas, x, y, w, h);
          } else if (fitMode === "contain") {
            const dw = imgRatio > cellRatio ? w : h * imgRatio;
            const dh = imgRatio > cellRatio ? w / imgRatio : h;
            ctx.drawImage(srcCanvas, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
          } else {
            const dh = imgRatio > cellRatio ? h : w / imgRatio;
            const dw = imgRatio > cellRatio ? h * imgRatio : w;
            ctx.drawImage(srcCanvas, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
          }
          ctx.restore();

          if (cutLines) {
            ctx.save();
            ctx.setLineDash([6, 4]);
            ctx.strokeStyle = "#64748b";
            ctx.lineWidth = 1.3;
            ctx.strokeRect(x, y, w, h);
            ctx.restore();
          }
        }

        renderedPages.push({
          orient: pLayout.orient,
          wMm: pageMm.width,
          hMm: pageMm.height,
          url: c.toDataURL("image/png"),
        });
      }

      const win = window.open("", "_blank");
      if (!win) {
        Astro.showToast("Please allow pop-ups to print directly, or use Download PDF.");
        return;
      }

      const pageRules = renderedPages
        .map((pg, i) => `@page p${i} { size: ${pg.wMm}mm ${pg.hMm}mm; margin: 0; } .pg${i} { page: p${i}; width: ${pg.wMm}mm; height: ${pg.hMm}mm; }`)
        .join("\n");
      const imgsHtml = renderedPages
        .map((pg, i) => `<div class="pg pg${i}"><img src="${pg.url}" /></div>`)
        .join("");

      win.document.write(`<!DOCTYPE html><html><head><title>Print Photos</title>
        <style>
          html, body { margin: 0; padding: 0; }
          ${pageRules}
          .pg { page-break-after: always; overflow: hidden; }
          .pg:last-child { page-break-after: auto; }
          img { width: 100%; height: 100%; display: block; }
        </style></head><body>${imgsHtml}
        <script>window.onload=()=>{window.print();}<\/script></body></html>`);
      win.document.close();
    } finally {
      Astro.hideLoading();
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

  // Collapsible Size/Row-Col & Position tick-boxes (clean & neat when unticked!)
  function syncGridSizeBox() {
    const on = !!(chkGridCustomSize && chkGridCustomSize.checked);
    if (gridCustomSizeBox) gridCustomSizeBox.classList.toggle("hidden", !on);
    if (!on) {
      selPerPage.value = "auto";
      rngScale.value = "100";
      lblScale.textContent = "100%";
    }
  }

  function syncGridPosState() {
    const on = !!(chkGridCustomPos && chkGridCustomPos.checked);
    if (gridPosBox) gridPosBox.classList.toggle("hidden", !on);
    if (!on && selGridAlign) selGridAlign.value = "center_center";
  }

  function resetLayoutDefaults() {
    selSizeMode.value = "grid_4";
    if (chkGridCustomSize) chkGridCustomSize.checked = false;
    if (chkGridCustomPos) chkGridCustomPos.checked = false;
    inpExactW.value = "85.6";
    inpExactH.value = "54";
    selPerPage.value = "auto";
    inpCols.value = "2";
    inpRows.value = "2";
    rngScale.value = "100";
    lblScale.textContent = "100%";
    if (selGridAlign) selGridAlign.value = "center_center";
    selPaper.value = "A4";
    selOrientation.value = "landscape";
    selFit.value = "cover";
    inpMargin.value = "8";
    inpGap.value = "4";
    chkCutLines.checked = false;
    state.pageOrients = {};
    syncGridSizeBox();
    syncGridPosState();
    renderPreview();
    Astro.showToast("Returned Size & Layout to defaults!");
  }

  selSizeMode.addEventListener("change", () => {
    const m = selSizeMode.value;
    if (m === "custom_mm") {
      if (chkGridCustomSize) chkGridCustomSize.checked = true;
      syncGridSizeBox();
    } else if (EXACT_PRESETS_MM[m]) {
      inpExactW.value = EXACT_PRESETS_MM[m].w;
      inpExactH.value = EXACT_PRESETS_MM[m].h;
      chkCutLines.checked = true;
      selOrientation.value = "portrait";
      // Keep Passport / ID in their clean default size unless user explicitly ticked custom
      if (chkGridCustomSize && !chkGridCustomSize.checked) {
        syncGridSizeBox();
      }
    } else {
      chkCutLines.checked = false;
      selOrientation.value = m === "grid_1" ? "portrait" : "landscape";
    }
    renderPreview();
  });

  [inpExactW, inpExactH].forEach((el) =>
    el.addEventListener("input", () => {
      selSizeMode.value = "custom_mm";
    })
  );

  [inpCols, inpRows].forEach((el) =>
    el.addEventListener("input", () => {
      selPerPage.value = "custom";
    })
  );

  selPerPage.addEventListener("change", renderPreview);

  if (chkGridCustomSize) {
    chkGridCustomSize.addEventListener("change", () => {
      syncGridSizeBox();
      renderPreview();
    });
  }

  if (chkGridCustomPos) {
    chkGridCustomPos.addEventListener("change", () => {
      syncGridPosState();
      renderPreview();
    });
  }

  if (btnGridResetDefaults) btnGridResetDefaults.addEventListener("click", resetLayoutDefaults);
  if (btnGridPrint) btnGridPrint.addEventListener("click", printGridPages);

  syncGridSizeBox();
  syncGridPosState();

  rngScale.addEventListener("input", () => {
    lblScale.textContent = `${rngScale.value}%`;
    renderPreview();
  });

  btnAddPage.addEventListener("click", () => {
    pushUndo();
    state.extraPages++;
    renderPreview();
    Astro.showToast("Added a new blank page! Drag photos onto it to copy or move.");
  });

  [selGridAlign, inpCols, inpRows, inpExactW, inpExactH, selPaper, selOrientation, selFit, inpMargin, inpGap, chkCutLines].forEach(
    (el) => {
      if (!el) return;
      el.addEventListener("input", renderPreview);
      el.addEventListener("change", renderPreview);
    }
  );

  btnAutoCropAll.addEventListener("click", autoCropAll);
  btnEnhanceAll.addEventListener("click", toggleEnhanceAll);
  if (btnRevertEnhance) btnRevertEnhance.addEventListener("click", revertAllEnhance);
  if (btnUndo) btnUndo.addEventListener("click", undoLast);
  btnClear.addEventListener("click", clearAll);
  btnExport.addEventListener("click", exportPdf);
})();
