const { chromium } = require('playwright');
const fs = require('fs');
const B = '/home/user/herald/public/brand';
const FONT = process.argv[2]; const PLEX = process.argv[3];
(async () => {
  const b = await chromium.launch();
  const shot = async (html, w, h, out) => {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    await p.setContent(html, { waitUntil: 'load' }); await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: out, omitBackground: false }); await p.close();
  };
  const icon = fs.readFileSync(`${B}/herald-icon.svg`, 'utf8');
  const lock = fs.readFileSync(`${B}/herald-lockup.svg`, 'utf8');
  const sq = (s, pad, bg) => `<html><body style="margin:0;background:${bg}"><div style="width:${s}px;height:${s}px;display:flex;align-items:center;justify-content:center"><div style="width:${s-2*pad}px;height:${s-2*pad}px">${icon.replace('<svg ', '<svg width="100%" height="100%" ')}</div></div></body></html>`;
  await shot(sq(512, 40, '#F7F3ED'), 512, 512, `${B}/icon-512.png`);
  await shot(sq(192, 14, '#F7F3ED'), 192, 192, `${B}/icon-192.png`);
  await shot(sq(180, 18, '#F7F3ED'), 180, 180, `${B}/apple-touch-icon.png`);
  for (const s of [16, 32, 48]) await shot(sq(s, 0, '#F7F3ED'), s, s, `${process.argv[4]}/fav-${s}.png`);
  const og = `<html><head><style>
  @font-face{font-family:SS;src:url(data:font/woff2;base64,${fs.readFileSync(FONT).toString('base64')})} @font-face{font-family:Plex;src:url(data:font/woff2;base64,${fs.readFileSync(PLEX).toString('base64')})}
  body{margin:0;background:#F7F3ED;width:1200px;height:630px;font-family:Plex}
  .w{padding:84px 96px;display:flex;flex-direction:column;height:100%;box-sizing:border-box}
  .l svg{height:96px;width:auto} h1{font-family:SS;font-weight:600;color:#1A1416;font-size:58px;line-height:1.18;margin:56px 0 0;max-width:1040px}
  .f{margin-top:auto;display:flex;justify-content:space-between;color:#5C5355;font-size:24px}
  .s{color:#9E1C2B;font-weight:600}
  </style></head><body><div class="w"><div class="l">${lock}</div>
  <h1>Herald is the doorman for AI agents.</h1><p style="font-size:30px;line-height:1.4;color:#5C5355;margin:20px 0 0;max-width:960px">It checks that a real person stands behind the agent at your door, then lets it pay, without ever showing you who that person is.</p>
  <div class="f"><span>Concordium testnet · x402 · Agent Registry</span><span class="s">levithefirst</span></div></div></body></html>`;
  await shot(og, 1200, 630, `${B}/og-image.png`);
  // comparison
  await shot(`<html><body style="margin:0;background:#F7F3ED">${icon.replace('<svg ','<svg width="627" height="627" ')}</body></html>`, 627, 627, `${process.argv[4]}/cmp.png`);
  await b.close();
})();
