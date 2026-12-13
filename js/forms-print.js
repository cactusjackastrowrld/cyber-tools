(() => {
  const FORMS = [
    {
      id: "p3",
      title: "Kenya Police P3 Form",
      subtitle: "Medical Examination Report · 4 Pages (Official Free Form)",
      path: "forms/P3_Form_Kenya_Police.pdf",
      filename: "P3_Form_Kenya_Police.pdf",
      icon: "🏥",
    },
    {
      id: "abstract",
      title: "Kenya Police Abstract",
      subtitle: "Abstract From Police Records (Appendix 4 + Application) · 2 Pages",
      path: "forms/Police_Abstract_Kenya_Police.pdf",
      filename: "Police_Abstract_Kenya_Police.pdf",
      icon: "📋",
    },
  ];

  const listEl = document.getElementById("formsList");
  const pagesContainer = document.getElementById("formPagesContainer");
  const previewHeading = document.getElementById("formPreviewHeading");
  const btnActivePrint = document.getElementById("btnFormActivePrint");
  const btnActiveDownload = document.getElementById("btnFormActiveDownload");

  let activeForm = FORMS[0];
  let renderToken = 0;

  async function renderPdfPages(form) {
    const myToken = ++renderToken;
    pagesContainer.innerHTML = `<div class="helper-text" style="padding:24px;text-align:center;">Loading ${form.title}...</div>`;

    try {
      const res = await fetch(form.path);
      if (!res.ok) throw new Error(`HTTP ${res.status} loading ${form.path}`);
      const bytes = new Uint8Array(await res.arrayBuffer());
      if (myToken !== renderToken) return;

      if (!window.pdfjsLib) {
        // Fallback if pdfjsLib isn't ready yet
        pagesContainer.innerHTML = `<iframe src="${form.path}" style="width:100%;height:72vh;border:0;background:#fff;"></iframe>`;
        return;
      }

      const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
      if (myToken !== renderToken) return;

      pagesContainer.innerHTML = "";
      for (let p = 1; p <= pdf.numPages; p++) {
        const page = await pdf.getPage(p);
        if (myToken !== renderToken) return;

        const vp = page.getViewport({ scale: 1.45 });
        const wrap = document.createElement("div");
        wrap.className = "form-pdf-page";

        const badge = document.createElement("div");
        badge.className = "form-page-badge";
        badge.textContent = `Page ${p} of ${pdf.numPages}`;
        wrap.appendChild(badge);

        const canvas = document.createElement("canvas");
        canvas.width = vp.width;
        canvas.height = vp.height;
        await page.render({ canvasContext: canvas.getContext("2d"), viewport: vp }).promise;
        wrap.appendChild(canvas);

        pagesContainer.appendChild(wrap);
      }
    } catch (err) {
      console.error(err);
      pagesContainer.innerHTML = `<div class="helper-text" style="padding:24px;text-align:center;color:#ff4d6d;">Could not preview ${form.title}: ${err.message}. Use Download PDF or Print Now above.</div>`;
    }
  }

  function selectForm(form) {
    activeForm = form;
    previewHeading.textContent = `${form.icon} ${form.title}`;
    document.querySelectorAll(".form-card").forEach((c) => {
      c.classList.toggle("active", c.dataset.formId === form.id);
    });
    renderPdfPages(form);
  }

  async function printPdfPath(path, title) {
    try {
      const res = await fetch(path);
      if (!res.ok) throw new Error(`Could not load ${path}`);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);

      const iframe = document.createElement("iframe");
      iframe.style.position = "fixed";
      iframe.style.width = "0";
      iframe.style.height = "0";
      iframe.style.border = "0";
      iframe.src = blobUrl;
      document.body.appendChild(iframe);

      iframe.onload = () => {
        setTimeout(() => {
          try {
            iframe.contentWindow.focus();
            iframe.contentWindow.print();
          } catch {
            window.open(blobUrl, "_blank");
          }
          setTimeout(() => {
            iframe.remove();
            URL.revokeObjectURL(blobUrl);
          }, 60000);
        }, 300);
      };
      Astro.showToast(`Opening print dialog for ${title}...`);
    } catch (err) {
      console.error(err);
      window.open(path, "_blank");
    }
  }

  function downloadPdfPath(path, filename) {
    const a = document.createElement("a");
    a.href = path;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    Astro.showToast(`Downloading ${filename}...`);
  }

  // Build form cards
  listEl.innerHTML = "";
  FORMS.forEach((form) => {
    const card = document.createElement("div");
    card.className = "form-card";
    card.dataset.formId = form.id;
    card.style.cursor = "pointer";
    card.innerHTML = `
      <div class="form-card-top">
        <span class="form-icon">${form.icon}</span>
        <div>
          <strong>${form.title}</strong>
          <div class="helper-text">${form.subtitle}</div>
        </div>
      </div>
      <div class="form-card-btns">
        <button class="btn alt btn-sm" data-act="preview">👁️ Preview</button>
        <button class="btn btn-sm" data-act="print">🖨️ Print</button>
        <button class="btn alt btn-sm" data-act="download">⬇️ Save</button>
      </div>
    `;

    card.addEventListener("click", (e) => {
      if (e.target.closest("button")) return;
      selectForm(form);
    });
    card.querySelector('[data-act="preview"]').addEventListener("click", () => selectForm(form));
    card.querySelector('[data-act="print"]').addEventListener("click", () => {
      selectForm(form);
      printPdfPath(form.path, form.title);
    });
    card.querySelector('[data-act="download"]').addEventListener("click", () =>
      downloadPdfPath(form.path, form.filename)
    );

    listEl.appendChild(card);
  });

  btnActivePrint.addEventListener("click", () => printPdfPath(activeForm.path, activeForm.title));
  btnActiveDownload.addEventListener("click", () =>
    downloadPdfPath(activeForm.path, activeForm.filename)
  );

  // Render default form once pdfjsLib is ready
  window.addEventListener("load", () => selectForm(FORMS[0]));
})();
