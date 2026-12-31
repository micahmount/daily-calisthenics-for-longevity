// Draws the icons and the install screenshots into app/. Run: npm run images
// When the icon's look changes, also change its file names here, in index.html and in the manifest, or Chrome won't notice.
// Chrome on Android then checks at most once a day when the app is opened, asks about a new name, and applies the update while
// the phone is charging on Wi-Fi. It keeps the old icon if the average difference per pixel and channel (red, green, blue,
// alpha) is 11% or more, so make a bigger change in steps, days apart. See WebApkUpdateManager.java in Chromium.
const { chromium } = require('@playwright/test'), dir = require('path').join(__dirname, '../app/');
(async () => {
  const b = await chromium.launch(), page = 'file://' + dir + 'index.html';
  // height of the figure as a share of the icon; the maskable one stays inside Android's safe circle
  for (const [name, w, tall] of [['figure-192', 192, .78], ['figure-512', 512, .78], ['figure-180', 180, .74], ['figure-mask-512', 512, .64]]) {
    const p = await b.newPage({ viewport: { width: w, height: w } });
    await p.goto(page);
    await p.evaluate(tall => {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), g = document.createElementNS(svg.namespaceURI, 'g');
      document.body.style.cssText = 'margin:0;background:#ffd21f;color:#17140a'; document.body.replaceChildren(svg);
      svg.setAttribute('class', 'fig'); svg.style.cssText = 'width:100vw;height:100vh';
      draw(svg, 'knees', 0); svg.querySelector('line').remove();   // the first line is the floor
      g.append(...svg.childNodes); svg.append(g);
      const all = [...g.children].map(e => { const q = e.getBBox(), h = (+e.getAttribute('stroke-width') || 0) / 2; return [q.x - h, q.y - h, q.x + q.width + h, q.y + q.height + h]; });
      const x0 = Math.min(...all.map(a => a[0])), y0 = Math.min(...all.map(a => a[1])), x1 = Math.max(...all.map(a => a[2])), y1 = Math.max(...all.map(a => a[3])), size = (y1 - y0) / tall;
      svg.setAttribute('viewBox', [(x0 + x1 - size) / 2, (y0 + y1 - size) / 2, size, size].join(' '));
    }, tall);
    await p.screenshot({ path: dir + name + '.png' });
  }
  for (const i of [1, 2]) {
    const p = await b.newPage({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2 });
    await p.goto(page);
    if (i === 2) { await p.click('#go'); await p.click('#careok'); for (let k = 0; k < 3; k++) await p.click('#skip'); await p.waitForTimeout(3600); }
    await p.screenshot({ path: dir + `shot-${i}.png` });
  }
  await b.close();
})();
