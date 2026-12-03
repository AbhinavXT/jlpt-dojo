// Render kana-cheatsheet.html to kana-cheatsheet.pdf (A4) with Playwright. Run: node n5-dojo/make_cheatsheet_pdf.js
const { chromium } = require("playwright");
const path = require("path");
(async () => {
  const root = path.resolve(__dirname, "..");
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto("file://" + path.join(root, "kana-cheatsheet.html"));
  await p.pdf({ path: path.join(root, "kana-cheatsheet.pdf"), format: "A4", printBackground: true, preferCSSPageSize: true });
  await b.close();
  console.log("wrote kana-cheatsheet.pdf");
})();
