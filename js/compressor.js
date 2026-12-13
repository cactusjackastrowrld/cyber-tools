(() => {
  const dropZone = document.getElementById("compDropZone");
  const fileInput = document.getElementById("compFileInput");
  const rngCompQuality = document.getElementById("rngCompQuality");
  const lblCompQuality = document.getElementById("lblCompQuality");
  const selCompMaxDim = document.getElementById("selCompMaxDim");
  const btnRunCompress = document.getElementById("btnRunCompress");
  const compStatus = document.getElementById("compStatus");
  const compResults = document.getElementById("compResults");

  let compFiles = [];

  function setFiles(fileList) {
    const valid = Array.from(fileList).filter(
      (f) => f.type.startsWith("image/") || f.type === "application/pdf" || /\.(jpe?g|png|webp|bmp|pdf)$/i.test(f.name)
    );
    if (!valid.length) return;
    compFiles = valid;
    btnRunCompress.disabled = false;
    compStatus.textContent = `${valid.length} file(s) ready to compress`;
    compResults.innerHTML = "";
    for (const f of valid) {
      const row = document.createElement("div");
      row.className = "comp-item";
      row.innerHTML = `<div><strong>${f.name}</strong><div class="helper-text">Original: ${Astro.formatBytes(f.size)}</div></div><span class="helper-text">Ready</span>`;
      compResults.appendChild(row);
    }
  }

  async function compressImage(file, quality, maxDim) {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    return new Promise((res) => c.toBlob(res, "image/jpeg", quality));
  }

  async function compressPdf(file, quality, maxDim) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const srcPdf = await pdfjsLib.getDocument({ data: bytes.slice() }).promise;
    const outPdf = await PDFLib.PDFDocument.create();

    for (let p = 1; p <= srcPdf.numPages; p++) {
      const page = await srcPdf.getPage(p);
      const vp1 = page.getViewport({ scale: 1 });
      const scale = Math.min(2, maxDim / Math.max(vp1.width, vp1.height));
      const vp = page.getViewport({ scale });

      const c = document.createElement("canvas");
      c.width = Math.round(vp.width);
      c.height = Math.round(vp.height);
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, c.width, c.height);
      await page.render({ canvasContext: ctx, viewport: vp }).promise;

      const jpegBlob = await new Promise((res) => c.toBlob(res, "image/jpeg", quality));
      const embedded = await outPdf.embedJpg(new Uint8Array(await jpegBlob.arrayBuffer()));
      const outPage = outPdf.addPage([vp1.width, vp1.height]);
      outPage.drawImage(embedded, { x: 0, y: 0, width: vp1.width, height: vp1.height });
    }
    const outBytes = await outPdf.save();
    return new Blob([outBytes], { type: "application/pdf" });
  }

  async function runCompress() {
    if (!compFiles.length) return;
    btnRunCompress.disabled = true;
    btnRunCompress.textContent = "Compressing...";

    const quality = (parseInt(rngCompQuality.value, 10) || 75) / 100;
    const maxDim = parseInt(selCompMaxDim.value, 10) || 1600;
    compResults.innerHTML = "";

    try {
      for (const file of compFiles) {
        const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
        compStatus.textContent = `Compressing ${file.name}...`;

        const outBlob = isPdf
          ? await compressPdf(file, quality, maxDim)
          : await compressImage(file, quality, maxDim);

        const base = file.name.replace(/\.[^.]+$/, "");
        const outName = isPdf ? `${base}_compressed.pdf` : `${base}_compressed.jpg`;
        const savedPct = Math.max(0, Math.round((1 - outBlob.size / file.size) * 100));

        const row = document.createElement("div");
        row.className = "comp-item";

        const info = document.createElement("div");
        info.innerHTML = `<strong>${outName}</strong><div class="comp-sizes">${Astro.formatBytes(
          file.size
        )} → ${Astro.formatBytes(outBlob.size)} (${savedPct}% smaller)</div>`;

        const dlBtn = document.createElement("button");
        dlBtn.className = "btn btn-sm";
        dlBtn.textContent = "Download";
        dlBtn.addEventListener("click", () => Astro.downloadBlob(outBlob, outName));

        row.appendChild(info);
        row.appendChild(dlBtn);
        compResults.appendChild(row);

        Astro.downloadBlob(outBlob, outName);
      }
      compStatus.textContent = `Compressed ${compFiles.length} file(s)!`;
      Astro.showToast("Compression complete!");
    } catch (err) {
      console.error(err);
      Astro.showToast(`Compression error: ${err.message}`);
    } finally {
      btnRunCompress.disabled = false;
      btnRunCompress.textContent = "⚡ Compress & Download";
    }
  }

  rngCompQuality.addEventListener("input", () => {
    lblCompQuality.textContent = `${rngCompQuality.value}%`;
  });

  fileInput.addEventListener("change", (e) => setFiles(e.target.files));
  dropZone.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropZone.classList.add("dragover");
  });
  dropZone.addEventListener("dragleave", () => dropZone.classList.remove("dragover"));
  dropZone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropZone.classList.remove("dragover");
    if (e.dataTransfer.files) setFiles(e.dataTransfer.files);
  });
  btnRunCompress.addEventListener("click", runCompress);
})();
