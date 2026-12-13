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
  const previewFrame = document.getElementById("formPreviewFrame");
  const previewHeading = document.getElementById("formPreviewHeading");
  const btnActivePrint = document.getElementById("btnFormActivePrint");
  const btnActiveDownload = document.getElementById("btnFormActiveDownload");

  let activeForm = FORMS[0];

  function selectForm(form) {
    activeForm = form;
    previewHeading.textContent = `${form.icon} ${form.title}`;
    previewFrame.src = form.path;
    document.querySelectorAll(".form-card").forEach((c) => {
      c.classList.toggle("active", c.dataset.formId === form.id);
    });
  }

  async function printPdfPath(path, title) {
    try {
      const res = await fetch(path);
      if (!res.ok) throw new Error(`Could not load ${path}`);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);

      // Print cleanly via hidden iframe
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

  // Default preview
  selectForm(FORMS[0]);
})();
