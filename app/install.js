// The steps for installing on an iPhone or iPad. Apple gives websites no way to install themselves, and the share window a page can
// open (navigator.share) leaves out Add to Home Screen, so people have to do it in the browser's own menu. Where that is depends on
// the browser and its version, so each gets its own steps and a picture of its bar with the button circled.
// Checked 2026-12-31: Google's guide for Chrome (support.google.com/chrome/answer/15085120), and for Safari several write-ups that
// cite Apple's iOS 27 guide, one with a picture from a real iPhone. Check again when a new iOS comes out.
const Install = (() => {
  const SHARE = '<path d="M12 15V3M8 6.5L12 3l4 3.5M8 10H5.5v11h13V10H16"/>', MENU = '<path d="M5 7.5h14M5 12h14M5 16.5h14"/>', DOTS = '<path d="M5.5 12h.01M12 12h.01M18.5 12h.01" stroke-width="3.5"/>';
  const DOWN = '<circle cx="12" cy="12" r="10"/><path d="M8 10.5l4 4 4-4"/>', ADD = '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8v8M8 12h8"/>';
  const BACK = '<path d="M14.5 5.5L8 12l6.5 6.5"/>', NEXT = '<path d="M9.5 5.5L16 12l-6.5 6.5"/>', TABS = '<rect x="4" y="8" width="12" height="12" rx="3"/><path d="M8 4.5h9a3 3 0 013 3v9"/>', BOOK = '<path d="M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5zm0 0v13"/>';
  const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;

  // A browser's bar, 340 wide. Each part is [x, drawing]; `ring` is the x of the button to tap. `top` bars hang from the screen's top
  // edge, and `loose` ones can be at either end of the screen, so they are drawn without an edge.
  const bar = ({ parts, pill, ring, label, top, loose }) => {
    const y = top ? 30 : 74, at = Math.min(Math.max(ring, 44), 296), tip = top ? 54 : 50, away = top ? 1 : -1;
    return `<svg class="bar27" viewBox="0 0 340 104" role="img" aria-label="${label}">
      <path class="edge" d="${loose ? '' : top ? 'M1 0V86a17 17 0 0017 17H322a17 17 0 0017-17V0' : 'M1 104V18A17 17 0 0118 1H322a17 17 0 0117 17v86'}"/>
      ${pill ? `<rect class="pill" x="${pill[0]}" y="${y - 19}" width="${pill[1]}" height="38" rx="19"/><text x="${pill[2] ?? pill[0] + pill[1] / 2}" y="${y + 4.5}">${location.hostname.slice(0, 22)}</text>` : ''}
      ${parts.map(([x, d]) => `<g transform="translate(${x - 11} ${y - 11}) scale(.917)">${d}</g>`).join('')}
      <circle class="ring" cx="${ring}" cy="${y}" r="19"/>
      <path class="point" d="M${ring} ${tip + away * 2}l-7 ${away * 9}h14z"/><text class="tap" x="${at}" y="${top ? 82 : 32}">Tap here</text></svg>`;
  };
  const BARS = {
    menu: { parts: [[28, BACK], [76, MENU], [312, TABS]], pill: [54, 232, 182], ring: 76, label: 'The bar at the bottom of Safari, with the three lines left of the web address circled' },
    dots: { parts: [[28, BACK], [312, DOTS]], pill: [54, 232], ring: 312, label: 'The bar at the bottom of Safari, with the three dots right of the web address circled' },
    share: { parts: [[30, BACK], [100, NEXT], [170, SHARE], [240, BOOK], [310, TABS]], ring: 170, label: 'The bar at the bottom of Safari, with the Share button in the middle circled' },
    chrome: { parts: [[298, SHARE]], pill: [18, 304, 150], ring: 298, top: true, loose: true, label: 'The address bar of Chrome, with the Share button at its right end circled' },
    ipad: { parts: [[30, BACK], [272, SHARE], [314, TABS]], pill: [60, 180], ring: 272, top: true, label: 'The bar at the top of Safari, with the Share button at the right circled' }
  };

  const share = `Tap ${icon(SHARE)} <b>Share</b>.`, more = `Tap ${icon(DOWN)} <b>View More</b>, at the right end of a row of round buttons. If it isn't there, scroll down.`;
  const end = [`Tap ${icon(ADD)} <b>Add to Home Screen</b>.`, 'Tap <b>Add</b>, at the top right.'];
  const other = `Can't see it? Tap the web address, and the buttons come back. If ${icon(SHARE)} <b>Share</b> is already on the bar, tap that and go to step 3.`;
  const GUIDES = {
    menu: { bar: 'menu', steps: [`Tap the <b>Page Menu</b> button ${icon(MENU)} at the bottom of the screen, left of the web address.`, share, more, ...end], note: other },
    dots: { bar: 'dots', steps: [`Tap the <b>three dots</b> ${icon(DOTS)} at the bottom of the screen, right of the web address.`, share, more, ...end], note: other },
    row: { bar: 'share', steps: [`Tap ${icon(SHARE)} <b>Share</b>, in the middle of the bar at the bottom of the screen.`, more, ...end], note: `Can't see it? Tap the web address, and the buttons come back. If there is no Share, tap ${icon(MENU)} or ${icon(DOTS)} next to the web address first.` },
    share: { bar: 'share', steps: [`Tap ${icon(SHARE)} <b>Share</b>, in the middle of the bar at the bottom.`, `Scroll down and tap ${icon(ADD)} <b>Add to Home Screen</b>.`, end[1]], note: "Can't see the bar? Scroll up a little." },
    chrome: { bar: 'chrome', steps: [`Tap ${icon(SHARE)} <b>Share</b>, at the right end of the web address. Chrome can have it at the top or the bottom of the screen.`, more, ...end] },
    ipad: { bar: 'ipad', steps: [`Tap ${icon(SHARE)} <b>Share</b>, at the top right.`, more, ...end], note: `Can't see it? Tap ${icon(MENU)} or ${icon(DOTS)} next to the web address first.` },
    other: { steps: [`Open your browser's menu and tap ${icon(SHARE)} <b>Share</b>.`, more, ...end], note: "Can't find it? Copy the link and open it in Safari.", copy: true },
    inside: { steps: ['Tap <b>Copy link</b> below.', 'Open <b>Safari</b> and paste it where the web address goes.', 'The steps for Safari show there.'], copy: true, lead: 'This page is open inside another app, which can\'t install it. Open it in Safari first.' }
  };

  // Since iOS 26 people choose where Safari has its tabs: Compact (one small bar, Share is in a menu), Bottom or Top (both with Share on
  // a bar at the bottom). No browser says which, but it shows in how much taller the page gets when the bars shrink: 40 pixels in
  // Compact, 100 in Bottom and over 150 in Top, measured by others on iOS 26 and 27 (viewport.al/guides/iphone-viewport-sizes).
  const room = () => {
    const e = document.body.appendChild(document.createElement('div')), h = u => { e.style.height = `100${u}`; return e.offsetHeight; };
    e.style.cssText = 'position:fixed;top:0;width:0;visibility:hidden';
    const px = h('lvh') - h('svh'); e.remove(); return px;
  };
  const shares = px => innerWidth < innerHeight && px > 70 && px < 300;      // sideways, or with any other size, the steps for Compact say what to do

  // Safari's own number is the one to read: since iOS 26 the "iPhone OS" number in the user agent stays at 18.
  const which = (ua = navigator.userAgent, px = room()) => {
    if (/CriOS/.test(ua)) return 'chrome';
    if (/FxiOS|EdgiOS|OPiOS|OPT\/|DuckDuckGo|YaBrowser/.test(ua)) return 'other';
    const v = +/Version\/(\d+)/.exec(ua)?.[1];
    if (!v || /Instagram|FBA[NV]|GSA\//.test(ua)) return 'inside';
    if (!/iPhone|iPod/.test(ua)) return 'ipad';
    if (v >= 26 && shares(px)) return 'row';
    return v >= 27 ? 'menu' : v >= 26 ? 'dots' : 'share';
  };
  const show = (kind = which()) => {
    const g = GUIDES[kind];
    return `<p>${g.lead || `Apple only lets you do this from the browser's own menu. It takes ${g.steps.length} taps.`}</p>
      <ol class="taps">${g.steps.map((s, i) => `<li><div>${s}</div>${!i && g.bar ? bar(BARS[g.bar]) : ''}${!i && g.bar && g.note ? `<small>${g.note}</small>` : ''}</li>`).join('')}</ol>${!g.bar && g.note ? `<p>${g.note}</p>` : ''}${g.copy ? '<button class="solid" id="asklink">Copy link</button>' : ''}`;
  };
  return { which, show, kinds: Object.keys(GUIDES) };
})();
