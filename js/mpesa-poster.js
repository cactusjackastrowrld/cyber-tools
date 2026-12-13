(() => {
  const selType = document.getElementById("mpesaType");
  const selTheme = document.getElementById("mpesaTheme");
  const selLayout = document.getElementById("mpesaLayout");
  const inpBizName = document.getElementById("mpesaBizName");
  const inpPrimaryLabel = document.getElementById("mpesaPrimaryLabel");
  const inpPrimary = document.getElementById("mpesaPrimary");
  const secondaryWrap = document.getElementById("mpesaSecondaryWrap");
  const inpSecondaryLabel = document.getElementById("mpesaSecondaryLabel");
  const inpSecondary = document.getElementById("mpesaSecondary");
  const inpNote = document.getElementById("mpesaNote");
  const canvas = document.getElementById("mpesaCanvas");
  const btnPdf = document.getElementById("btnMpesaPdf");
  const btnPng = document.getElementById("btnMpesaPng");
  const btnPrint = document.getElementById("btnMpesaPrint");

  const THEMES = {
    classic: {
      bg: "#ffffff",
      header: "#00A651",
      headerAccent: "#E30613",
      headerText: "#ffffff",
      badgeBg: "#008741",
      titleColor: "#00A651",
      boxBg: "#ffffff",
      boxBorder: "#00A651",
      boxText: "#111827",
      labelText: "#1f2937",
      subText: "#4b5563",
      footerBg: "#00A651",
      footerText: "#ffffff",
    },
    bold_red: {
      bg: "#ffffff",
      header: "#E30613",
      headerAccent: "#00A651",
      headerText: "#ffffff",
      badgeBg: "#b8040f",
      titleColor: "#00A651",
      boxBg: "#fff5f5",
      boxBorder: "#E30613",
      boxText: "#111827",
      labelText: "#111827",
      subText: "#4b5563",
      footerBg: "#00A651",
      footerText: "#ffffff",
    },
    dark_green: {
      bg: "#0b141a",
      header: "#00A651",
      headerAccent: "#39ff88",
      headerText: "#ffffff",
      badgeBg: "#056e38",
      titleColor: "#39ff88",
      boxBg: "#111f28",
      boxBorder: "#00A651",
      boxText: "#ffffff",
      labelText: "#d1fae5",
      subText: "#94a3b8",
      footerBg: "#00A651",
      footerText: "#ffffff",
    },
  };

  function updateFieldLabels() {
    const t = selType.value;
    if (t === "till") {
      inpPrimaryLabel.textContent = "Till Number";
      inpPrimary.placeholder = "e.g. 5428910";
      secondaryWrap.classList.add("hidden");
    } else if (t === "paybill") {
      inpPrimaryLabel.textContent = "Business / Paybill No.";
      inpPrimary.placeholder = "e.g. 247247";
      inpSecondaryLabel.textContent = "Account Number";
      inpSecondary.placeholder = "e.g. 0712345678 or SHOP";
      secondaryWrap.classList.remove("hidden");
    } else if (t === "agent") {
      inpPrimaryLabel.textContent = "Agent Number";
      inpPrimary.placeholder = "e.g. 123456";
      inpSecondaryLabel.textContent = "Store Number";
      inpSecondary.placeholder = "e.g. 654321";
      secondaryWrap.classList.remove("hidden");
    } else {
      inpPrimaryLabel.textContent = "Phone Number (Send Money / Pochi)";
      inpPrimary.placeholder = "e.g. 0712 345 678";
      secondaryWrap.classList.add("hidden");
    }
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawDigitBoxes(ctx, text, centerX, topY, maxWidth, boxH, theme) {
    const clean = (text || "000000").trim();
    const chars = clean.split("");
    const count = Math.max(1, chars.length);
    const gap = count > 10 ? 8 : 14;
    const rawW = (maxWidth - gap * (count - 1)) / count;
    const boxW = Math.min(boxH * 0.88, Math.max(38, rawW));
    const totalW = count * boxW + (count - 1) * gap;
    let startX = centerX - totalW / 2;

    const fontSize = Math.min(boxH * 0.64, boxW * 0.78);
    ctx.font = `900 ${Math.round(fontSize)}px "Outfit", Arial, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    for (const ch of chars) {
      if (ch === " ") {
        startX += boxW * 0.55 + gap;
        continue;
      }
      roundRect(ctx, startX, topY, boxW, boxH, 16);
      ctx.fillStyle = theme.boxBg;
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = theme.boxBorder;
      ctx.stroke();

      ctx.fillStyle = theme.boxText;
      ctx.fillText(ch, startX + boxW / 2, topY + boxH / 2 + 2);
      startX += boxW + gap;
    }
  }

  function drawPoster() {
    const isLandscape = selLayout.value === "a4_landscape";
    const W = isLandscape ? 1754 : 1240;
    const H = isLandscape ? 1240 : 1754;
    canvas.width = W;
    canvas.height = H;

    const ctx = canvas.getContext("2d");
    const theme = THEMES[selTheme.value] || THEMES.classic;
    const type = selType.value;
    const bizName = (inpBizName.value || "ASTRO WORLD CYBER").trim().toUpperCase();
    const primary = (inpPrimary.value || (type === "send" ? "0712 345 678" : "5428910")).trim();
    const secondary = (inpSecondary.value || "ACCOUNT").trim();
    const note = (inpNote.value || "Safe · Fast · Instant Payment").trim();

    // Background & outer frame
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, W, H);

    const pad = 42;
    roundRect(ctx, pad, pad, W - pad * 2, H - pad * 2, 34);
    ctx.lineWidth = 14;
    ctx.strokeStyle = theme.header;
    ctx.stroke();

    // Top Header Banner
    const headerH = isLandscape ? 250 : 340;
    ctx.save();
    roundRect(ctx, pad, pad, W - pad * 2, headerH, 34);
    ctx.clip();
    ctx.fillStyle = theme.header;
    ctx.fillRect(pad, pad, W - pad * 2, headerH);
    // Accent stripe at bottom of header
    ctx.fillStyle = theme.headerAccent;
    ctx.fillRect(pad, pad + headerH - 22, W - pad * 2, 22);
    ctx.restore();

    const headerTitle =
      type === "agent"
        ? "M-PESA AGENT"
        : type === "send"
        ? "M-PESA SEND MONEY"
        : "LIPA NA M-PESA";

    const subBadge =
      type === "till"
        ? "BUY GOODS AND SERVICES"
        : type === "paybill"
        ? "PAYBILL"
        : type === "agent"
        ? "DEPOSIT · WITHDRAW · REGISTER"
        : "POCHI LA BIASHARA / SEND MONEY";

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = theme.headerText;
    ctx.font = `900 ${isLandscape ? 102 : 96}px "Bungee", Impact, Arial, sans-serif`;
    ctx.fillText(headerTitle, W / 2, pad + headerH * 0.38);

    // Sub-badge pill
    const badgeW = Math.min(W - 220, 760);
    const badgeH = 68;
    roundRect(ctx, W / 2 - badgeW / 2, pad + headerH * 0.62, badgeW, badgeH, 34);
    ctx.fillStyle = theme.badgeBg;
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = `800 ${isLandscape ? 34 : 34}px "Outfit", Arial, sans-serif`;
    ctx.fillText(subBadge, W / 2, pad + headerH * 0.62 + badgeH / 2 + 2);

    // Body area
    const bodyTop = pad + headerH + 55;
    const footerH = isLandscape ? 130 : 165;
    const bodyBottom = H - pad - footerH - 30;
    const bodyCenterY = (bodyTop + bodyBottom) / 2;

    const hasSecondary = type === "paybill" || type === "agent";
    const primaryHeading =
      type === "till"
        ? "TILL NUMBER"
        : type === "paybill"
        ? "BUSINESS NUMBER"
        : type === "agent"
        ? "AGENT NUMBER"
        : "PHONE NUMBER";

    const secondaryHeading = type === "agent" ? "STORE NUMBER" : "ACCOUNT NUMBER";

    if (!hasSecondary) {
      // Single prominent number (Till or Send Money)
      const labelY = bodyTop + (isLandscape ? 55 : 120);
      ctx.fillStyle = theme.labelText;
      ctx.font = `800 ${isLandscape ? 46 : 52}px "Outfit", Arial, sans-serif`;
      ctx.fillText(primaryHeading, W / 2, labelY);

      const boxH = isLandscape ? 185 : 195;
      drawDigitBoxes(ctx, primary, W / 2, labelY + 48, W - 200, boxH, theme);

      // Business / Recipient Name
      const nameY = labelY + 48 + boxH + (isLandscape ? 110 : 175);
      ctx.fillStyle = theme.subText;
      ctx.font = `700 32px "Outfit", Arial, sans-serif`;
      ctx.fillText(type === "send" ? "RECIPIENT NAME" : "BUSINESS NAME", W / 2, nameY - 62);

      // Fit business name cleanly
      let nameFont = isLandscape ? 78 : 74;
      ctx.font = `900 ${nameFont}px "Outfit", Arial, sans-serif`;
      while (ctx.measureText(bizName).width > W - 200 && nameFont > 36) {
        nameFont -= 4;
        ctx.font = `900 ${nameFont}px "Outfit", Arial, sans-serif`;
      }
      ctx.fillStyle = theme.titleColor;
      ctx.fillText(bizName, W / 2, nameY);
    } else {
      // Two numbers (Paybill + Account OR Agent + Store)
      const y1 = bodyTop + (isLandscape ? 30 : 70);
      ctx.fillStyle = theme.labelText;
      ctx.font = `800 ${isLandscape ? 40 : 46}px "Outfit", Arial, sans-serif`;
      ctx.fillText(primaryHeading, W / 2, y1);

      const boxH1 = isLandscape ? 145 : 165;
      drawDigitBoxes(ctx, primary, W / 2, y1 + 40, W - 200, boxH1, theme);

      const y2 = y1 + 40 + boxH1 + (isLandscape ? 65 : 105);
      ctx.fillStyle = theme.labelText;
      ctx.font = `800 ${isLandscape ? 40 : 46}px "Outfit", Arial, sans-serif`;
      ctx.fillText(secondaryHeading, W / 2, y2);

      const boxH2 = isLandscape ? 130 : 145;
      if (/^[0-9\s]+$/.test(secondary) && secondary.length <= 12) {
        drawDigitBoxes(ctx, secondary, W / 2, y2 + 40, W - 200, boxH2, theme);
      } else {
        // Wide rounded box for text account name
        const rw = W - 240;
        roundRect(ctx, W / 2 - rw / 2, y2 + 40, rw, boxH2, 20);
        ctx.fillStyle = theme.boxBg;
        ctx.fill();
        ctx.lineWidth = 6;
        ctx.strokeStyle = theme.boxBorder;
        ctx.stroke();

        let fz = 66;
        ctx.font = `900 ${fz}px "Outfit", Arial, sans-serif`;
        while (ctx.measureText(secondary.toUpperCase()).width > rw - 60 && fz > 30) {
          fz -= 3;
          ctx.font = `900 ${fz}px "Outfit", Arial, sans-serif`;
        }
        ctx.fillStyle = theme.boxText;
        ctx.fillText(secondary.toUpperCase(), W / 2, y2 + 40 + boxH2 / 2 + 2);
      }

      const nameY = y2 + 40 + boxH2 + (isLandscape ? 85 : 135);
      let nameFont = isLandscape ? 66 : 64;
      ctx.font = `900 ${nameFont}px "Outfit", Arial, sans-serif`;
      while (ctx.measureText(bizName).width > W - 200 && nameFont > 34) {
        nameFont -= 4;
        ctx.font = `900 ${nameFont}px "Outfit", Arial, sans-serif`;
      }
      ctx.fillStyle = theme.titleColor;
      ctx.fillText(bizName, W / 2, Math.min(nameY, bodyBottom - 20));
    }

    // Bottom Footer Bar
    ctx.save();
    roundRect(ctx, pad, H - pad - footerH, W - pad * 2, footerH, 34);
    ctx.clip();
    ctx.fillStyle = theme.footerBg;
    ctx.fillRect(pad, H - pad - footerH, W - pad * 2, footerH);
    ctx.restore();

    ctx.fillStyle = theme.footerText;
    ctx.font = `700 ${isLandscape ? 36 : 38}px "Outfit", Arial, sans-serif`;
    ctx.fillText(note, W / 2, H - pad - footerH / 2 + 2);
  }

  async function exportMpesaPdf() {
    if (typeof PDFLib === "undefined") {
      Astro.showToast("PDF library not loaded yet.");
      return;
    }
    const blob = await new Promise((res) => canvas.toBlob(res, "image/jpeg", 0.94));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const pdfDoc = await PDFLib.PDFDocument.create();
    const img = await pdfDoc.embedJpg(bytes);

    const layout = selLayout.value;
    if (layout === "a5_2up") {
      // 2 stickers side-by-side on A4 Landscape
      const pageW = 841.89;
      const pageH = 595.28;
      const page = pdfDoc.addPage([pageW, pageH]);
      const margin = 18;
      const gap = 16;
      const slotW = (pageW - margin * 2 - gap) / 2;
      const slotH = pageH - margin * 2;
      page.drawImage(img, { x: margin, y: margin, width: slotW, height: slotH });
      page.drawImage(img, { x: margin + slotW + gap, y: margin, width: slotW, height: slotH });
      // Center cut line
      page.drawLine({
        start: { x: pageW / 2, y: 10 },
        end: { x: pageW / 2, y: pageH - 10 },
        thickness: 0.7,
        dashArray: [5, 4],
        color: PDFLib.rgb(0.55, 0.55, 0.55),
      });
    } else if (layout === "a4_landscape") {
      const page = pdfDoc.addPage([841.89, 595.28]);
      page.drawImage(img, { x: 0, y: 0, width: 841.89, height: 595.28 });
    } else {
      const page = pdfDoc.addPage([595.28, 841.89]);
      page.drawImage(img, { x: 0, y: 0, width: 595.28, height: 841.89 });
    }

    const pdfBytes = await pdfDoc.save();
    const fname = `mpesa_${selType.value}_poster.pdf`;
    Astro.downloadBlob(new Blob([pdfBytes], { type: "application/pdf" }), fname);
    Astro.showToast(`Downloaded ${fname}!`);
  }

  function exportMpesaPng() {
    canvas.toBlob((blob) => {
      Astro.downloadBlob(blob, `mpesa_${selType.value}_poster.png`);
      Astro.showToast("Downloaded PNG poster!");
    }, "image/png");
  }

  function printMpesa() {
    const dataUrl = canvas.toDataURL("image/png");
    const win = window.open("", "_blank");
    if (!win) {
      Astro.showToast("Please allow pop-ups to print directly, or use Download PDF.");
      return;
    }
    const isLand = selLayout.value === "a4_landscape" || selLayout.value === "a5_2up";
    const twoUp = selLayout.value === "a5_2up";
    win.document.write(`<!DOCTYPE html><html><head><title>Print M-Pesa Poster</title>
      <style>
        @page { size: A4 ${isLand ? "landscape" : "portrait"}; margin: 0; }
        body { margin: 0; display: flex; justify-content: center; align-items: center; height: 100vh; gap: 6mm; padding: ${twoUp ? "6mm" : "0"}; box-sizing: border-box; }
        img { max-width: ${twoUp ? "49%" : "100%"}; max-height: 100%; object-fit: contain; }
      </style></head><body>
      <img src="${dataUrl}" />${twoUp ? `<img src="${dataUrl}" />` : ""}
      <script>window.onload=()=>{window.print();}<\/script></body></html>`);
    win.document.close();
  }

  [selType, selTheme, selLayout, inpBizName, inpPrimary, inpSecondary, inpNote].forEach((el) => {
    el.addEventListener("input", () => {
      updateFieldLabels();
      drawPoster();
    });
    el.addEventListener("change", () => {
      updateFieldLabels();
      drawPoster();
    });
  });

  btnPdf.addEventListener("click", exportMpesaPdf);
  btnPng.addEventListener("click", exportMpesaPng);
  btnPrint.addEventListener("click", printMpesa);

  // Initial render once fonts settle
  updateFieldLabels();
  drawPoster();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(drawPoster);
  }
})();
