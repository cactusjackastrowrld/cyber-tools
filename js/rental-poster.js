(() => {
  const selTheme = document.getElementById("rentTheme");
  const selLayout = document.getElementById("rentLayout");
  const inpHeadline = document.getElementById("rentHeadline");
  const inpPrice = document.getElementById("rentPrice");
  const inpLocation = document.getElementById("rentLocation");
  const inpPhone = document.getElementById("rentPhone");
  const inpOwner = document.getElementById("rentOwner");
  const roomChecks = document.querySelectorAll('input[name="rentRoom"]');
  const amenChecks = document.querySelectorAll('input[name="rentAmen"]');
  const canvas = document.getElementById("rentCanvas");
  const btnPdf = document.getElementById("btnRentPdf");
  const btnPng = document.getElementById("btnRentPng");
  const btnPrint = document.getElementById("btnRentPrint");

  const THEMES = {
    street_yellow: {
      bg: "#FFE600",
      card: "#ffffff",
      headerBg: "#111111",
      headerText: "#FFE600",
      accent: "#E30613",
      accentText: "#ffffff",
      pillBg: "#111111",
      pillText: "#FFE600",
      bodyText: "#111111",
      border: "#111111",
      ctaBg: "#111111",
      ctaText: "#ffffff",
      ctaPhone: "#FFE600",
    },
    urgent_red: {
      bg: "#ffffff",
      card: "#fff5f5",
      headerBg: "#D90429",
      headerText: "#ffffff",
      accent: "#111827",
      accentText: "#FFE600",
      pillBg: "#D90429",
      pillText: "#ffffff",
      bodyText: "#111827",
      border: "#D90429",
      ctaBg: "#D90429",
      ctaText: "#ffffff",
      ctaPhone: "#FFE600",
    },
    royal_blue: {
      bg: "#0B1F4B",
      card: "#132D66",
      headerBg: "#F5B700",
      headerText: "#0B1F4B",
      accent: "#F5B700",
      accentText: "#0B1F4B",
      pillBg: "#F5B700",
      pillText: "#0B1F4B",
      bodyText: "#F8FAFC",
      border: "#F5B700",
      ctaBg: "#F5B700",
      ctaText: "#0B1F4B",
      ctaPhone: "#0B1F4B",
    },
    fresh_green: {
      bg: "#ffffff",
      card: "#ecfdf5",
      headerBg: "#047857",
      headerText: "#ffffff",
      accent: "#F59E0B",
      accentText: "#111827",
      pillBg: "#047857",
      pillText: "#ffffff",
      bodyText: "#064e3b",
      border: "#047857",
      ctaBg: "#047857",
      ctaText: "#d1fae5",
      ctaPhone: "#ffffff",
    },
    clean_white: {
      bg: "#ffffff",
      card: "#ffffff",
      headerBg: "#ffffff",
      headerText: "#111111",
      accent: "#111111",
      accentText: "#ffffff",
      pillBg: "#f3f4f6",
      pillText: "#111111",
      bodyText: "#111111",
      border: "#111111",
      ctaBg: "#f3f4f6",
      ctaText: "#111111",
      ctaPhone: "#000000",
    },
    bw_bold: {
      bg: "#ffffff",
      card: "#ffffff",
      headerBg: "#000000",
      headerText: "#ffffff",
      accent: "#ffffff",
      accentText: "#000000",
      pillBg: "#000000",
      pillText: "#ffffff",
      bodyText: "#000000",
      border: "#000000",
      ctaBg: "#000000",
      ctaText: "#e5e7eb",
      ctaPhone: "#ffffff",
    },
  };

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function wrapCenterText(ctx, text, cx, y, maxW, lineH, maxLines = 2) {
    const words = text.split(/\s+/);
    const lines = [];
    let cur = "";
    for (const w of words) {
      const test = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(test).width > maxW && cur) {
        lines.push(cur);
        cur = w;
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);
    const shown = lines.slice(0, maxLines);
    const startY = y - ((shown.length - 1) * lineH) / 2;
    shown.forEach((ln, idx) => ctx.fillText(ln, cx, startY + idx * lineH));
    return shown.length;
  }

  function drawPoster() {
    const W = 1240;
    const H = 1754;
    canvas.width = W;
    canvas.height = H;

    const ctx = canvas.getContext("2d");
    const theme = THEMES[selTheme.value] || THEMES.street_yellow;

    const headline = (inpHeadline.value || "VACANT ROOMS TO LET").trim().toUpperCase();
    const price = (inpPrice.value || "").trim();
    const location = (inpLocation.value || "").trim();
    const phone = (inpPhone.value || "0712 345 678").trim();
    const owner = (inpOwner.value || "CALL / WHATSAPP OWNER").trim().toUpperCase();

    const rooms = Array.from(roomChecks)
      .filter((c) => c.checked)
      .map((c) => c.value);
    const amens = Array.from(amenChecks)
      .filter((c) => c.checked)
      .map((c) => c.value);

    // Full background (fills A4 edge-to-edge with minimal 16px print margin)
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, W, H);

    const pad = 16;
    const innerW = W - pad * 2;
    roundRect(ctx, pad, pad, innerW, H - pad * 2, 24);
    ctx.lineWidth = 14;
    ctx.strokeStyle = theme.border;
    ctx.stroke();

    // Tall High-Impact Header Banner
    const headerH = 380;
    ctx.save();
    roundRect(ctx, pad, pad, innerW, headerH, 24);
    ctx.clip();
    ctx.fillStyle = theme.headerBg;
    ctx.fillRect(pad, pad, innerW, headerH);
    ctx.fillStyle = theme.accent;
    ctx.fillRect(pad, pad + headerH - 26, innerW, 26);
    ctx.restore();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // Prominent "NOW AVAILABLE" ribbon
    const ribW = 560;
    const ribH = 66;
    roundRect(ctx, W / 2 - ribW / 2, pad + 32, ribW, ribH, 33);
    ctx.fillStyle = theme.accent;
    ctx.fill();
    ctx.fillStyle = theme.accentText;
    ctx.font = `900 34px "Outfit", Arial, sans-serif`;
    ctx.fillText("★  NOW AVAILABLE  ★", W / 2, pad + 32 + ribH / 2 + 1);

    // Huge Headline
    let headSize = 98;
    ctx.font = `900 ${headSize}px "Bungee", Impact, Arial, sans-serif`;
    while (ctx.measureText(headline).width > innerW - 90 && headSize > 52) {
      headSize -= 4;
      ctx.font = `900 ${headSize}px "Bungee", Impact, Arial, sans-serif`;
    }
    ctx.fillStyle = theme.headerText;
    wrapCenterText(ctx, headline, W / 2, pad + 225, innerW - 90, headSize * 1.08, 2);

    // Middle Content Area (fills full space between header and CTA banner)
    const middleTop = pad + headerH + 28;
    const ctaH = 320;
    const ctaTop = H - pad - ctaH;
    const middleAvailH = ctaTop - middleTop - 24;

    const displayRooms = rooms.length ? rooms : ["1 BEDROOM", "2 BEDROOM"];
    const hasPriceOrLoc = Boolean(price || location);
    const hasAmens = amens.length > 0;
    const areaW = innerW - 76;

    // Decide heights dynamically based on which sections are active
    const pillCols = displayRooms.length === 1 ? 1 : 2;
    const roomRows = Math.ceil(displayRooms.length / pillCols);
    const pillGap = 24;

    let roomsHeaderH = 62;
    let pillH = 128;
    let priceBoxH = hasPriceOrLoc ? (price && location ? 180 : 124) : 0;
    let amensBoxH = 0;

    if (!hasPriceOrLoc && !hasAmens) {
      // Hero mode: only room type(s) selected — make them MASSIVE to fill A4!
      pillH = roomRows === 1 ? Math.min(460, middleAvailH - 120) : Math.min(260, Math.floor((middleAvailH - 110 - (roomRows - 1) * 26) / roomRows));
    } else if (!hasAmens) {
      // Rooms + Price/Location only — give rooms generous height
      const remaining = middleAvailH - priceBoxH - 100;
      pillH = Math.min(230, Math.max(120, Math.floor((remaining - (roomRows - 1) * 24) / roomRows)));
    } else {
      // All sections active — reserve clean space for amenities
      const roomsNeed = roomsHeaderH + roomRows * (pillH + 22);
      const priceNeed = hasPriceOrLoc ? priceBoxH + 26 : 0;
      amensBoxH = Math.max(200, Math.min(500, middleAvailH - roomsNeed - priceNeed - 18));
    }

    const roomsBlockH = roomsHeaderH + roomRows * pillH + (roomRows - 1) * 22;
    const totalContentH =
      roomsBlockH +
      (hasPriceOrLoc ? 26 + priceBoxH : 0) +
      (hasAmens ? 26 + amensBoxH : 0);

    // Vertically center the entire middle stack inside [middleTop, ctaTop - 24]
    let cursorY = middleTop + Math.max(0, (middleAvailH - totalContentH) / 2);

    // Section Title
    ctx.fillStyle = theme.bodyText;
    ctx.font = `900 ${!hasPriceOrLoc && !hasAmens ? 56 : 42}px "Outfit", Arial, sans-serif`;
    ctx.fillText(displayRooms.length === 1 ? "AVAILABLE UNIT" : "AVAILABLE UNITS", W / 2, cursorY + 24);
    cursorY += roomsHeaderH;

    // Room Type Pills (always centered when 1 column or last odd item)
    const pillW = pillCols === 1 ? areaW : (areaW - pillGap) / 2;

    displayRooms.forEach((rm, idx) => {
      const r = Math.floor(idx / pillCols);
      const c = idx % pillCols;
      const isCenteredSingle =
        pillCols === 1 || (pillCols === 2 && idx === displayRooms.length - 1 && displayRooms.length % 2 === 1);
      const x = isCenteredSingle ? W / 2 - pillW / 2 : (W - areaW) / 2 + c * (pillW + pillGap);
      const y = cursorY + r * (pillH + 22);

      roundRect(ctx, x, y, pillW, pillH, 28);
      ctx.fillStyle = theme.pillBg;
      ctx.fill();
      if (selTheme.value === "clean_white") {
        ctx.lineWidth = 6;
        ctx.strokeStyle = theme.border;
        ctx.stroke();
      }

      let rFont = Math.min(128, Math.round(pillH * 0.44));
      ctx.font = `900 ${rFont}px "Bungee", "Outfit", Arial, sans-serif`;
      const labelTxt = `🏠 ${rm.toUpperCase()}`;
      while (ctx.measureText(labelTxt).width > pillW - 56 && rFont > 28) {
        rFont -= 3;
        ctx.font = `900 ${rFont}px "Bungee", "Outfit", Arial, sans-serif`;
      }
      ctx.fillStyle = theme.pillText;
      ctx.fillText(labelTxt, x + pillW / 2, y + pillH / 2 + 3);
    });

    cursorY += roomRows * pillH + (roomRows - 1) * 22;

    // Rent / Price & Location strip
    if (hasPriceOrLoc) {
      cursorY += 26;
      roundRect(ctx, (W - areaW) / 2, cursorY, areaW, priceBoxH, 24);
      ctx.fillStyle = theme.card;
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = theme.border;
      ctx.stroke();

      if (price && location) {
        ctx.fillStyle = theme.bodyText;
        ctx.font = `900 56px "Outfit", Arial, sans-serif`;
        ctx.fillText(`💰 ${price}`, W / 2, cursorY + 60);
        ctx.font = `700 40px "Outfit", Arial, sans-serif`;
        ctx.fillText(`📍 ${location}`, W / 2, cursorY + 130);
      } else if (price) {
        ctx.fillStyle = theme.bodyText;
        ctx.font = `900 60px "Outfit", Arial, sans-serif`;
        ctx.fillText(`💰 ${price}`, W / 2, cursorY + priceBoxH / 2 + 2);
      } else {
        ctx.fillStyle = theme.bodyText;
        ctx.font = `800 48px "Outfit", Arial, sans-serif`;
        ctx.fillText(`📍 ${location}`, W / 2, cursorY + priceBoxH / 2 + 2);
      }
      cursorY += priceBoxH;
    }

    // Amenities Grid
    if (hasAmens && amensBoxH > 0) {
      cursorY += 26;
      roundRect(ctx, (W - areaW) / 2, cursorY, areaW, amensBoxH, 24);
      ctx.fillStyle = theme.card;
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = theme.border;
      ctx.stroke();

      ctx.fillStyle = theme.bodyText;
      ctx.font = `900 38px "Outfit", Arial, sans-serif`;
      ctx.fillText("FEATURES & AMENITIES", W / 2, cursorY + 50);

      const cols = 2;
      const shown = amens.slice(0, 8);
      const rows = Math.ceil(shown.length / cols);
      const startY = cursorY + 102;
      const rowStep = Math.min(82, Math.max(50, (amensBoxH - 118) / Math.max(1, rows)));

      ctx.textAlign = "left";
      ctx.font = `700 38px "Outfit", Arial, sans-serif`;
      shown.forEach((am, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const ax = col === 0 ? 115 : W / 2 + 24;
        const ay = startY + row * rowStep + 14;
        ctx.fillStyle = theme.bodyText;
        ctx.fillText(`✔  ${am}`, ax, ay);
      });
      ctx.textAlign = "center";
    }

    // HUGE Bottom Call-To-Action Phone Banner
    ctx.save();
    roundRect(ctx, pad, ctaTop, innerW, ctaH, 24);
    ctx.clip();
    ctx.fillStyle = theme.ctaBg;
    ctx.fillRect(pad, ctaTop, innerW, ctaH);
    ctx.restore();
    if (selTheme.value === "clean_white") {
      ctx.fillStyle = theme.border;
      ctx.fillRect(pad, ctaTop, innerW, 10);
    }

    ctx.fillStyle = theme.ctaText;
    ctx.font = `900 46px "Outfit", Arial, sans-serif`;
    ctx.fillText(`📞 ${owner}`, W / 2, ctaTop + 80);

    let phoneFont = 128;
    ctx.font = `900 ${phoneFont}px "Bungee", Impact, Arial, sans-serif`;
    while (ctx.measureText(phone).width > innerW - 90 && phoneFont > 52) {
      phoneFont -= 4;
      ctx.font = `900 ${phoneFont}px "Bungee", Impact, Arial, sans-serif`;
    }
    ctx.fillStyle = theme.ctaPhone;
    ctx.fillText(phone, W / 2, ctaTop + 210);
  }

  async function exportRentPdf() {
    if (typeof PDFLib === "undefined") {
      Astro.showToast("PDF library not loaded yet.");
      return;
    }
    const blob = await new Promise((res) => canvas.toBlob(res, "image/jpeg", 0.94));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const pdfDoc = await PDFLib.PDFDocument.create();
    const img = await pdfDoc.embedJpg(bytes);

    if (selLayout.value === "a5_2up") {
      const pageW = 841.89;
      const pageH = 595.28;
      const page = pdfDoc.addPage([pageW, pageH]);
      const margin = 16;
      const gap = 16;
      const slotW = (pageW - margin * 2 - gap) / 2;
      const slotH = pageH - margin * 2;
      page.drawImage(img, { x: margin, y: margin, width: slotW, height: slotH });
      page.drawImage(img, { x: margin + slotW + gap, y: margin, width: slotW, height: slotH });
      page.drawLine({
        start: { x: pageW / 2, y: 10 },
        end: { x: pageW / 2, y: pageH - 10 },
        thickness: 0.7,
        dashArray: [5, 4],
        color: PDFLib.rgb(0.55, 0.55, 0.55),
      });
    } else {
      const page = pdfDoc.addPage([595.28, 841.89]);
      page.drawImage(img, { x: 0, y: 0, width: 595.28, height: 841.89 });
    }

    const pdfBytes = await pdfDoc.save();
    Astro.downloadBlob(new Blob([pdfBytes], { type: "application/pdf" }), "vacant_rooms_poster.pdf");
    Astro.showToast("Downloaded vacant_rooms_poster.pdf!");
  }

  function exportRentPng() {
    canvas.toBlob((blob) => {
      Astro.downloadBlob(blob, "vacant_rooms_poster.png");
      Astro.showToast("Downloaded PNG poster!");
    }, "image/png");
  }

  function printRent() {
    const dataUrl = canvas.toDataURL("image/png");
    const win = window.open("", "_blank");
    if (!win) {
      Astro.showToast("Please allow pop-ups to print directly, or use Download PDF.");
      return;
    }
    const twoUp = selLayout.value === "a5_2up";
    win.document.write(`<!DOCTYPE html><html><head><title>Print Vacant Rooms Poster</title>
      <style>
        @page { size: A4 ${twoUp ? "landscape" : "portrait"}; margin: 0; }
        body { margin: 0; display: flex; justify-content: center; align-items: center; height: 100vh; gap: 6mm; padding: ${twoUp ? "6mm" : "0"}; box-sizing: border-box; }
        img { max-width: ${twoUp ? "49%" : "100%"}; max-height: 100%; object-fit: contain; }
      </style></head><body>
      <img src="${dataUrl}" />${twoUp ? `<img src="${dataUrl}" />` : ""}
      <script>window.onload=()=>{window.print();}<\/script></body></html>`);
    win.document.close();
  }

  [selTheme, selLayout, inpHeadline, inpPrice, inpLocation, inpPhone, inpOwner, ...roomChecks, ...amenChecks].forEach(
    (el) => {
      el.addEventListener("input", drawPoster);
      el.addEventListener("change", drawPoster);
    }
  );

  btnPdf.addEventListener("click", exportRentPdf);
  btnPng.addEventListener("click", exportRentPng);
  btnPrint.addEventListener("click", printRent);

  drawPoster();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(drawPoster);
  }
})();
