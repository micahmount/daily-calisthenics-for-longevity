// Draws the DCL icons and the install screenshots into app/. Run: npm run images
const { chromium } = require('@playwright/test'), fs = require('fs'), dir = require('path').join(__dirname, '../app/');
(async () => {
  const b = await chromium.launch(), font = fs.readFileSync(dir + 'barlow-condensed-700.woff2').toString('base64');
  // size of the lettering as a share of the icon; the maskable one stays inside Android's safe circle
  for (const [name, w, width] of [['icon-192', 192, .8], ['icon-512', 512, .8], ['icon-180', 180, .76], ['icon-mask-512', 512, .62]]) {
    const p = await b.newPage({ viewport: { width: w, height: w } });
    await p.setContent(`<style>@font-face{font-family:B;font-weight:700;src:url(data:font/woff2;base64,${font})}body{margin:0;background:#ffd21f}</style><canvas width="${w}" height="${w}" style="display:block"></canvas>`);
    await p.evaluate(async ([w, width]) => {
      await document.fonts.load('700 100px B');
      const c = document.querySelector('canvas').getContext('2d'); c.fillStyle = '#17140a'; c.font = '700 100px B';
      let m = c.measureText('DCL'); c.font = `700 ${100 * w * width / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight)}px B`; m = c.measureText('DCL');
      c.fillText('DCL', (w + m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, (w + m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    }, [w, width]);
    await p.screenshot({ path: dir + name + '.png' });
  }
  for (const i of [1, 2]) {
    const p = await b.newPage({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2 });
    await p.goto('file://' + dir + 'index.html');
    if (i === 2) { await p.click('#go'); for (let k = 0; k < 3; k++) await p.click('#skip'); await p.waitForTimeout(3600); }
    await p.screenshot({ path: dir + `shot-${i}.png` });
  }
  await b.close();
})();
