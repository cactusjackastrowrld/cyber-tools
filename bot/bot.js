const crypto = require("crypto");
const http = require("http");
const { Bot, InlineKeyboard, InputFile } = require("grammy");
const {
  PDFDocument,
  pushGraphicsState,
  popGraphicsState,
  moveTo,
  lineTo,
  closePath,
  clip,
  endPath,
} = require("pdf-lib");

const BOT_TOKEN = process.env.BOT_TOKEN;
if (!BOT_TOKEN) {
  console.error("Missing BOT_TOKEN environment variable.");
  console.error("Run with: BOT_TOKEN=your_token_here npm start");
  process.exit(1);
}

const MM_TO_PT = 72 / 25.4;
const PAPER_SIZES_MM = {
  A4: [210, 297],
  Letter: [215.9, 279.4],
  A5: [148, 210],
};

// In-memory per-user session
const sessions = new Map();

function getSession(userId) {
  if (!sessions.has(userId)) {
    sessions.set(userId, {
      images: [], // { hash, bytes, type: 'jpg'|'png' }
      hashes: new Set(),
      duplicates: 0,
      perPage: 4,
      orientation: "landscape",
      paper: "A4",
      fit: "cover",
    });
  }
  return sessions.get(userId);
}

function getGridDims(perPage, orientation) {
  const landscape = {
    1: [1, 1],
    2: [2, 1],
    4: [2, 2],
    6: [3, 2],
    9: [3, 3],
  };
  const portrait = {
    1: [1, 1],
    2: [1, 2],
    4: [2, 2],
    6: [2, 3],
    9: [3, 3],
  };
  const [cols, rows] = (orientation === "landscape" ? landscape : portrait)[perPage] || [2, 2];
  return { cols, rows };
}

function buildSettingsKeyboard(s) {
  const kb = new InlineKeyboard();

  // Row 1: Images per page
  for (const n of [1, 2, 4, 6, 9]) {
    const label = s.perPage === n ? `✅ ${n}/pg` : `${n}/pg`;
    kb.text(label, `per:${n}`);
  }
  kb.row();

  // Row 2: Orientation
  kb.text(s.orientation === "landscape" ? "✅ Landscape" : "Landscape", "ori:landscape")
    .text(s.orientation === "portrait" ? "✅ Portrait" : "Portrait", "ori:portrait")
    .row();

  // Row 3: Paper size
  for (const p of ["A4", "Letter", "A5"]) {
    kb.text(s.paper === p ? `✅ ${p}` : p, `pap:${p}`);
  }
  kb.row();

  // Row 4: Fit mode
  kb.text(s.fit === "cover" ? "✅ Cover (Fill)" : "Cover (Fill)", "fit:cover")
    .text(s.fit === "contain" ? "✅ Contain (No Crop)" : "Contain (No Crop)", "fit:contain")
    .row();

  // Row 5: Actions
  kb.text("📄 Generate PDF", "action:build")
    .text("🗑️ Clear", "action:clear");

  return kb;
}

function formatSummary(s) {
  const { cols, rows } = getGridDims(s.perPage, s.orientation);
  const pages = Math.ceil(s.images.length / (cols * rows));
  return (
    `📸 *Collected:* ${s.images.length} unique image(s)\n` +
    (s.duplicates > 0 ? `♻️ *Duplicates skipped:* ${s.duplicates}\n` : "") +
    `📐 *Layout:* ${s.perPage} per page (${cols}×${rows}) · ${s.paper} ${s.orientation}\n` +
    `🖼️ *Fit:* ${s.fit}\n` +
    `📄 *Estimated pages:* ${pages}\n\n` +
    `Send more photos or tap *Generate PDF* below.`
  );
}

async function generatePdfBuffer(s) {
  const pdfDoc = await PDFDocument.create();
  const [pw, ph] = PAPER_SIZES_MM[s.paper] || PAPER_SIZES_MM.A4;
  const pageW = (s.orientation === "landscape" ? ph : pw) * MM_TO_PT;
  const pageH = (s.orientation === "landscape" ? pw : ph) * MM_TO_PT;
  const marginPt = 8 * MM_TO_PT;
  const gapPt = 4 * MM_TO_PT;

  const { cols, rows } = getGridDims(s.perPage, s.orientation);
  const perPage = cols * rows;
  const cellW = (pageW - 2 * marginPt - (cols - 1) * gapPt) / cols;
  const cellH = (pageH - 2 * marginPt - (rows - 1) * gapPt) / rows;
  const totalPages = Math.ceil(s.images.length / perPage);

  for (let p = 0; p < totalPages; p++) {
    const page = pdfDoc.addPage([pageW, pageH]);
    for (let idx = 0; idx < perPage; idx++) {
      const item = s.images[p * perPage + idx];
      if (!item) break;

      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cellX = marginPt + col * (cellW + gapPt);
      const cellY = pageH - marginPt - (row + 1) * cellH - row * gapPt;

      const img =
        item.type === "png"
          ? await pdfDoc.embedPng(item.bytes)
          : await pdfDoc.embedJpg(item.bytes);

      const imgRatio = img.width / img.height;
      const cellRatio = cellW / cellH;

      if (s.fit === "contain") {
        let drawW, drawH;
        if (imgRatio > cellRatio) {
          drawW = cellW;
          drawH = cellW / imgRatio;
        } else {
          drawH = cellH;
          drawW = cellH * imgRatio;
        }
        page.drawImage(img, {
          x: cellX + (cellW - drawW) / 2,
          y: cellY + (cellH - drawH) / 2,
          width: drawW,
          height: drawH,
        });
      } else {
        let drawW, drawH;
        if (imgRatio > cellRatio) {
          drawH = cellH;
          drawW = cellH * imgRatio;
        } else {
          drawW = cellW;
          drawH = cellW / imgRatio;
        }
        page.pushOperators(
          pushGraphicsState(),
          moveTo(cellX, cellY),
          lineTo(cellX + cellW, cellY),
          lineTo(cellX + cellW, cellY + cellH),
          lineTo(cellX, cellY + cellH),
          closePath(),
          clip(),
          endPath()
        );
        page.drawImage(img, {
          x: cellX + (cellW - drawW) / 2,
          y: cellY + (cellH - drawH) / 2,
          width: drawW,
          height: drawH,
        });
        page.pushOperators(popGraphicsState());
      }
    }
  }

  return Buffer.from(await pdfDoc.save());
}

const bot = new Bot(BOT_TOKEN);

bot.command("start", (ctx) =>
  ctx.reply(
    "👋 Welcome to *Photo Grid PDF Bot*!\n\n" +
      "1. Send or forward your photos (JPG or PNG).\n" +
      "2. Duplicate photos are automatically skipped.\n" +
      "3. Send /done anytime to pick your layout (2, 4, 6, 9 per page, Portrait/Landscape, A4/Letter) and get your print-ready PDF!",
    { parse_mode: "Markdown" }
  )
);

bot.command("clear", (ctx) => {
  sessions.delete(ctx.from.id);
  return ctx.reply("🗑️ Cleared all collected images. Send new photos whenever you're ready!");
});

bot.command("done", (ctx) => {
  const s = getSession(ctx.from.id);
  if (!s.images.length) {
    return ctx.reply("No images yet! Send or forward some photos first.");
  }
  return ctx.reply(formatSummary(s), {
    parse_mode: "Markdown",
    reply_markup: buildSettingsKeyboard(s),
  });
});

async function downloadTelegramFile(ctx, fileId) {
  const file = await ctx.api.getFile(fileId);
  const url = `https://api.telegram.org/file/bot${BOT_TOKEN}/${file.file_path}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to download file (${res.status})`);
  return Buffer.from(await res.arrayBuffer());
}

// Debounce reply when user forwards a batch of photos
const replyTimers = new Map();
function scheduleBatchSummary(ctx) {
  const uid = ctx.from.id;
  clearTimeout(replyTimers.get(uid));
  replyTimers.set(
    uid,
    setTimeout(() => {
      const s = getSession(uid);
      ctx
        .reply(formatSummary(s), {
          parse_mode: "Markdown",
          reply_markup: buildSettingsKeyboard(s),
        })
        .catch(() => {});
    }, 1500)
  );
}

bot.on("message:photo", async (ctx) => {
  const s = getSession(ctx.from.id);
  const largest = ctx.message.photo[ctx.message.photo.length - 1];
  const bytes = await downloadTelegramFile(ctx, largest.file_id);
  const hash = crypto.createHash("sha256").update(bytes).digest("hex");

  if (s.hashes.has(hash)) {
    s.duplicates++;
  } else {
    s.hashes.add(hash);
    s.images.push({ hash, bytes, type: "jpg" });
  }
  scheduleBatchSummary(ctx);
});

bot.on("message:document", async (ctx) => {
  const doc = ctx.message.document;
  const mime = (doc.mime_type || "").toLowerCase();
  if (mime !== "image/jpeg" && mime !== "image/png") return;

  const s = getSession(ctx.from.id);
  const bytes = await downloadTelegramFile(ctx, doc.file_id);
  const hash = crypto.createHash("sha256").update(bytes).digest("hex");

  if (s.hashes.has(hash)) {
    s.duplicates++;
  } else {
    s.hashes.add(hash);
    s.images.push({ hash, bytes, type: mime === "image/png" ? "png" : "jpg" });
  }
  scheduleBatchSummary(ctx);
});

bot.on("callback_query:data", async (ctx) => {
  const s = getSession(ctx.from.id);
  const data = ctx.callbackQuery.data;

  if (data === "action:clear") {
    sessions.delete(ctx.from.id);
    await ctx.answerCallbackQuery("Cleared!");
    return ctx.editMessageText("🗑️ Cleared! Send new photos to start again.");
  }

  if (data === "action:build") {
    if (!s.images.length) {
      return ctx.answerCallbackQuery("No images to build!");
    }
    await ctx.answerCallbackQuery("Building your PDF...");
    await ctx.reply("⏳ Generating your PDF...");
    try {
      const pdfBuf = await generatePdfBuffer(s);
      const fname = `combined_${s.perPage}_per_page_${s.paper}_${s.orientation}.pdf`;
      await ctx.replyWithDocument(new InputFile(pdfBuf, fname), {
        caption: `✅ Done! ${s.images.length} unique images arranged ${s.perPage} per page (${s.paper} ${s.orientation}).`,
      });
    } catch (err) {
      console.error(err);
      await ctx.reply(`❌ Failed to build PDF: ${err.message}`);
    }
    return;
  }

  const [key, val] = data.split(":");
  if (key === "per") s.perPage = parseInt(val, 10);
  if (key === "ori") s.orientation = val;
  if (key === "pap") s.paper = val;
  if (key === "fit") s.fit = val;

  await ctx.answerCallbackQuery();
  await ctx
    .editMessageText(formatSummary(s), {
      parse_mode: "Markdown",
      reply_markup: buildSettingsKeyboard(s),
    })
    .catch(() => {});
});

// Optional HTTP healthcheck server for cloud hosts like Render
if (process.env.PORT) {
  http
    .createServer((req, res) => {
      res.writeHead(200);
      res.end("Photo Grid PDF Bot is running.");
    })
    .listen(process.env.PORT, () => {
      console.log(`Healthcheck server listening on port ${process.env.PORT}`);
    });
}

bot.start({
  onStart: () => console.log("Photo Grid PDF Bot started!"),
});
