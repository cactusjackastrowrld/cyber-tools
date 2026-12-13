# Photo Grid PDF Maker (Web App + Telegram Bot)

Combine batches of images into clean, deduplicated, print-ready PDF grids — choose **1, 2, 4, 6, 8, 9, or custom** images per page, **Landscape or Portrait**, **A4 / Letter / Legal / A5 / A3**, margins, and fit mode.

---

## Part 1: Web App (Local & Free GitHub Pages Hosting)

### Run locally right now
1. Open `index.html` directly in Chrome or Edge.
2. Click **Pick Files** or **Pick Folder** (or drag & drop images).
3. Adjust images per page, orientation, paper size, and fit mode with live preview.
4. Click **Download PDF**.

### Host for FREE on GitHub Pages
1. Create a free account at [github.com](https://github.com).
2. Create a new **Public** repository (e.g. `photo-grid-pdf`).
3. Upload all files from this folder (`index.html`, `styles.css`, `app.js`, `README.md`, and `bot/`).
4. In your repository, go to **Settings → Pages**.
5. Under **Build and deployment → Source**, choose **Deploy from a branch**, pick `main` and `/ (root)`, then click **Save**.
6. After ~1 minute, your live app will be available at:
   `https://<your-username>.github.io/photo-grid-pdf/`

*(Works on both PC and phone — everything runs privately in your browser!)*

---

## Part 2: Telegram Bot (Run Locally or Host Online)

### 1. Get a Telegram Bot Token (30 seconds)
1. Open Telegram and message **@BotFather**.
2. Send `/newbot`, give it a name and username.
3. Copy the **Bot Token** it gives you.

### 2. Run the bot locally on your PC
Open PowerShell inside the `bot` folder and run:
```powershell
npm install
$env:BOT_TOKEN="PASTE_YOUR_TOKEN_HERE"
npm start
```
Then open your bot in Telegram, send `/start`, and forward your photos!

### 3. Host the bot 24/7 (using Render + your GitHub repo)
*(GitHub Pages only hosts static websites, so a Telegram bot needs a Node.js host like Render or Railway.)*
1. Create a free account at [render.com](https://render.com) and sign in with GitHub.
2. Click **New + → Web Service** and select your `photo-grid-pdf` repo.
3. Set:
   - **Root Directory:** `bot`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
4. Add an Environment Variable:
   - **Key:** `BOT_TOKEN`
   - **Value:** *(paste your token from @BotFather)*
5. Click **Deploy** — your bot will now run online!
