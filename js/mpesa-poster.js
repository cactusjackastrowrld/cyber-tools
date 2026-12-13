(() => {
  const selProvider = document.getElementById("mpesaProvider");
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

  const PROVIDERS = {
    mpesa: {
      name: "M-PESA",
      headerMain: "LIPA NA M-PESA",
      agentTitle: "M-PESA AGENT",
      sendTitle: "M-PESA SEND MONEY",
      primary: "#00A651",
      accent: "#E30613",
      darkText: "#007A3D",
      defaultPaybill: "",
      defaultType: "till",
    },
    airtel: {
      name: "AIRTEL MONEY",
      headerMain: "AIRTEL MONEY",
      agentTitle: "AIRTEL MONEY AGENT",
      sendTitle: "AIRTEL SEND MONEY",
      primary: "#E40000",
      accent: "#111827",
      darkText: "#C00000",
      defaultPaybill: "",
      defaultType: "till",
    },
    equity: {
      name: "EQUITY BANK",
      headerMain: "EQUITY BANK",
      agentTitle: "EQUITY AGENT",
      sendTitle: "EQUITY PAY",
      primary: "#8B2332",
      accent: "#D4AF37",
      darkText: "#721A27",
      defaultPaybill: "247247",
      defaultType: "paybill",
    },
    kcb: {
      name: "KCB BANK",
      headerMain: "KCB BANK",
      agentTitle: "KCB MTAANI AGENT",
      sendTitle: "KCB M-PESA",
      primary: "#00853E",
      accent: "#002D56",
      darkText: "#006930",
      defaultPaybill: "522522",
      defaultType: "paybill",
    },
    coop: {
      name: "CO-OP BANK",
      headerMain: "CO-OP BANK",
      agentTitle: "CO-OP KWA JIRANI",
      sendTitle: "MCO-OP CASH",
      primary: "#006837",
      accent: "#8CC63F",
      darkText: "#00522B",
      defaultPaybill: "400200",
      defaultType: "paybill",
    },
    ncba: {
      name: "NCBA BANK",
      headerMain: "NCBA BANK",
      agentTitle: "NCBA AGENT",
      sendTitle: "NCBA PAY",
      primary: "#0033A0",
      accent: "#00A9E0",
      darkText: "#00267A",
      defaultPaybill: "880100",
      defaultType: "paybill",
    },
    absa: {
      name: "ABSA BANK",
      headerMain: "ABSA BANK",
      agentTitle: "ABSA AGENT",
      sendTitle: "ABSA PAY",
      primary: "#AF144B",
      accent: "#FF5A00",
      darkText: "#8E0E3B",
      defaultPaybill: "303030",
      defaultType: "paybill",
    },
    family: {
      name: "FAMILY BANK",
      headerMain: "FAMILY BANK",
      agentTitle: "PESA PAP AGENT",
      sendTitle: "FAMILY PAY",
      primary: "#00529B",
      accent: "#FFC72C",
      darkText: "#003D75",
      defaultPaybill: "222111",
      defaultType: "paybill",
    },
    im: {
      name: "I&M BANK",
      headerMain: "I&M BANK",
      agentTitle: "I&M AGENT",
      sendTitle: "I&M PAY",
      primary: "#002F6C",
      accent: "#C5A059",
      darkText: "#002250",
      defaultPaybill: "542542",
      defaultType: "paybill",
    },
    dtb: {
      name: "DTB BANK",
      headerMain: "DTB BANK",
      agentTitle: "DTB AGENT",
      sendTitle: "DTB PAY",
      primary: "#7A1C3E",
      accent: "#D4A017",
      darkText: "#5E142F",
      defaultPaybill: "516600",
      defaultType: "paybill",
    },
    stanbic: {
      name: "STANBIC BANK",
      headerMain: "STANBIC BANK",
      agentTitle: "STANBIC AGENT",
      sendTitle: "STANBIC PAY",
      primary: "#0033A1",
      accent: "#00A1E0",
      darkText: "#002475",
      defaultPaybill: "600100",
      defaultType: "paybill",
    },
    stanchart: {
      name: "STANDARD CHARTERED",
      headerMain: "STANDARD CHARTERED",
      agentTitle: "SCB AGENT",
      sendTitle: "SCB PAY",
      primary: "#007A33",
      accent: "#00529B",
      darkText: "#005C26",
      defaultPaybill: "329329",
      defaultType: "paybill",
    },
  };

  function getPalette() {
    const prov = PROVIDERS[selProvider.value] || PROVIDERS.mpesa;
    if (selTheme.value === "bw_print") {
      return {
        prov,
        bg: "#ffffff",
        header: "#000000",
        accent: "#555555",
        headerText: "#ffffff",
        badgeBg: "#ffffff",
        badgeText: "#000000",
        titleColor: "#000000",
        nameCardBg: "#f3f4f6",
        boxBg: "#ffffff",
        boxBorder: "#000000",
        boxText: "#000000",
        labelText: "#000000",
        subText: "#333333",
        footerBg: "#000000",
        footerText: "#ffffff",
      };
    }
    const isDark = selTheme.value === "dark_brand";
    return {
      prov,
      bg: isDark ? "#0c1218" : "#ffffff",
      header: prov.primary,
      accent: prov.accent,
      headerText: "#ffffff",
      badgeBg: "#ffffff",
      badgeText: prov.darkText,
      titleColor: isDark ? "#ffffff" : prov.primary,
      nameCardBg: isDark ? "#15202b" : "#f3f7f4",
      boxBg: isDark ? "#15202b" : "#ffffff",
      boxBorder: prov.primary,
      boxText: isDark ? "#ffffff" : "#0f172a",
      labelText: isDark ? "#e2e8f0" : "#111827",
      subText: isDark ? "#94a3b8" : "#374151",
      footerBg: prov.primary,
      footerText: "#ffffff",
    };
  }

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
    } else if (t === "pochi") {
      inpPrimaryLabel.textContent = "Pochi La Biashara Phone No.";
      inpPrimary.placeholder = "e.g. 0712 345 678";
      secondaryWrap.classList.add("hidden");
    } else {
      inpPrimaryLabel.textContent = "Send Money Phone Number";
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
    const boxW = Math.min(boxH * 0.86, Math.max(46, rawW));
    const totalW = count * boxW + (count - 1) * gap;
    let startX = centerX - totalW / 2;

    const fontSize = Math.min(boxH * 0.68, boxW * 0.82);
    ctx.font = `900 ${Math.round(fontSize)}px "Outfit", Arial, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    for (const ch of chars) {
      if (ch === " ") {
        startX += boxW * 0.45 + gap;
        continue;
      }
      roundRect(ctx, startX, topY, boxW, boxH, 18);
      ctx.fillStyle = theme.boxBg;
      ctx.fill();
      ctx.lineWidth = 8;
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
    const theme = getPalette();
    const prov = theme.prov;
    const type = selType.value;
    const bizName = (inpBizName.value || "ASTRO WORLD CYBER").trim().toUpperCase();
    const primary = (inpPrimary.value || (type === "send" || type === "pochi" ? "0712 345 678" : "5428910")).trim();
    const secondary = (inpSecondary.value || "ACCOUNT").trim();
    const note = (inpNote.value || "Safe · Fast · Instant Payment").trim();

    // Full-page background & bold edge-to-edge border (minimal 16px print margin)
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, W, H);

    const pad = 16;
    const innerW = W - pad * 2;
    roundRect(ctx, pad, pad, innerW, H - pad * 2, 24);
    ctx.lineWidth = 14;
    ctx.strokeStyle = theme.header;
    ctx.stroke();

    // Tall, high-impact Header Banner
    const headerH = isLandscape ? 300 : 410;
    ctx.save();
    roundRect(ctx, pad, pad, innerW, headerH, 24);
    ctx.clip();
    ctx.fillStyle = theme.header;
    ctx.fillRect(pad, pad, innerW, headerH);
    ctx.fillStyle = theme.accent;
    ctx.fillRect(pad, pad + headerH - 26, innerW, 26);
    ctx.restore();

    const headerTitle =
      type === "agent"
        ? prov.agentTitle
        : type === "send"
        ? prov.sendTitle
        : prov.headerMain;

    const subBadge =
      type === "till"
        ? "BUY GOODS AND SERVICES"
        : type === "paybill"
        ? "PAYBILL"
        : type === "agent"
        ? "DEPOSIT · WITHDRAW · REGISTER"
        : type === "pochi"
        ? "POCHI LA BIASHARA"
        : "SEND MONEY";

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = theme.headerText;

    // Fit big header title cleanly
    let hFont = isLandscape ? 116 : 108;
    ctx.font = `900 ${hFont}px "Bungee", Impact, Arial, sans-serif`;
    while (ctx.measureText(headerTitle).width > innerW - 80 && hFont > 52) {
      hFont -= 4;
      ctx.font = `900 ${hFont}px "Bungee", Impact, Arial, sans-serif`;
    }
    ctx.fillText(headerTitle, W / 2, pad + headerH * 0.34);

    // HUGE, HIGH-CONTRAST WHITE SUB-BADGE (crystal clear from across the shop!)
    const badgeW = innerW - 90;
    const badgeH = isLandscape ? 88 : 104;
    const badgeY = pad + headerH * 0.56;
    roundRect(ctx, W / 2 - badgeW / 2, badgeY, badgeW, badgeH, 22);
    ctx.fillStyle = theme.badgeBg;
    ctx.fill();

    let bFont = isLandscape ? 54 : 56;
    ctx.font = `900 ${bFont}px "Outfit", Arial, sans-serif`;
    while (ctx.measureText(subBadge).width > badgeW - 48 && bFont > 32) {
      bFont -= 2;
      ctx.font = `900 ${bFont}px "Outfit", Arial, sans-serif`;
    }
    ctx.fillStyle = theme.badgeText;
    ctx.fillText(subBadge, W / 2, badgeY + badgeH / 2 + 2);

    // Body area fills 100% of space between header and footer
    const footerH = isLandscape ? 130 : 160;
    const bodyTop = pad + headerH + 24;
    const bodyBottom = H - pad - footerH - 24;
    const bodyH = bodyBottom - bodyTop;
    const hasSecondary = type === "paybill" || type === "agent";

    const primaryHeading =
      type === "till"
        ? "TILL NUMBER"
        : type === "paybill"
        ? "BUSINESS NUMBER"
        : type === "agent"
        ? "AGENT NUMBER"
        : type === "pochi"
        ? "POCHI PHONE NUMBER"
        : "PHONE NUMBER";

    const secondaryHeading = type === "agent" ? "STORE NUMBER" : "ACCOUNT NUMBER";

    if (!hasSecondary) {
      // Single prominent number (Till or Send Money) — enlarged to fill full A4 height
      const boxH = isLandscape ? 230 : 275;
      const nameCardH = isLandscape ? 200 : 275;
      const blockGap = isLandscape ? 55 : 90;
      const totalStack = 68 + boxH + blockGap + nameCardH;
      let y = bodyTop + Math.max(0, (bodyH - totalStack) / 2);

      ctx.fillStyle = theme.labelText;
      ctx.font = `900 ${isLandscape ? 54 : 62}px "Outfit", Arial, sans-serif`;
      ctx.fillText(primaryHeading, W / 2, y + 26);
      y += 74;

      drawDigitBoxes(ctx, primary, W / 2, y, innerW - 70, boxH, theme);
      y += boxH + blockGap;

      // Highlighted Business / Recipient Name Card
      const cardW = innerW - 80;
      roundRect(ctx, W / 2 - cardW / 2, y, cardW, nameCardH, 26);
      ctx.fillStyle = theme.nameCardBg;
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = theme.header;
      ctx.stroke();

      ctx.fillStyle = theme.subText;
      ctx.font = `800 ${isLandscape ? 34 : 38}px "Outfit", Arial, sans-serif`;
      ctx.fillText(type === "send" ? "RECIPIENT NAME" : "BUSINESS NAME", W / 2, y + nameCardH * 0.27);

      let nameFont = isLandscape ? 92 : 96;
      ctx.font = `900 ${nameFont}px "Bungee", "Outfit", Arial, sans-serif`;
      while (ctx.measureText(bizName).width > cardW - 64 && nameFont > 38) {
        nameFont -= 4;
        ctx.font = `900 ${nameFont}px "Bungee", "Outfit", Arial, sans-serif`;
      }
      ctx.fillStyle = theme.titleColor;
      ctx.fillText(bizName, W / 2, y + nameCardH * 0.68);
    } else {
      // Two numbers (Paybill + Account OR Agent + Store) — evenly fills full A4 height
      const boxH1 = isLandscape ? 165 : 210;
      const boxH2 = isLandscape ? 150 : 190;
      const nameCardH = isLandscape ? 145 : 205;
      const gap1 = isLandscape ? 36 : 58;
      const gap2 = isLandscape ? 36 : 58;
      const totalStack = 56 + boxH1 + gap1 + 56 + boxH2 + gap2 + nameCardH;
      let y = bodyTop + Math.max(0, (bodyH - totalStack) / 2);

      // 1. Primary Number
      ctx.fillStyle = theme.labelText;
      ctx.font = `900 ${isLandscape ? 46 : 54}px "Outfit", Arial, sans-serif`;
      ctx.fillText(primaryHeading, W / 2, y + 22);
      y += 58;
      drawDigitBoxes(ctx, primary, W / 2, y, innerW - 70, boxH1, theme);
      y += boxH1 + gap1;

      // 2. Secondary Number / Account
      ctx.fillStyle = theme.labelText;
      ctx.font = `900 ${isLandscape ? 46 : 54}px "Outfit", Arial, sans-serif`;
      ctx.fillText(secondaryHeading, W / 2, y + 22);
      y += 58;

      if (/^[0-9\s]+$/.test(secondary) && secondary.length <= 12) {
        drawDigitBoxes(ctx, secondary, W / 2, y, innerW - 70, boxH2, theme);
      } else {
        const rw = innerW - 90;
        roundRect(ctx, W / 2 - rw / 2, y, rw, boxH2, 22);
        ctx.fillStyle = theme.boxBg;
        ctx.fill();
        ctx.lineWidth = 8;
        ctx.strokeStyle = theme.boxBorder;
        ctx.stroke();

        let fz = 84;
        ctx.font = `900 ${fz}px "Outfit", Arial, sans-serif`;
        while (ctx.measureText(secondary.toUpperCase()).width > rw - 64 && fz > 34) {
          fz -= 3;
          ctx.font = `900 ${fz}px "Outfit", Arial, sans-serif`;
        }
        ctx.fillStyle = theme.boxText;
        ctx.fillText(secondary.toUpperCase(), W / 2, y + boxH2 / 2 + 2);
      }
      y += boxH2 + gap2;

      // 3. Business Name Card
      const cardW = innerW - 80;
      roundRect(ctx, W / 2 - cardW / 2, y, cardW, nameCardH, 24);
      ctx.fillStyle = theme.nameCardBg;
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = theme.header;
      ctx.stroke();

      let nameFont = isLandscape ? 78 : 82;
      ctx.font = `900 ${nameFont}px "Bungee", "Outfit", Arial, sans-serif`;
      while (ctx.measureText(bizName).width > cardW - 60 && nameFont > 34) {
        nameFont -= 4;
        ctx.font = `900 ${nameFont}px "Bungee", "Outfit", Arial, sans-serif`;
      }
      ctx.fillStyle = theme.titleColor;
      ctx.fillText(bizName, W / 2, y + nameCardH / 2 + 2);
    }

    // Full-width Bottom Footer Bar
    ctx.save();
    roundRect(ctx, pad, H - pad - footerH, innerW, footerH, 24);
    ctx.clip();
    ctx.fillStyle = theme.footerBg;
    ctx.fillRect(pad, H - pad - footerH, innerW, footerH);
    ctx.restore();

    ctx.fillStyle = theme.footerText;
    ctx.font = `800 ${isLandscape ? 42 : 46}px "Outfit", Arial, sans-serif`;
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
      const pageW = 841.89;
      const pageH = 595.28;
      const page = pdfDoc.addPage([pageW, pageH]);
      const margin = 12;
      const gap = 14;
      const slotW = (pageW - margin * 2 - gap) / 2;
      const slotH = pageH - margin * 2;
      page.drawImage(img, { x: margin, y: margin, width: slotW, height: slotH });
      page.drawImage(img, { x: margin + slotW + gap, y: margin, width: slotW, height: slotH });
      page.drawLine({
        start: { x: pageW / 2, y: 8 },
        end: { x: pageW / 2, y: pageH - 8 },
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
    const fname = `${selProvider.value}_${selType.value}_poster.pdf`;
    Astro.downloadBlob(new Blob([pdfBytes], { type: "application/pdf" }), fname);
    Astro.showToast(`Downloaded ${fname}!`);
  }

  function exportMpesaPng() {
    canvas.toBlob((blob) => {
      Astro.downloadBlob(blob, `${selProvider.value}_${selType.value}_poster.png`);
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
    win.document.write(`<!DOCTYPE html><html><head><title>Print Payment Poster</title>
      <style>
        @page { size: A4 ${isLand ? "landscape" : "portrait"}; margin: 0; }
        body { margin: 0; display: flex; justify-content: center; align-items: center; height: 100vh; gap: 4mm; padding: ${twoUp ? "4mm" : "0"}; box-sizing: border-box; }
        img { width: ${twoUp ? "49%" : "100%"}; height: 100%; object-fit: contain; }
      </style></head><body>
      <img src="${dataUrl}" />${twoUp ? `<img src="${dataUrl}" />` : ""}
      <script>window.onload=()=>{window.print();}<\/script></body></html>`);
    win.document.close();
  }

  // When switching Provider/Bank, auto-apply its official Paybill if it's a bank
  selProvider.addEventListener("change", () => {
    const prov = PROVIDERS[selProvider.value] || PROVIDERS.mpesa;
    if (prov.defaultPaybill) {
      selType.value = "paybill";
      inpPrimary.value = prov.defaultPaybill;
    } else if (selProvider.value === "mpesa" || selProvider.value === "airtel") {
      selType.value = prov.defaultType;
      if (["247247", "522522", "400200", "880100", "303030", "222111", "542542", "516600", "600100", "329329"].includes(inpPrimary.value.trim())) {
        inpPrimary.value = "5428910";
      }
    }
    updateFieldLabels();
    drawPoster();
  });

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

  updateFieldLabels();
  drawPoster();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(drawPoster);
  }
})();
