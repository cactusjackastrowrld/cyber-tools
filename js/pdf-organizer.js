(() => {
  const dropZone = document.getElementById("pdfDropZone");
  const fileInput = document.getElementById("pdfFileInput");
  const pdfStats = document.getElementById("pdfStats");
  const pdfPageCount = document.getElementById("pdfPageCount");
  const inpPdfOutName = document.getElementById("inpPdfOutName");
  const btnPdfClear = document.getElementById("btnPdfClear");
  const btnPdfPrint = document.getElementById("btnPdfPrint");
  const btnPdfMerge = document.getElementById("btnPdfMerge");
  const pdfStatus = document.getElementById("pdfStatus");
  const pdfGrid = document.getElementById("pdfGrid");

  // Each page entry: { id, kind:'pdf'|'image', sourceName, pdfBytes?, pageIndex?, imgFile?, thumbUrl, rotation }
  let pages = [];
  let nextId = 1;
  let dragFromIdx = null;

  async function renderPdfThumb(pdfDocJs, pageNum) {
    const page = await pdfDocJs.getPage(pageNum);
    const vp = page.getViewport({ scale: 0.45 });
    const canvas = document.createElement("canvas");
    canvas.width = vp.width;
    canvas.height = vp.height;
    await page.render({ canvasContext: canvas.getContext("2d"), viewport: vp }).promise;
    return canvas.toDataURL("image/jpeg", 0.78);
  }

  async function addPdfOrImageFiles(fileList) {
    const files = Array.from(fileList);
    if (!files.length) return;

    pdfStatus.textContent = `Loading ${files.length} file(s)...`;

    for (const file of files) {
      const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
      const isImg = file.type.startsWith("image/") || /\.(jpe?g|png|webp|bmp)$/i.test(file.name);

      if (isPdf) {
        if (!window.pdfjsLib) {
          Astro.showToast("PDF viewer library not loaded yet.");
          continue;
        }
        const bytes = new Uint8Array(await file.arrayBuffer());
        // Pass a copy to pdfjsLib because it may detach the buffer
        const pdfDocJs = await pdfjsLib.getDocument({ data: bytes.slice() }).promise;
        for (let p = 1; p <= pdfDocJs.numPages; p++) {
          const thumbUrl = await renderPdfThumb(pdfDocJs, p);
          pages.push({
            id: nextId++,
            kind: "pdf",
            sourceName: `${file.name} (p.${p})`,
            pdfBytes: bytes,
            pageIndex: p - 1,
            thumbUrl,
            rotation: 0,
          });
        }
      } else if (isImg) {
        const thumbUrl = URL.createObjectURL(file);
        pages.push({
          id: nextId++,
          kind: "image",
          sourceName: file.name,
          imgFile: file,
          thumbUrl,
          rotation: 0,
        });
      }
    }

    renderGrid();
    Astro.showToast(`Loaded ${pages.length} page(s) in organizer.`);
  }

  function renderGrid() {
    btnPdfClear.disabled = pages.length === 0;
    btnPdfMerge.disabled = pages.length === 0;
    if (btnPdfPrint) btnPdfPrint.disabled = pages.length === 0;

    if (!pages.length) {
      pdfStats.classList.add("hidden");
      pdfStatus.textContent = "Upload one or more PDFs (or images) to arrange pages";
      pdfGrid.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">📑</div>
          <p>No PDF pages loaded yet</p>
          <span>Combine multiple customer PDFs &amp; images into one perfectly ordered PDF.</span>
        </div>`;
      return;
    }

    pdfStats.classList.remove("hidden");
    pdfPageCount.textContent = `${pages.length} page${pages.length === 1 ? "" : "s"} total`;
    pdfStatus.textContent = "Drag cards or use ◀ ▶ to reorder · ↻ to rotate · × to delete";
    pdfGrid.innerHTML = "";

    pages.forEach((pg, idx) => {
      const card = document.createElement("div");
      card.className = "pdf-card";
      card.draggable = true;

      card.addEventListener("dragstart", () => {
        dragFromIdx = idx;
        card.classList.add("dragging");
      });
      card.addEventListener("dragend", () => {
        card.classList.remove("dragging");
        dragFromIdx = null;
      });
      card.addEventListener("dragover", (e) => e.preventDefault());
      card.addEventListener("drop", (e) => {
        e.preventDefault();
        if (dragFromIdx === null || dragFromIdx === idx) return;
        const [moved] = pages.splice(dragFromIdx, 1);
        pages.splice(idx, 0, moved);
        renderGrid();
      });

      const thumbBox = document.createElement("div");
      thumbBox.className = "pdf-thumb-box";
      const img = document.createElement("img");
      img.src = pg.thumbUrl;
      img.alt = pg.sourceName;
      img.style.transform = `rotate(${pg.rotation}deg)`;
      thumbBox.appendChild(img);
      card.appendChild(thumbBox);

      const meta = document.createElement("div");
      meta.className = "pdf-card-meta";
      meta.innerHTML = `<strong>#${idx + 1}</strong><span title="${pg.sourceName}">${pg.sourceName.slice(0, 18)}</span>`;
      card.appendChild(meta);

      const actions = document.createElement("div");
      actions.className = "pdf-card-actions";

      const mkBtn = (txt, title, fn) => {
        const b = document.createElement("button");
        b.textContent = txt;
        b.title = title;
        b.addEventListener("click", fn);
        return b;
      };

      actions.appendChild(
        mkBtn("◀", "Move left", () => {
          if (idx > 0) {
            [pages[idx - 1], pages[idx]] = [pages[idx], pages[idx - 1]];
            renderGrid();
          }
        })
      );
      actions.appendChild(
        mkBtn("▶", "Move right", () => {
          if (idx < pages.length - 1) {
            [pages[idx + 1], pages[idx]] = [pages[idx], pages[idx + 1]];
            renderGrid();
          }
        })
      );
      actions.appendChild(
        mkBtn("↻", "Rotate 90°", () => {
          pg.rotation = (pg.rotation + 90) % 360;
          renderGrid();
        })
      );
      actions.appendChild(
        mkBtn("×", "Delete page", () => {
          pages.splice(idx, 1);
          renderGrid();
        })
      );

      card.appendChild(actions);
      pdfGrid.appendChild(card);
    });
  }

  async function mergeAndDownload() {
    if (!pages.length) return;
    btnPdfMerge.disabled = true;
    btnPdfMerge.textContent = "Merging...";
    Astro.showLoading("Merging ordered PDF…");

    try {
      const { PDFDocument, degrees } = PDFLib;
      const outPdf = await PDFDocument.create();
      const loadedCache = new Map(); // pdfBytes -> PDFDocument

      for (const pg of pages) {
        if (pg.kind === "pdf") {
          let srcDoc = loadedCache.get(pg.pdfBytes);
          if (!srcDoc) {
            srcDoc = await PDFDocument.load(pg.pdfBytes, { ignoreEncryption: true });
            loadedCache.set(pg.pdfBytes, srcDoc);
          }
          const [copied] = await outPdf.copyPages(srcDoc, [pg.pageIndex]);
          if (pg.rotation) {
            const cur = copied.getRotation().angle || 0;
            copied.setRotation(degrees((cur + pg.rotation) % 360));
          }
          outPdf.addPage(copied);
        } else {
          // Convert image to A4 page
          const bitmap = await createImageBitmap(pg.imgFile);
          const c = document.createElement("canvas");
          c.width = bitmap.width;
          c.height = bitmap.height;
          c.getContext("2d").drawImage(bitmap, 0, 0);
          bitmap.close();
          const jpegBlob = await new Promise((res) => c.toBlob(res, "image/jpeg", 0.92));
          const embedded = await outPdf.embedJpg(new Uint8Array(await jpegBlob.arrayBuffer()));

          const isLandscape = embedded.width > embedded.height;
          const pageW = isLandscape ? 841.89 : 595.28;
          const pageH = isLandscape ? 595.28 : 841.89;
          const margin = 20;
          const page = outPdf.addPage([pageW, pageH]);
          const scale = Math.min((pageW - margin * 2) / embedded.width, (pageH - margin * 2) / embedded.height);
          const dw = embedded.width * scale;
          const dh = embedded.height * scale;
          page.drawImage(embedded, {
            x: (pageW - dw) / 2,
            y: (pageH - dh) / 2,
            width: dw,
            height: dh,
          });
          if (pg.rotation) page.setRotation(degrees(pg.rotation));
        }
      }

      const outBytes = await outPdf.save();
      let fname = (inpPdfOutName.value || "merged_ordered.pdf").trim();
      if (!fname.toLowerCase().endsWith(".pdf")) fname += ".pdf";
      Astro.downloadBlob(new Blob([outBytes], { type: "application/pdf" }), fname);
      Astro.showToast(`Downloaded ${fname} (${pages.length} pages)!`);
    } catch (err) {
      console.error(err);
      Astro.showToast(`Merge error: ${err.message}`);
    } finally {
      Astro.hideLoading();
      btnPdfMerge.disabled = false;
      btnPdfMerge.textContent = "📄 Download PDF";
    }
  }

  async function printOrderedPages() {
    if (!pages.length) return;
    Astro.showLoading("Preparing PDF pages to print…");
    try {
      const rendered = [];
      const docCache = new Map();
      for (const pg of pages) {
        if (pg.kind === "pdf" && window.pdfjsLib) {
          let doc = docCache.get(pg.pdfBytes);
          if (!doc) {
            doc = await pdfjsLib.getDocument({ data: pg.pdfBytes.slice() }).promise;
            docCache.set(pg.pdfBytes, doc);
          }
          const page = await doc.getPage(pg.pageIndex + 1);
          const vp = page.getViewport({ scale: 1.7, rotation: pg.rotation || 0 });
          const c = document.createElement("canvas");
          c.width = Math.round(vp.width);
          c.height = Math.round(vp.height);
          await page.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise;
          rendered.push({ isLand: c.width > c.height, url: c.toDataURL("image/png") });
        } else {
          const bitmap = await createImageBitmap(pg.imgFile);
          const rot = ((pg.rotation % 360) + 360) % 360;
          const swap = rot === 90 || rot === 270;
          const c = document.createElement("canvas");
          c.width = swap ? bitmap.height : bitmap.width;
          c.height = swap ? bitmap.width : bitmap.height;
          const ctx = c.getContext("2d");
          ctx.translate(c.width / 2, c.height / 2);
          ctx.rotate((rot * Math.PI) / 180);
          ctx.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
          bitmap.close();
          rendered.push({ isLand: c.width > c.height, url: c.toDataURL("image/jpeg", 0.92) });
        }
      }

      const win = window.open("", "_blank");
      if (!win) {
        Astro.showToast("Please allow pop-ups to print directly, or use Download PDF.");
        return;
      }
      const imgsHtml = rendered
        .map((r) => `<div class="pg"><img src="${r.url}" /></div>`)
        .join("");
      win.document.write(`<!DOCTYPE html><html><head><title>Print Ordered PDF</title>
        <style>
          @page { size: A4; margin: 4mm; }
          body { margin: 0; }
          .pg { width: 100%; height: 100vh; page-break-after: always; display: flex; align-items: center; justify-content: center; }
          .pg:last-child { page-break-after: auto; }
          img { max-width: 100%; max-height: 100%; object-fit: contain; }
        </style></head><body>${imgsHtml}
        <script>window.onload=()=>{window.print();}<\/script></body></html>`);
      win.document.close();
    } catch (err) {
      console.error(err);
      Astro.showToast(`Print error: ${err.message}`);
    } finally {
      Astro.hideLoading();
    }
  }

  fileInput.addEventListener("change", (e) => addPdfOrImageFiles(e.target.files));
  dropZone.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropZone.classList.add("dragover");
  });
  dropZone.addEventListener("dragleave", () => dropZone.classList.remove("dragover"));
  dropZone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropZone.classList.remove("dragover");
    if (e.dataTransfer.files) addPdfOrImageFiles(e.dataTransfer.files);
  });

  btnPdfClear.addEventListener("click", () => {
    pages = [];
    fileInput.value = "";
    renderGrid();
  });
  btnPdfMerge.addEventListener("click", mergeAndDownload);
  if (btnPdfPrint) btnPdfPrint.addEventListener("click", printOrderedPages);
})();
