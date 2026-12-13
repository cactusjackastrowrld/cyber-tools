(() => {
  const MM_TO_PT = 72 / 25.4;

  const PRESETS = {
    biz_10: { label: "Business Card (90×50 mm · A4 Portrait)", cols: 2, rows: 5, w: 90, h: 50, orient: "portrait" },
    biz_9: { label: "Business Card (90×50 mm · A4 Landscape)", cols: 3, rows: 3, w: 90, h: 50, orient: "landscape" },
    id_10: { label: "ID / DL Card (85.6×54 mm · A4 Portrait)", cols: 2, rows: 5, w: 85.6, h: 54, orient: "portrait" },
    id_8: { label: "ID / DL Card (85.6×54 mm · A4 Portrait)", cols: 2, rows: 4, w: 85.6, h: 54, orient: "portrait" },
  };

  const frontBox = document.getElementById("cardFrontBox");
  const backBox = document.getElementById("cardBackBox");
  const frontHint = document.getElementById("cardFrontHint");
  const backHint = document.getElementById("cardBackHint");
  const frontInput = document.getElementById("cardFrontInput");
  const backInput = document.getElementById("cardBackInput");
  const btnFrontCrop = document.getElementById("btnCardFrontCrop");
  const btnFrontRot = document.getElementById("btnCardFrontRot");
  const btnFrontClear = document.getElementById("btnCardFrontClear");
  const btnBackCrop = document.getElementById("btnCardBackCrop");
  const btnBackRot = document.getElementById("btnCardBackRot");
  const btnBackClear = document.getElementById("btnCardBackClear");
  const frontThumb = document.getElementById("cardFrontThumb");
  const backThumb = document.getElementById("cardBackThumb");

  const btnCardResetDefaults = document.getElementById("btnCardResetDefaults");
  const selPreset = document.getElementById("cardPreset");
  const selDuplexMode = document.getElementById("cardDuplexMode");
  const selCount = document.getElementById("cardCount");
  const chkCustomPos = document.getElementById("chkCardCustomPos");
  const cardPosControls = document.getElementById("cardPosControls");
  const selAlign = document.getElementById("cardAlign");
  const inpGap = document.getElementById("cardGap");
  const inpPosX = document.getElementById("cardPosX");
  const inpPosY = document.getElementById("cardPosY");
  const lblPosX = document.getElementById("lblCardPosX");
  const lblPosY = document.getElementById("lblCardPosY");
  const chkCropMarks = document.getElementById("cardCropMarks");
  const chkCutLines = document.getElementById("cardCutLines");
  const chkMirrorBack = document.getElementById("cardMirrorBack");
  const inpShiftX = document.getElementById("cardShiftX");
  const inpShiftY = document.getElementById("cardShiftY");
  const btnExportPdf = document.getElementById("btnCardPdf");
  const btnPrint = document.getElementById("btnCardPrint");
  const frontCanvas = document.getElementById("cardFrontPreview");
  const backCanvas = document.getElementById("cardBackPreview");
  const backPageWrap = backCanvas ? backCanvas.closest(".duplex-page") : null;
  const frontPageLabel = frontCanvas ? frontCanvas.closest(".duplex-page").querySelector(".page-label") : null;
  const cardStatus = document.getElementById("cardStatus");

  const sides = { front: null, back: null };
  const cancelledSlots = new Set();
  let lastFrontRects = [];

  function isFoldMode() {
    return selDuplexMode && selDuplexMode.value === "fold_1pg";
  }

  function loadImg(url) {
    return new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = rej;
      im.src = url;
    });
  }

  async function buildSideCanvas(sideObj, maxDim = 1800) {
    if (!sideObj) return null;
    const img = await loadImg(sideObj.url);
    const rot = ((sideObj.rot % 360) + 360) % 360;
    const swap = rot === 90 || rot === 270;
    const rw0 = swap ? img.naturalHeight : img.naturalWidth;
    const rh0 = swap ? img.naturalWidth : img.naturalHeight;
    const sc = Math.min(1, maxDim / Math.max(rw0, rh0));
    const rw = Math.max(1, Math.round(rw0 * sc));
    const rh = Math.max(1, Math.round(rh0 * sc));

    const rotC = document.createElement("canvas");
    rotC.width = rw;
    rotC.height = rh;
    const rctx = rotC.getContext("2d", { willReadFrequently: true });
    rctx.fillStyle = "#ffffff";
    rctx.fillRect(0, 0, rw, rh);
    rctx.translate(rw / 2, rh / 2);
    rctx.rotate((rot * Math.PI) / 180);
    if (swap) rctx.drawImage(img, -rh / 2, -rw / 2, rh, rw);
    else rctx.drawImage(img, -rw / 2, -rh / 2, rw, rh);

    const sx = Math.round(sideObj.crop.x * rw);
    const sy = Math.round(sideObj.crop.y * rh);
    const sw = Math.max(1, Math.round(sideObj.crop.w * rw));
    const sh = Math.max(1, Math.round(sideObj.crop.h * rh));

    const out = document.createElement("canvas");
    out.width = sw;
    out.height = sh;
    out.getContext("2d").drawImage(rotC, sx, sy, sw, sh, 0, 0, sw, sh);
    sideObj.processedCanvas = out;
    return out;
  }

  function populateCountOptions() {
    const preset = PRESETS[selPreset.value] || PRESETS.biz_10;
    const fold = isFoldMode();
    const maxCards = fold ? Math.min(5, preset.rows) : preset.cols * preset.rows;
    const prev = parseInt(selCount.value, 10) || (fold ? 1 : maxCards);
    selCount.innerHTML = "";
    for (let n = 1; n <= maxCards; n++) {
      const opt = document.createElement("option");
      opt.value = String(n);
      opt.textContent =
        n === 1
          ? fold
            ? "1 card pair (Front | Back)"
            : "1 card (single)"
          : n === maxCards
          ? `${n} ${fold ? "pairs" : "cards"} (max)`
          : `${n} ${fold ? "pairs" : "cards"}`;
      selCount.appendChild(opt);
    }
    selCount.value = String(Math.min(prev, maxCards));
  }

  async function loadSideFile(which, file) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    sides[which] = { url, rot: 0, crop: { x: 0, y: 0, w: 1, h: 1 }, processedCanvas: null };
    await buildSideCanvas(sides[which], 1400);
    updateThumbs();
    drawPreviews();
    Astro.showToast(`Loaded ${which} side!`);
  }

  function updateThumbs() {
    if (sides.front && sides.front.processedCanvas) {
      frontThumb.src = sides.front.processedCanvas.toDataURL("image/jpeg", 0.8);
      frontThumb.classList.remove("hidden");
      if (frontHint) frontHint.classList.add("hidden");
      btnFrontCrop.disabled = false;
      btnFrontRot.disabled = false;
      if (btnFrontClear) btnFrontClear.disabled = false;
    } else {
      frontThumb.src = "";
      frontThumb.classList.add("hidden");
      if (frontHint) frontHint.classList.remove("hidden");
      btnFrontCrop.disabled = true;
      btnFrontRot.disabled = true;
      if (btnFrontClear) btnFrontClear.disabled = true;
    }
    if (sides.back && sides.back.processedCanvas) {
      backThumb.src = sides.back.processedCanvas.toDataURL("image/jpeg", 0.8);
      backThumb.classList.remove("hidden");
      if (backHint) backHint.classList.add("hidden");
      btnBackCrop.disabled = false;
      btnBackRot.disabled = false;
      if (btnBackClear) btnBackClear.disabled = false;
    } else {
      backThumb.src = "";
      backThumb.classList.add("hidden");
      if (backHint) backHint.classList.remove("hidden");
      btnBackCrop.disabled = true;
      btnBackRot.disabled = true;
      if (btnBackClear) btnBackClear.disabled = true;
    }
    const ready = Boolean(sides.front || sides.back);
    btnExportPdf.disabled = !ready;
    btnPrint.disabled = !ready;
    btnExportPdf.textContent = isFoldMode() ? "📄 Download 1-Page PDF" : "📄 Download 2-Page PDF";
  }

  function clearSide(which) {
    if (sides[which] && sides[which].url) URL.revokeObjectURL(sides[which].url);
    sides[which] = null;
    if (which === "front") frontInput.value = "";
    else backInput.value = "";
    updateThumbs();
    drawPreviews();
    Astro.showToast(`Removed ${which} side image.`);
  }

  function wireSideDropZone(boxEl, which) {
    if (!boxEl) return;
    boxEl.addEventListener("dragover", (e) => {
      e.preventDefault();
      boxEl.classList.add("dragover");
    });
    boxEl.addEventListener("dragleave", () => boxEl.classList.remove("dragover"));
    boxEl.addEventListener("drop", (e) => {
      e.preventDefault();
      boxEl.classList.remove("dragover");
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file && (file.type.startsWith("image/") || /\.(jpe?g|png|webp|bmp)$/i.test(file.name))) {
        loadSideFile(which, file);
      }
    });
  }

  function getCardPositionsMm() {
    const preset = PRESETS[selPreset.value] || PRESETS.biz_10;
    const fold = isFoldMode();
    const orient = fold ? "portrait" : preset.orient;
    const pageW = orient === "landscape" ? 297 : 210;
    const pageH = orient === "landscape" ? 210 : 297;
    const gap = Math.max(0, parseFloat(inpGap.value) || 0);
    const maxCount = fold ? Math.min(5, preset.rows) : preset.cols * preset.rows;
    const count = Math.max(1, Math.min(maxCount, parseInt(selCount.value, 10) || 1));

    const customOn = chkCustomPos && chkCustomPos.checked;
    const align = customOn ? selAlign.value : "center_center";
    const posX = customOn ? parseFloat(inpPosX.value) || 0 : 0;
    const posY = customOn ? parseFloat(inpPosY.value) || 0 : 0;
    const backShiftX = customOn ? parseFloat(inpShiftX.value) || 0 : 0;
    const backShiftY = customOn ? parseFloat(inpShiftY.value) || 0 : 0;
    const mirror = chkMirrorBack.checked;

    const safeMargin = 12;
    const items = [];

    if (fold) {
      // 1-Page Fold & Laminate: each row has Front (left) touching Back (right) with center fold line!
      const pairW = preset.w * 2;
      const blockH = count * preset.h + (count - 1) * gap;
      let baseX = (pageW - pairW) / 2;
      let baseY = (pageH - blockH) / 2;
      if (align === "top_center") baseY = safeMargin;
      else if (align === "bottom_center") baseY = pageH - safeMargin - blockH;
      else if (align === "top_left") {
        baseX = safeMargin;
        baseY = safeMargin;
      }

      for (let i = 0; i < count; i++) {
        const fx = baseX + posX;
        const fy = baseY + i * (preset.h + gap) + posY;
        items.push({
          idx: i,
          cancelled: cancelledSlots.has(i),
          fx,
          fy,
          bx: fx + preset.w, // right next to Front!
          by: fy,
          w: preset.w,
          h: preset.h,
        });
      }
      return { preset, orient, fold: true, pageW, pageH, items };
    }

    // 2-Page Back-to-Back Duplex Mode
    const usedCols = count === 1 ? 1 : Math.min(preset.cols, count);
    const usedRows = Math.ceil(count / usedCols);
    const blockW = usedCols * preset.w + (usedCols - 1) * gap;
    const blockH = usedRows * preset.h + (usedRows - 1) * gap;

    let baseX = (pageW - blockW) / 2;
    let baseY = (pageH - blockH) / 2;
    if (align === "top_center") baseY = safeMargin;
    else if (align === "bottom_center") baseY = pageH - safeMargin - blockH;
    else if (align === "top_left") {
      baseX = safeMargin;
      baseY = safeMargin;
    }

    for (let i = 0; i < count; i++) {
      const r = Math.floor(i / usedCols);
      const c = i % usedCols;
      const fx = baseX + c * (preset.w + gap) + posX;
      const fy = baseY + r * (preset.h + gap) + posY;
      const bx = (mirror ? pageW - fx - preset.w : fx) + backShiftX;
      const by = fy + backShiftY;

      items.push({
        idx: i,
        cancelled: cancelledSlots.has(i),
        fx,
        fy,
        bx,
        by,
        w: preset.w,
        h: preset.h,
      });
    }

    return { preset, orient, fold: false, pageW, pageH, items };
  }

  function drawCornerMarks(ctx, x, y, w, h, markLen, markOff) {
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x - markOff - markLen, y); ctx.lineTo(x - markOff, y);
    ctx.moveTo(x, y - markOff - markLen); ctx.lineTo(x, y - markOff);
    ctx.moveTo(x + w + markOff, y); ctx.lineTo(x + w + markOff + markLen, y);
    ctx.moveTo(x + w, y - markOff - markLen); ctx.lineTo(x + w, y - markOff);
    ctx.moveTo(x - markOff - markLen, y + h); ctx.lineTo(x - markOff, y + h);
    ctx.moveTo(x, y + h + markOff); ctx.lineTo(x, y + h + markOff + markLen);
    ctx.moveTo(x + w + markOff, y + h); ctx.lineTo(x + w + markOff + markLen, y + h);
    ctx.moveTo(x + w, y + h + markOff); ctx.lineTo(x + w, y + h + markOff + markLen);
    ctx.stroke();
  }

  function drawSheetCanvas(canvas, frontImgCanvas, backImgCanvas, isBack, forPrint = false) {
    const { fold, pageW, pageH, items } = getCardPositionsMm();
    const pxPerMm = forPrint ? 6 : 3.2;
    canvas.width = Math.round(pageW * pxPerMm);
    canvas.height = Math.round(pageH * pxPerMm);
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const showMarks = chkCropMarks.checked;
    const showCutLines = chkCutLines.checked;
    const markLen = 4 * pxPerMm;
    const markOff = 1.5 * pxPerMm;

    if (!isBack && !forPrint) lastFrontRects = [];

    for (const it of items) {
      if (fold) {
        const x = it.fx * pxPerMm;
        const y = it.fy * pxPerMm;
        const w = it.w * pxPerMm;
        const h = it.h * pxPerMm;
        const pairW = w * 2;

        if (!forPrint) lastFrontRects.push({ idx: it.idx, x, y, w: pairW, h });

        if (it.cancelled) {
          if (forPrint) continue;
          ctx.save();
          ctx.setLineDash([6, 4]);
          ctx.strokeStyle = "rgba(255, 77, 109, 0.55)";
          ctx.strokeRect(x, y, pairW, h);
          ctx.fillStyle = "rgba(255, 77, 109, 0.08)";
          ctx.fillRect(x, y, pairW, h);
          ctx.fillStyle = "#e11d48";
          ctx.font = "700 14px Outfit, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("✕ Cancelled (Click to restore)", x + pairW / 2, y + h / 2);
          ctx.restore();
          continue;
        }

        // Draw Front (left) & Back (right)
        if (frontImgCanvas) ctx.drawImage(frontImgCanvas, x, y, w, h);
        else {
          ctx.fillStyle = "#f1f5f9";
          ctx.fillRect(x, y, w, h);
        }
        if (backImgCanvas) ctx.drawImage(backImgCanvas, x + w, y, w, h);
        else {
          ctx.fillStyle = "#e2e8f0";
          ctx.fillRect(x + w, y, w, h);
        }

        // Center dashed FOLD line between Front & Back
        ctx.save();
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = "#64748b";
        ctx.lineWidth = forPrint ? 1.4 : 1;
        ctx.beginPath();
        ctx.moveTo(x + w, y);
        ctx.lineTo(x + w, y + h);
        ctx.stroke();
        ctx.restore();

        if (showCutLines) {
          ctx.save();
          ctx.setLineDash([6, 4]);
          ctx.strokeStyle = "#334155";
          ctx.lineWidth = forPrint ? 1.6 : 1.1;
          ctx.strokeRect(x, y, pairW, h);
          ctx.restore();
        }
        if (showMarks) drawCornerMarks(ctx, x, y, pairW, h, markLen, markOff);

        // Preview-only × badge (NEVER drawn when forPrint === true!)
        if (!forPrint) {
          const bx = x + pairW - 22;
          const by = y + 4;
          ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
          ctx.fillRect(bx, by, 18, 18);
          ctx.fillStyle = "#ffffff";
          ctx.font = "700 13px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("×", bx + 9, by + 9);
        }
        continue;
      }

      // 2-Page Duplex Mode
      const sideCanvas = isBack ? backImgCanvas : frontImgCanvas;
      const x = (isBack ? it.bx : it.fx) * pxPerMm;
      const y = (isBack ? it.by : it.fy) * pxPerMm;
      const w = it.w * pxPerMm;
      const h = it.h * pxPerMm;

      if (!isBack && !forPrint) lastFrontRects.push({ idx: it.idx, x, y, w, h });

      if (it.cancelled) {
        if (forPrint) continue;
        ctx.save();
        ctx.setLineDash([6, 4]);
        ctx.strokeStyle = "rgba(255, 77, 109, 0.55)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, y, w, h);
        ctx.fillStyle = "rgba(255, 77, 109, 0.08)";
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = "#e11d48";
        ctx.font = "700 14px Outfit, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(isBack ? "✕ Cancelled (Synced)" : "✕ Cancelled (Click to restore)", x + w / 2, y + h / 2);
        ctx.restore();
        continue;
      }

      if (sideCanvas) {
        ctx.drawImage(sideCanvas, x, y, w, h);
      } else {
        ctx.fillStyle = "#f1f5f9";
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = "#cbd5e1";
        ctx.strokeRect(x, y, w, h);
      }

      // Preview-only × badge (NEVER drawn when forPrint === true!)
      if (!isBack && !forPrint) {
        const bx = x + w - 22;
        const by = y + 4;
        ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
        ctx.fillRect(bx, by, 18, 18);
        ctx.fillStyle = "#ffffff";
        ctx.font = "700 13px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("×", bx + 9, by + 9);
      }

      if (showCutLines) {
        ctx.save();
        ctx.setLineDash([6, 4]);
        ctx.strokeStyle = "#475569";
        ctx.lineWidth = forPrint ? 1.6 : 1.2;
        ctx.strokeRect(x, y, w, h);
        ctx.restore();
      }
      if (showMarks) drawCornerMarks(ctx, x, y, w, h, markLen, markOff);
    }
  }

  function drawPreviews() {
    const { preset, orient, fold, items } = getCardPositionsMm();
    const activeCount = items.filter((x) => !x.cancelled).length;
    const fCan = sides.front ? sides.front.processedCanvas : null;
    const bCan = sides.back ? sides.back.processedCanvas : null;

    if (backPageWrap) backPageWrap.classList.toggle("hidden", fold);
    if (frontPageLabel) {
      frontPageLabel.textContent = fold
        ? "1-Page Fold & Laminate (Cut Outer Box → Fold Center Line)"
        : "Page 1 — Fronts";
    }

    drawSheetCanvas(frontCanvas, fCan, bCan, false, false);
    if (!fold) drawSheetCanvas(backCanvas, fCan, bCan, true, false);

    cardStatus.textContent = fold
      ? `${activeCount} Front|Back pair(s) on 1 A4 sheet (${preset.w}×${preset.h} mm) · Zero flip alignment errors!`
      : `${activeCount} active card(s) (${preset.w}×${preset.h} mm · A4 ${orient}) · Click any card on Page 1 to cancel/restore`;
  }

  frontCanvas.style.cursor = "pointer";
  frontCanvas.addEventListener("click", (e) => {
    const rect = frontCanvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * frontCanvas.width;
    const cy = ((e.clientY - rect.top) / rect.height) * frontCanvas.height;
    for (const r of lastFrontRects) {
      if (cx >= r.x && cx <= r.x + r.w && cy >= r.y && cy <= r.y + r.h) {
        if (cancelledSlots.has(r.idx)) cancelledSlots.delete(r.idx);
        else cancelledSlots.add(r.idx);
        drawPreviews();
        return;
      }
    }
  });

  async function autoCropSide(which) {
    const s = sides[which];
    if (!s) return;
    s.crop = { x: 0, y: 0, w: 1, h: 1 };
    const full = await buildSideCanvas(s, 700);
    const res = Astro.detectAutoCropRect(full);
    if (res.changed) {
      s.crop = { x: res.x, y: res.y, w: res.w, h: res.h };
      await buildSideCanvas(s, 1400);
      updateThumbs();
      drawPreviews();
      Astro.showToast(`Auto-cropped ${which} side edges!`);
    } else {
      Astro.showToast(`No outer border found on ${which} side.`);
    }
  }

  async function rotateSide(which) {
    const s = sides[which];
    if (!s) return;
    s.rot = (s.rot + 90) % 360;
    s.crop = { x: 0, y: 0, w: 1, h: 1 };
    await buildSideCanvas(s, 1400);
    updateThumbs();
    drawPreviews();
  }

  async function exportCardsPdf() {
    if (!sides.front && !sides.back) return;
    if (typeof PDFLib === "undefined") {
      Astro.showToast("PDF library not loaded yet.");
      return;
    }

    btnExportPdf.disabled = true;
    btnExportPdf.textContent = "Building PDF...";
    Astro.showLoading("Building cards PDF…");

    try {
      const { PDFDocument, rgb } = PDFLib;
      const pdfDoc = await PDFDocument.create();
      const { fold, pageW, pageH, items } = getCardPositionsMm();
      const activeItems = items.filter((x) => !x.cancelled);
      const pwPt = pageW * MM_TO_PT;
      const phPt = pageH * MM_TO_PT;
      const showMarks = chkCropMarks.checked;
      const showCutLines = chkCutLines.checked;
      const markLen = 4 * MM_TO_PT;
      const markOff = 1.5 * MM_TO_PT;

      function drawPdfMarks(page, x, y, w, h) {
        const col = rgb(0.25, 0.25, 0.25);
        const t = 0.55;
        const segs = [
          [x - markOff - markLen, y, x - markOff, y],
          [x, y - markOff - markLen, x, y - markOff],
          [x + w + markOff, y, x + w + markOff + markLen, y],
          [x + w, y - markOff - markLen, x + w, y - markOff],
          [x - markOff - markLen, y + h, x - markOff, y + h],
          [x, y + h + markOff, x, y + h + markOff + markLen],
          [x + w + markOff, y + h, x + w + markOff + markLen, y + h],
          [x + w, y + h + markOff, x + w, y + h + markOff + markLen],
        ];
        for (const [x1, y1, x2, y2] of segs) {
          page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: t, color: col });
        }
      }

      const embedSide = async (sideObj) => {
        if (!sideObj) return null;
        const hi = await buildSideCanvas(sideObj, 2200);
        const blob = await new Promise((res) => hi.toBlob(res, "image/jpeg", 0.94));
        return pdfDoc.embedJpg(new Uint8Array(await blob.arrayBuffer()));
      };

      const fImg = await embedSide(sides.front);
      const bImg = await embedSide(sides.back);

      if (fold) {
        const page = pdfDoc.addPage([pwPt, phPt]);
        for (const it of activeItems) {
          const x = it.fx * MM_TO_PT;
          const w = it.w * MM_TO_PT;
          const h = it.h * MM_TO_PT;
          const y = phPt - (it.fy + it.h) * MM_TO_PT;
          if (fImg) page.drawImage(fImg, { x, y, width: w, height: h });
          if (bImg) page.drawImage(bImg, { x: x + w, y, width: w, height: h });

          // Center fold line
          page.drawLine({
            start: { x: x + w, y },
            end: { x: x + w, y: y + h },
            thickness: 0.6,
            dashArray: [4, 3],
            color: rgb(0.45, 0.45, 0.45),
          });
          if (showCutLines) {
            page.drawRectangle({
              x,
              y,
              width: w * 2,
              height: h,
              borderColor: rgb(0.35, 0.35, 0.35),
              borderWidth: 0.6,
              borderDashArray: [4, 3],
            });
          }
          if (showMarks) drawPdfMarks(page, x, y, w * 2, h);
        }
      } else {
        for (const isBack of [false, true]) {
          const img = isBack ? bImg : fImg;
          if (!img) continue;
          const page = pdfDoc.addPage([pwPt, phPt]);
          for (const it of activeItems) {
            const x = (isBack ? it.bx : it.fx) * MM_TO_PT;
            const w = it.w * MM_TO_PT;
            const h = it.h * MM_TO_PT;
            const y = phPt - ((isBack ? it.by : it.fy) + it.h) * MM_TO_PT;
            page.drawImage(img, { x, y, width: w, height: h });
            if (showCutLines) {
              page.drawRectangle({
                x,
                y,
                width: w,
                height: h,
                borderColor: rgb(0.4, 0.4, 0.4),
                borderWidth: 0.6,
                borderDashArray: [4, 3],
              });
            }
            if (showMarks) drawPdfMarks(page, x, y, w, h);
          }
        }
      }

      const bytes = await pdfDoc.save();
      const fname = fold ? `fold_cards_${activeItems.length}pairs.pdf` : `duplex_cards_${activeItems.length}up.pdf`;
      Astro.downloadBlob(new Blob([bytes], { type: "application/pdf" }), fname);
      Astro.showToast(`Downloaded ${fname} (print at 100% Actual Size)!`);
    } catch (err) {
      console.error(err);
      Astro.showToast(`PDF error: ${err.message}`);
    } finally {
      Astro.hideLoading();
      btnExportPdf.disabled = false;
      updateThumbs();
    }
  }

  function printCards() {
    const { orient, fold, pageW, pageH } = getCardPositionsMm();
    const fCan = sides.front ? sides.front.processedCanvas : null;
    const bCan = sides.back ? sides.back.processedCanvas : null;

    // Render CLEAN high-res print canvases with forPrint = true (NO × badges, NO red boxes!)
    const p1 = document.createElement("canvas");
    drawSheetCanvas(p1, fCan, bCan, false, true);
    const url1 = p1.toDataURL("image/png");

    let url2 = "";
    if (!fold && bCan) {
      const p2 = document.createElement("canvas");
      drawSheetCanvas(p2, fCan, bCan, true, true);
      url2 = p2.toDataURL("image/png");
    }

    const win = window.open("", "_blank");
    if (!win) {
      Astro.showToast("Please allow pop-ups to print directly, or use Download PDF.");
      return;
    }
    win.document.write(`<!DOCTYPE html><html><head><title>Print Cards</title>
      <style>
        @page { size: A4 ${orient}; margin: 0; }
        html, body { margin: 0; padding: 0; }
        .pg { width: ${pageW}mm; height: ${pageH}mm; page-break-after: always; overflow: hidden; }
        .pg:last-child { page-break-after: auto; }
        img { width: ${pageW}mm; height: ${pageH}mm; display: block; }
      </style></head><body>
      <div class="pg"><img src="${url1}" /></div>
      ${url2 ? `<div class="pg"><img src="${url2}" /></div>` : ""}
      <script>window.onload=()=>{window.print();}<\/script></body></html>`);
    win.document.close();
  }

  frontInput.addEventListener("change", (e) => loadSideFile("front", e.target.files[0]));
  backInput.addEventListener("change", (e) => loadSideFile("back", e.target.files[0]));
  wireSideDropZone(frontBox, "front");
  wireSideDropZone(backBox, "back");
  btnFrontCrop.addEventListener("click", () => autoCropSide("front"));
  btnFrontRot.addEventListener("click", () => rotateSide("front"));
  if (btnFrontClear) btnFrontClear.addEventListener("click", () => clearSide("front"));
  btnBackCrop.addEventListener("click", () => autoCropSide("back"));
  btnBackRot.addEventListener("click", () => rotateSide("back"));
  if (btnBackClear) btnBackClear.addEventListener("click", () => clearSide("back"));

  selPreset.addEventListener("change", () => {
    cancelledSlots.clear();
    populateCountOptions();
    drawPreviews();
  });

  if (selDuplexMode) {
    selDuplexMode.addEventListener("change", () => {
      cancelledSlots.clear();
      populateCountOptions();
      updateThumbs();
      syncMirrorState();
      drawPreviews();
    });
  }
  syncMirrorState();

  // Collapsible Custom Position & Fine-Tune box (clean & neat when unticked!)
  function syncCardPosState() {
    const on = !!(chkCustomPos && chkCustomPos.checked);
    if (!on) {
      if (selAlign) {
        selAlign.value = "center_center";
        selAlign.selectedIndex = 0;
      }
      if (inpPosX) inpPosX.value = "0";
      if (inpPosY) inpPosY.value = "0";
      if (inpShiftX) inpShiftX.value = "0";
      if (inpShiftY) inpShiftY.value = "0";
      if (lblPosX) lblPosX.textContent = "0 mm";
      if (lblPosY) lblPosY.textContent = "0 mm";
    }
    if (cardPosControls) cardPosControls.classList.toggle("hidden", !on);
  }

  function resetCardDefaults() {
    selPreset.value = "biz_10";
    if (selDuplexMode) selDuplexMode.value = "fold_1pg";
    inpGap.value = "6";
    if (chkCustomPos) chkCustomPos.checked = false;
    chkCropMarks.checked = true;
    chkCutLines.checked = false;
    chkMirrorBack.checked = true;
    cancelledSlots.clear();
    populateCountOptions();
    selCount.value = "1";
    syncCardPosState();
    syncMirrorState();
    updateThumbs();
    drawPreviews();
    Astro.showToast("Returned Card settings to defaults!");
  }

  function syncMirrorState() {
    // Mirror only matters for 2-page flip printing; grey it out in fold mode
    if (chkMirrorBack) {
      chkMirrorBack.disabled = isFoldMode();
      const row = chkMirrorBack.closest(".toggle-row");
      if (row) row.classList.toggle("is-off", isFoldMode());
    }
  }
  if (chkCustomPos) {
    chkCustomPos.addEventListener("change", () => {
      syncCardPosState();
      drawPreviews();
    });
  }
  if (btnCardResetDefaults) btnCardResetDefaults.addEventListener("click", resetCardDefaults);
  syncCardPosState();

  selCount.addEventListener("change", () => {
    cancelledSlots.clear();
    drawPreviews();
  });

  inpPosX.addEventListener("input", () => {
    lblPosX.textContent = `${inpPosX.value} mm`;
    drawPreviews();
  });
  inpPosY.addEventListener("input", () => {
    lblPosY.textContent = `${inpPosY.value} mm`;
    drawPreviews();
  });

  [selAlign, inpGap, chkCropMarks, chkCutLines, chkMirrorBack, inpShiftX, inpShiftY].forEach((el) => {
    el.addEventListener("input", drawPreviews);
    el.addEventListener("change", drawPreviews);
  });

  btnExportPdf.addEventListener("click", exportCardsPdf);
  btnPrint.addEventListener("click", printCards);

  populateCountOptions();
  updateThumbs();
  drawPreviews();
})();
