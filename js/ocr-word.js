(() => {
  const dropZone = document.getElementById("ocrDropZone");
  const fileInput = document.getElementById("ocrFileInput");
  const btnOcrRotate = document.getElementById("btnOcrRotate");
  const btnOcrEnhance = document.getElementById("btnOcrEnhance");
  const btnRunOcr = document.getElementById("btnRunOcr");
  const ocrProgressWrap = document.getElementById("ocrProgressWrap");
  const ocrProgressBar = document.getElementById("ocrProgressBar");
  const ocrProgressText = document.getElementById("ocrProgressText");
  const selWordFont = document.getElementById("selWordFont");
  const selWordSize = document.getElementById("selWordSize");
  const selWordSpacing = document.getElementById("selWordSpacing");
  const inpWordFilename = document.getElementById("inpWordFilename");
  const btnWordPrint = document.getElementById("btnWordPrint");
  const btnDownloadWord = document.getElementById("btnDownloadWord");
  const ocrStatus = document.getElementById("ocrStatus");
  const ocrPreviewEmpty = document.getElementById("ocrPreviewEmpty");
  const ocrCanvas = document.getElementById("ocrCanvas");
  const ocrTextarea = document.getElementById("ocrTextarea");

  let ocrFiles = [];
  let rotation = 0;
  let enhanced = false;

  async function renderFirstPreview() {
    if (!ocrFiles.length) return;
    const url = URL.createObjectURL(ocrFiles[0]);
    const img = await new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    URL.revokeObjectURL(url);
    drawProcessedImageToCanvas(img, ocrCanvas, 1200);
    ocrPreviewEmpty.classList.add("hidden");
    ocrCanvas.classList.remove("hidden");
  }

  function drawProcessedImageToCanvas(img, canvas, maxDim = 2000) {
    const rot = ((rotation % 360) + 360) % 360;
    const swap = rot === 90 || rot === 270;
    const w0 = swap ? img.naturalHeight : img.naturalWidth;
    const h0 = swap ? img.naturalWidth : img.naturalHeight;
    const scale = Math.min(1, maxDim / Math.max(w0, h0));
    const w = Math.max(1, Math.round(w0 * scale));
    const h = Math.max(1, Math.round(h0 * scale));

    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate((rot * Math.PI) / 180);
    if (swap) {
      ctx.drawImage(img, -h / 2, -w / 2, h, w);
    } else {
      ctx.drawImage(img, -w / 2, -h / 2, w, h);
    }
    ctx.restore();

    if (enhanced) {
      Astro.applyScanEnhance(ctx, w, h);
    }
  }

  async function loadOcrFiles(fileList) {
    const imgs = Array.from(fileList).filter(
      (f) => f.type.startsWith("image/") || /\.(jpe?g|png|webp|bmp)$/i.test(f.name)
    );
    if (!imgs.length) return;
    ocrFiles = imgs;
    rotation = 0;
    enhanced = false;

    btnOcrRotate.disabled = false;
    btnOcrEnhance.disabled = false;
    btnRunOcr.disabled = false;

    await renderFirstPreview();
    ocrStatus.textContent = `Loaded ${imgs.length} image(s). Click "Extract Text (OCR)" to scan.`;
  }

  async function runOcr() {
    if (!ocrFiles.length) return;
    if (typeof Tesseract === "undefined") {
      Astro.showToast("OCR library not loaded yet. Check your internet connection.");
      return;
    }

    btnRunOcr.disabled = true;
    ocrProgressWrap.classList.remove("hidden");
    ocrProgressBar.style.width = "5%";
    ocrProgressText.textContent = "Starting OCR engine...";

    const results = [];
    try {
      for (let i = 0; i < ocrFiles.length; i++) {
        const file = ocrFiles[i];
        ocrProgressText.textContent = `Scanning image ${i + 1} of ${ocrFiles.length}...`;

        const url = URL.createObjectURL(file);
        const img = await new Promise((res, rej) => {
          const im = new Image();
          im.onload = () => res(im);
          im.onerror = rej;
          im.src = url;
        });
        URL.revokeObjectURL(url);

        const tmp = document.createElement("canvas");
        drawProcessedImageToCanvas(img, tmp, 2200);

        const { data } = await Tesseract.recognize(tmp, "eng", {
          logger: (m) => {
            if (m.status === "recognizing text" && typeof m.progress === "number") {
              const overall = ((i + m.progress) / ocrFiles.length) * 100;
              ocrProgressBar.style.width = `${Math.round(overall)}%`;
              ocrProgressText.textContent = `Scanning image ${i + 1}/${ocrFiles.length}: ${Math.round(
                m.progress * 100
              )}%`;
            }
          },
        });
        results.push((data.text || "").trim());
      }

      ocrTextarea.value = results.join("\n\n");
      const hasTxt = !!ocrTextarea.value.trim();
      btnDownloadWord.disabled = !hasTxt;
      if (btnWordPrint) btnWordPrint.disabled = !hasTxt;
      ocrProgressBar.style.width = "100%";
      ocrProgressText.textContent = "Done! Review text on the right, then download Word (.docx).";
      ocrStatus.textContent = "Text extracted — ready to edit and export as Times New Roman .docx";
      Astro.showToast("Text extracted! Ready to download as Word (.docx).");
    } catch (err) {
      console.error(err);
      Astro.showToast(`OCR error: ${err.message}`);
      ocrProgressText.textContent = `Error: ${err.message}`;
    } finally {
      btnRunOcr.disabled = false;
    }
  }

  function escapeXml(str) {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  /**
   * Builds a genuine OOXML Microsoft Word (.docx) document with Times New Roman,
   * user-chosen font size, Normal spacing, and standard 1-inch margins.
   */
  async function downloadDocx() {
    const text = ocrTextarea.value;
    if (!text.trim()) return;
    if (typeof JSZip === "undefined") {
      Astro.showToast("JSZip library not loaded yet.");
      return;
    }

    const fontName = selWordFont.value || "Times New Roman";
    const fontSizePt = parseInt(selWordSize.value, 10) || 12;
    const halfPts = fontSizePt * 2; // OOXML w:sz uses half-points (24 = 12pt)
    const lineSpacing = parseInt(selWordSpacing.value, 10) || 276; // 276 = 1.15 Normal

    const paragraphs = text.replace(/\r\n/g, "\n").split("\n");
    const pXml = paragraphs
      .map((line) => {
        const clean = escapeXml(line);
        return `
      <w:p>
        <w:pPr>
          <w:spacing w:after="120" w:line="${lineSpacing}" w:lineRule="auto"/>
        </w:pPr>
        <w:r>
          <w:rPr>
            <w:rFonts w:ascii="${fontName}" w:hAnsi="${fontName}" w:cs="${fontName}"/>
            <w:sz w:val="${halfPts}"/>
            <w:szCs w:val="${halfPts}"/>
          </w:rPr>
          <w:t xml:space="preserve">${clean}</w:t>
        </w:r>
      </w:p>`;
      })
      .join("");

    const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${pXml}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`;

    const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

    const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

    const zip = new JSZip();
    zip.file("[Content_Types].xml", contentTypesXml);
    zip.folder("_rels").file(".rels", relsXml);
    zip.folder("word").file("document.xml", documentXml);

    const blob = await zip.generateAsync({
      type: "blob",
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });

    let fname = (inpWordFilename.value || "extracted_document.docx").trim();
    if (!fname.toLowerCase().endsWith(".docx")) fname += ".docx";
    Astro.downloadBlob(blob, fname);
    Astro.showToast(`Downloaded ${fname} (${fontName} ${fontSizePt}pt)!`);
  }

  // Events
  fileInput.addEventListener("change", (e) => loadOcrFiles(e.target.files));
  dropZone.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropZone.classList.add("dragover");
  });
  dropZone.addEventListener("dragleave", () => dropZone.classList.remove("dragover"));
  dropZone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropZone.classList.remove("dragover");
    if (e.dataTransfer.files) loadOcrFiles(e.dataTransfer.files);
  });

  btnOcrRotate.addEventListener("click", async () => {
    rotation = (rotation + 90) % 360;
    await renderFirstPreview();
  });

  btnOcrEnhance.addEventListener("click", async () => {
    enhanced = !enhanced;
    await renderFirstPreview();
    Astro.showToast(enhanced ? "Text enhancement ON" : "Text enhancement OFF");
  });

  function printExtractedText() {
    const text = ocrTextarea.value;
    if (!text.trim()) return;
    const fontName = selWordFont.value || "Times New Roman";
    const fontSizePt = parseInt(selWordSize.value, 10) || 12;
    const spacingMap = { "240": 1.0, "276": 1.15, "360": 1.5, "480": 2.0 };
    const lh = spacingMap[selWordSpacing.value] || 1.15;

    const win = window.open("", "_blank");
    if (!win) {
      Astro.showToast("Please allow pop-ups to print directly, or download the Word (.docx) file.");
      return;
    }
    const htmlBody = text
      .replace(/\r\n/g, "\n")
      .split("\n")
      .map((ln) => `<p>${escapeXml(ln) || "&nbsp;"}</p>`)
      .join("");
    win.document.write(`<!DOCTYPE html><html><head><title>Print Document</title>
      <style>
        @page { size: A4 portrait; margin: 1in; }
        body { font-family: "${fontName}", Times, serif; font-size: ${fontSizePt}pt; line-height: ${lh}; color: #000; margin: 0; }
        p { margin: 0 0 6pt 0; }
      </style></head><body>${htmlBody}
      <script>window.onload=()=>{window.print();}<\/script></body></html>`);
    win.document.close();
  }

  btnRunOcr.addEventListener("click", runOcr);
  ocrTextarea.addEventListener("input", () => {
    const hasTxt = !!ocrTextarea.value.trim();
    btnDownloadWord.disabled = !hasTxt;
    if (btnWordPrint) btnWordPrint.disabled = !hasTxt;
  });
  btnDownloadWord.addEventListener("click", downloadDocx);
  if (btnWordPrint) btnWordPrint.addEventListener("click", printExtractedText);
})();
