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

    // Full background
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, W, H);

    const pad = 42;
    roundRect(ctx, pad, pad, W - pad * 2, H - pad * 2, 34);
    ctx.lineWidth = 14;
    ctx.strokeStyle = theme.border;
    ctx.stroke();

    // Top Header Banner
    const headerH = 340;
    ctx.save();
    roundRect(ctx, pad, pad, W - pad * 2, headerH, 34);
    ctx.clip();
    ctx.fillStyle = theme.headerBg;
    ctx.fillRect(pad, pad, W - pad * 2, headerH);
    ctx.fillStyle = theme.accent;
    ctx.fillRect(pad, pad + headerH - 22, W - pad * 2, 22);
    ctx.restore();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // Small decorative "NOW AVAILABLE" ribbon
    const ribW = 460;
    const ribH = 54;
    roundRect(ctx, W / 2 - ribW / 2, pad + 32, ribW, ribH, 27);
    ctx.fillStyle = theme.accent;
    ctx.fill();
    ctx.fillStyle = theme.accentText;
    ctx.font = `800 28px "Outfit", Arial, sans-serif`;
    ctx.fillText("★  NOW AVAILABLE  ★", W / 2, pad + 32 + ribH / 2 + 1);

    // Big Headline
    let headSize = 86;
    ctx.font = `900 ${headSize}px "Bungee", Impact, Arial, sans-serif`;
    while (ctx.measureText(headline).width > W - 190 && headSize > 48) {
      headSize -= 4;
      ctx.font = `900 ${headSize}px "Bungee", Impact, Arial, sans-serif`;
    }
    ctx.fillStyle = theme.headerText;
    wrapCenterText(ctx, headline, W / 2, pad + 195, W - 180, headSize * 1.08, 2);

    // Middle Content Area — dynamically scales & centers based on what's selected!
    const ctaH = 290;
    const ctaTop = H - pad - ctaH;
    const midTop = pad + headerH + 40;
    const midBottom = ctaTop - 40;
    const midH = midBottom - midTop;

    const displayRooms = rooms.length ? rooms : ["1 BEDROOM", "2 BEDROOM"];
    const hasPriceLoc = Boolean(price || location);
    const hasAmens = amens.length > 0;
    const areaW = W - 180;

    // Determine room pill layout & sizing based on available space
    const onlyRooms = !hasPriceLoc && !hasAmens;
    const roomsAndPrice = hasPriceLoc && !hasAmens;

    let pillCols = displayRooms.length === 1 ? 1 : onlyRooms && displayRooms.length === 2 ? 1 : 2;
    let pillGapX = 24;
    let pillGapY = onlyRooms ? 34 : 22;
    let pillW = pillCols === 1 ? areaW : (areaW - pillGapX) / 2;
    let pillH;

    if (onlyRooms) {
      if (displayRooms.length === 1) pillH = 340;
      else if (displayRooms.length === 2) pillH = 230;
      else if (displayRooms.length <= 4) pillH = 190;
      else pillH = 155;
    } else if (roomsAndPrice) {
      if (displayRooms.length === 1) pillH = 220;
      else if (displayRooms.length === 2) pillH = 165;
      else pillH = 135;
    } else {
      pillH = displayRooms.length === 1 ? 140 : 106;
    }

    const roomRows = Math.ceil(displayRooms.length / pillCols);
    const roomsLabelH = onlyRooms && displayRooms.length === 1 ? 66 : 48;
    const roomsBlockH = roomsLabelH + roomRows * pillH + (roomRows - 1) * pillGapY;

    const priceBoxH = hasPriceLoc
      ? roomsAndPrice
        ? price && location
          ? 240
          : 165
        : price && location
        ? 165
        : 105
      : 0;

    const blockGap = onlyRooms ? 0 : 34;

    // Vertically center when there are no amenities filling the rest of the page
    let cursorY = midTop;
    if (!hasAmens) {
      const totalContentH = roomsBlockH + (hasPriceLoc ? blockGap + priceBoxH : 0);
      cursorY = midTop + Math.max(0, (midH - totalContentH) / 2);
    }

    // 1) Draw Room Type Pills
    ctx.fillStyle = theme.bodyText;
    ctx.font = `800 ${onlyRooms && displayRooms.length === 1 ? 48 : 38}px "Outfit", Arial, sans-serif`;
    ctx.fillText(displayRooms.length === 1 ? "AVAILABLE UNIT" : "AVAILABLE UNITS", W / 2, cursorY + roomsLabelH * 0.35);
    const pillsStartY = cursorY + roomsLabelH;

    displayRooms.forEach((rm, idx) => {
      const r = Math.floor(idx / pillCols);
      const c = idx % pillCols;
      const isLastOdd = pillCols === 2 && idx === displayRooms.length - 1 && displayRooms.length % 2 === 1;
      const x =
        pillCols === 1 || isLastOdd
          ? W / 2 - pillW / 2
          : (W - areaW) / 2 + c * (pillW + pillGapX);
      const y = pillsStartY + r * (pillH + pillGapY);

      roundRect(ctx, x, y, pillW, pillH, onlyRooms && displayRooms.length === 1 ? 36 : 24);
      ctx.fillStyle = theme.pillBg;
      ctx.fill();

      const labelStr = `🏠 ${rm.toUpperCase()}`;
      const useDisplayFont = pillH >= 190;
      let rFont = Math.min(110, Math.round(pillH * 0.42));
      const family = useDisplayFont ? '"Bungee", Impact, Arial, sans-serif' : '"Outfit", Arial, sans-serif';
      ctx.font = `900 ${rFont}px ${family}`;
      while (ctx.measureText(labelStr).width > pillW - 56 && rFont > 26) {
        rFont -= 3;
        ctx.font = `900 ${rFont}px ${family}`;
      }
      ctx.fillStyle = theme.pillText;
      ctx.fillText(labelStr, x + pillW / 2, y + pillH / 2 + 3);
    });

    cursorY = pillsStartY + roomRows * pillH + (roomRows - 1) * pillGapY + blockGap;

    // 2) Draw Rent / Price & Location strip
    if (hasPriceLoc) {
      roundRect(ctx, 90, cursorY, areaW, priceBoxH, 26);
      ctx.fillStyle = theme.card;
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = theme.border;
      ctx.stroke();

      const bigPrice = roomsAndPrice ? 66 : 52;
      const bigLoc = roomsAndPrice ? 48 : 38;

      if (price && location) {
        ctx.fillStyle = theme.bodyText;
        ctx.font = `900 ${bigPrice}px "Outfit", Arial, sans-serif`;
        ctx.fillText(`💰 ${price}`, W / 2, cursorY + priceBoxH * 0.34);
        ctx.font = `700 ${bigLoc}px "Outfit", Arial, sans-serif`;
        ctx.fillText(`📍 ${location}`, W / 2, cursorY + priceBoxH * 0.72);
      } else if (price) {
        ctx.fillStyle = theme.bodyText;
        ctx.font = `900 ${bigPrice}px "Outfit", Arial, sans-serif`;
        ctx.fillText(`💰 ${price}`, W / 2, cursorY + priceBoxH / 2 + 2);
      } else {
        ctx.fillStyle = theme.bodyText;
        ctx.font = `800 ${bigLoc + 6}px "Outfit", Arial, sans-serif`;
        ctx.fillText(`📍 ${location}`, W / 2, cursorY + priceBoxH / 2 + 2);
      }
      cursorY += priceBoxH + blockGap;
    }

    // 3) Draw Amenities Grid
    if (hasAmens && cursorY + 90 < ctaTop) {
      const availH = ctaTop - cursorY - 24;
      roundRect(ctx, 90, cursorY, areaW, availH, 24);
      ctx.fillStyle = theme.card;
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = theme.border;
      ctx.stroke();

      ctx.fillStyle = theme.bodyText;
      ctx.font = `800 34px "Outfit", Arial, sans-serif`;
      ctx.fillText("FEATURES & AMENITIES", W / 2, cursorY + 46);

      const cols = 2;
      const shown = amens.slice(0, 8);
      const rows = Math.ceil(shown.length / cols);
      const startY = cursorY + 95;
      const rowStep = Math.min(78, Math.max(46, (availH - 110) / Math.max(1, rows)));

      ctx.textAlign = "left";
      ctx.font = `700 34px "Outfit", Arial, sans-serif`;
      shown.forEach((am, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const ax = col === 0 ? 150 : W / 2 + 30;
        const ay = startY + row * rowStep + 14;
        ctx.fillStyle = theme.bodyText;
        ctx.fillText(`✔  ${am}`, ax, ay);
      });
      ctx.textAlign = "center";
    }

    // HUGE Bottom Call-To-Action Phone Banner
    ctx.save();
    roundRect(ctx, pad, ctaTop, W - pad * 2, ctaH, 34);
    ctx.clip();
    ctx.fillStyle = theme.ctaBg;
    ctx.fillRect(pad, ctaTop, W - pad * 2, ctaH);
    ctx.restore();

    ctx.fillStyle = theme.ctaText;
    ctx.font = `800 40px "Outfit", Arial, sans-serif`;
    ctx.fillText(`📞 ${owner}`, W / 2, ctaTop + 72);

    let phoneFont = 112;
    ctx.font = `900 ${phoneFont}px "Bungee", Impact, Arial, sans-serif`;
    while (ctx.measureText(phone).width > W - 180 && phoneFont > 48) {
      phoneFont -= 4;
      ctx.font = `900 ${phoneFont}px "Bungee", Impact, Arial, sans-serif`;
    }
    ctx.fillStyle = theme.ctaPhone;
    ctx.fillText(phone, W / 2, ctaTop + 188);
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
