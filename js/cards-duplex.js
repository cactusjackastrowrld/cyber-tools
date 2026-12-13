(() => {
  const MM_TO_PT = 72 / 25.4;

  const PRESETS = {
    biz_10: { label: "Business Card 10-up (2×5 Portrait · 90×50 mm)", cols: 2, rows: 5, w: 90, h: 50, orient: "portrait" },
    biz_9: { label: "Business Card 9-up (3×3 Landscape · 90×50 mm)", cols: 3, rows: 3, w: 90, h: 50, orient: "landscape" },
    id_10: { label: "ID / DL Card 10-up (2×5 Portrait · 85.6×54 mm)", cols: 2, rows: 5, w: 85.6, h: 54, orient: "portrait" },
    id_8: { label: "ID / DL Card 8-up (2×4 Portrait · 85.6×54 mm)", cols: 2, rows: 4, w: 85.6, h: 54, orient: "portrait" },
  };

  const frontInput = document.getElementById("cardFrontInput");
  const backInput = document.getElementById("cardBackInput");
  const btnFrontCrop = document.getElementById("btnCardFrontCrop");
  const btnFrontRot = document.getElementById("btnCardFrontRot");
  const btnBackCrop = document.getElementById("btnCardBackCrop");
  const btnBackRot = document.getElementById("btnCardBackRot");
  const frontThumb = document.getElementById("cardFrontThumb");
  const backThumb = document.getElementById("cardBackThumb");

  const selPreset = document.getElementById("cardPreset");
  const inpGap = document.getElementById("cardGap");
  const chkCropMarks = document.getElementById("cardCropMarks");
  const chkMirrorBack = document.getElementById("cardMirrorBack");
  const inpShiftX = document.getElementById("cardShiftX");
  const inpShiftY = document.getElementById("cardShiftY");
  const btnExportPdf = document.getElementById("btnCardPdf");
  const btnPrint = document.getElementById("btnCardPrint");
  const frontCanvas = document.getElementById("cardFrontPreview");
  const backCanvas = document.getElementById("cardBackPreview");
  const cardStatus = document.getElementById("cardStatus");

  const sides = {
    front: null, // { url, rot, crop:{x,y,w,h}, processedCanvas }
    back: null,
  };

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
      btnFrontCrop.disabled = false;
      btnFrontRot.disabled = false;
    }
    if (sides.back && sides.back.processedCanvas) {
      backThumb.src = sides.back.processedCanvas.toDataURL("image/jpeg", 0.8);
      backThumb.classList.remove("hidden");
      btnBackCrop.disabled = false;
      btnBackRot.disabled = false;
    }
    const ready = Boolean(sides.front || sides.back);
    btnExportPdf.disabled = !ready;
    btnPrint.disabled = !ready;
  }

  function getSheetGeometry() {
    const preset = PRESETS[selPreset.value] || PRESETS.biz_10;
    const pageW = preset.orient === "landscape" ? 297 : 210;
    const pageH = preset.orient === "landscape" ? 210 : 297;
    const gap = Math.max(0, parseFloat(inpGap.value) || 0);
    const totalW = preset.cols * preset.w + (preset.cols - 1) * gap;
    const totalH = preset.rows * preset.h + (preset.rows - 1) * gap;
    const startX = (pageW - totalW) / 2;
    const startY = (pageH - totalH) / 2;
    return { preset, pageW, pageH, gap, startX, startY };
  }

  function drawSheetCanvas(canvas, sideCanvas, isBack) {
    const { preset, pageW, pageH, gap, startX, startY } = getSheetGeometry();
    const pxPerMm = 3.2;
    canvas.width = Math.round(pageW * pxPerMm);
    canvas.height = Math.round(pageH * pxPerMm);
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const shiftX = isBack ? parseFloat(inpShiftX.value) || 0 : 0;
    const shiftY = isBack ? parseFloat(inpShiftY.value) || 0 : 0;
    const showMarks = chkCropMarks.checked;
    const markLen = 4 * pxPerMm;
    const markOff = 1.5 * pxPerMm;

    for (let r = 0; r < preset.rows; r++) {
      for (let c = 0; c < preset.cols; c++) {
        const xMm = startX + c * (preset.w + gap) + shiftX;
        const yMm = startY + r * (preset.h + gap) + shiftY;
        const x = xMm * pxPerMm;
        const y = yMm * pxPerMm;
        const w = preset.w * pxPerMm;
        const h = preset.h * pxPerMm;

        if (sideCanvas) {
          ctx.drawImage(sideCanvas, x, y, w, h);
        } else {
          ctx.fillStyle = "#f1f5f9";
          ctx.fillRect(x, y, w, h);
          ctx.strokeStyle = "#cbd5e1";
          ctx.strokeRect(x, y, w, h);
        }

        // Clean outer corner crop marks (no ink inside the card!)
        if (showMarks) {
          ctx.strokeStyle = "#334155";
          ctx.lineWidth = 1;
          ctx.beginPath();
          // Top-left
          ctx.moveTo(x - markOff - markLen, y);
          ctx.lineTo(x - markOff, y);
          ctx.moveTo(x, y - markOff - markLen);
          ctx.lineTo(x, y - markOff);
          // Top-right
          ctx.moveTo(x + w + markOff, y);
          ctx.lineTo(x + w + markOff + markLen, y);
          ctx.moveTo(x + w, y - markOff - markLen);
          ctx.lineTo(x + w, y - markOff);
          // Bottom-left
          ctx.moveTo(x - markOff - markLen, y + h);
          ctx.lineTo(x - markOff, y + h);
          ctx.moveTo(x, y + h + markOff);
          ctx.lineTo(x, y + h + markOff + markLen);
          // Bottom-right
          ctx.moveTo(x + w + markOff, y + h);
          ctx.lineTo(x + w + markOff + markLen, y + h);
          ctx.moveTo(x + w, y + h + markOff);
          ctx.lineTo(x + w, y + h + markOff + markLen);
          ctx.stroke();
        }
      }
    }
  }

  function drawPreviews() {
    const { preset } = getSheetGeometry();
    drawSheetCanvas(frontCanvas, sides.front ? sides.front.processedCanvas : null, false);
    drawSheetCanvas(backCanvas, sides.back ? sides.back.processedCanvas : null, true);
    cardStatus.textContent = `${preset.cols * preset.rows} cards per sheet (${preset.w}×${preset.h} mm · A4 ${preset.orient})`;
  }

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

    try {
      const { PDFDocument, rgb } = PDFLib;
      const pdfDoc = await PDFDocument.create();
      const { preset, pageW, pageH, gap, startX, startY } = getSheetGeometry();
      const pwPt = pageW * MM_TO_PT;
      const phPt = pageH * MM_TO_PT;
      const showMarks = chkCropMarks.checked;
      const markLen = 4 * MM_TO_PT;
      const markOff = 1.5 * MM_TO_PT;

      async function addCardPage(sideObj, isBack) {
        if (!sideObj) return;
        const hiRes = await buildSideCanvas(sideObj, 2200);
        const blob = await new Promise((res) => hiRes.toBlob(res, "image/jpeg", 0.94));
        const img = await pdfDoc.embedJpg(new Uint8Array(await blob.arrayBuffer()));

        const page = pdfDoc.addPage([pwPt, phPt]);
        const shiftX = isBack ? parseFloat(inpShiftX.value) || 0 : 0;
        const shiftY = isBack ? parseFloat(inpShiftY.value) || 0 : 0;
        const mirror = isBack && chkMirrorBack.checked;

        for (let r = 0; r < preset.rows; r++) {
          for (let c = 0; c < preset.cols; c++) {
            const colIdx = mirror ? preset.cols - 1 - c : c;
            const xMm = startX + colIdx * (preset.w + gap) + shiftX;
            const yMm = startY + r * (preset.h + gap) + shiftY;
            const x = xMm * MM_TO_PT;
            const w = preset.w * MM_TO_PT;
            const h = preset.h * MM_TO_PT;
            const y = phPt - (yMm + preset.h) * MM_TO_PT;

            page.drawImage(img, { x, y, width: w, height: h });

            if (showMarks) {
              const col = rgb(0.25, 0.25, 0.25);
              const t = 0.55;
              const segs = [
                // Bottom-left
                [x - markOff - markLen, y, x - markOff, y],
                [x, y - markOff - markLen, x, y - markOff],
                // Bottom-right
                [x + w + markOff, y, x + w + markOff + markLen, y],
                [x + w, y - markOff - markLen, x + w, y - markOff],
                // Top-left
                [x - markOff - markLen, y + h, x - markOff, y + h],
                [x, y + h + markOff, x, y + h + markOff + markLen],
                // Top-right
                [x + w + markOff, y + h, x + w + markOff + markLen, y + h],
                [x + w, y + h + markOff, x + w, y + h + markOff + markLen],
              ];
              for (const [x1, y1, x2, y2] of segs) {
                page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: t, color: col });
              }
            }
          }
        }
      }

      await addCardPage(sides.front, false);
      await addCardPage(sides.back, true);

      const bytes = await pdfDoc.save();
      Astro.downloadBlob(new Blob([bytes], { type: "application/pdf" }), `duplex_cards_${selPreset.value}.pdf`);
      Astro.showToast("Downloaded 2-page duplex cards PDF with precision crop marks!");
    } catch (err) {
      console.error(err);
      Astro.showToast(`PDF error: ${err.message}`);
    } finally {
      btnExportPdf.disabled = false;
      btnExportPdf.textContent = "📄 Download 2-Page PDF";
    }
  }

  function printCards() {
    const { preset } = getSheetGeometry();
    const fUrl = sides.front ? frontCanvas.toDataURL("image/png") : "";
    const bUrl = sides.back ? backCanvas.toDataURL("image/png") : "";
    const win = window.open("", "_blank");
    if (!win) {
      Astro.showToast("Please allow pop-ups to print directly, or use Download 2-Page PDF.");
      return;
    }
    win.document.write(`<!DOCTYPE html><html><head><title>Print Duplex Cards</title>
      <style>
        @page { size: A4 ${preset.orient}; margin: 0; }
        body { margin: 0; }
        .pg { width: 100vw; height: 100vh; page-break-after: always; display: flex; align-items: center; justify-content: center; }
        .pg:last-child { page-break-after: auto; }
        img { width: 100%; height: 100%; object-fit: contain; }
      </style></head><body>
      ${fUrl ? `<div class="pg"><img src="${fUrl}" /></div>` : ""}
      ${bUrl ? `<div class="pg"><img src="${bUrl}" /></div>` : ""}
      <script>window.onload=()=>{window.print();}<\/script></body></html>`);
    win.document.close();
  }

  frontInput.addEventListener("change", (e) => loadSideFile("front", e.target.files[0]));
  backInput.addEventListener("change", (e) => loadSideFile("back", e.target.files[0]));
  btnFrontCrop.addEventListener("click", () => autoCropSide("front"));
  btnFrontRot.addEventListener("click", () => rotateSide("front"));
  btnBackCrop.addEventListener("click", () => autoCropSide("back"));
  btnBackRot.addEventListener("click", () => rotateSide("back"));

  [selPreset, inpGap, chkCropMarks, chkMirrorBack, inpShiftX, inpShiftY].forEach((el) => {
    el.addEventListener("input", drawPreviews);
    el.addEventListener("change", drawPreviews);
  });

  btnExportPdf.addEventListener("click", exportCardsPdf);
  btnPrint.addEventListener("click", printCards);

  drawPreviews();
})();
