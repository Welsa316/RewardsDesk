// Captures full-page screenshots of the prototype into handoff/screenshots/.
//
//   npm run preview                     (in one terminal)
//   node handoff/screenshots.cjs        (in another)
//
// Needs playwright-core and a local Chrome. If playwright-core is not
// resolvable from here, point PLAYWRIGHT_CORE at an installed copy.
// Pages are captured with reduced motion so each one is fully composed.
const path = require('path');
const fs = require('fs');
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');

const BASE = process.env.BASE_URL || 'http://localhost:4321';
const OUT = path.join(__dirname, 'screenshots');

const guest = [
  ['01-home', '/'],
  ['02-rooms', '/rooms.html'],
  ['03-amenities', '/amenities.html'],
  ['04-corporate-crew', '/corporate-crew.html'],
  ['05-airport-parking', '/airport-parking.html'],
  ['06-location-contact', '/location.html'],
  ['07-privacy', '/privacy.html'],
];
const review = [
  ['01-overview', '/review/'],
  ['02-reservation-flow', '/review/reservation-flow.html'],
  ['03-compliance-checklist', '/review/compliance-checklist.html'],
  ['04-items-for-confirmation', '/review/open-items.html'],
];

const desktop = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 };
const mobile = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true });
  const browser = await chromium.launch({ channel: 'chrome' });

  const shoot = async (opts, list, dir) => {
    fs.mkdirSync(path.join(OUT, dir), { recursive: true });
    const ctx = await browser.newContext({ ...opts, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    for (const [name, url] of list) {
      await page.goto(BASE + url, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: path.join(OUT, dir, `${name}.png`), fullPage: true });
    }
    return { ctx, page };
  };

  const d = await shoot(desktop, guest, 'desktop');
  // Corporate & group inquiry after a mock submission.
  await d.page.goto(BASE + '/corporate-crew.html', { waitUntil: 'networkidle' });
  await d.page.fill('#g-name', 'Sample Contact');
  await d.page.fill('#g-company', 'Sample Company');
  await d.page.fill('#g-email', 'contact@example.com');
  await d.page.fill('#g-phone', '504-555-0100');
  await d.page.fill('#g-rooms', '8');
  await d.page.click('#inquiry button[type=submit]');
  await d.page.addStyleTag({ content: '.site-header{position:static!important}' });
  await d.page.waitForTimeout(200);
  await d.page.locator('#inquiry').screenshot({ path: path.join(OUT, 'desktop', '08-group-inquiry-submitted.png') });
  await d.ctx.close();

  const m = await shoot(mobile, guest, 'mobile');
  await m.page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await m.page.click('.menu-toggle');
  await m.page.waitForTimeout(400);
  await m.page.screenshot({ path: path.join(OUT, 'mobile', '08-menu-open.png') });
  await m.ctx.close();

  const r = await shoot(desktop, review, 'review-pages');
  await r.ctx.close();

  await browser.close();
  for (const dir of ['desktop', 'mobile', 'review-pages']) {
    console.log(`${dir}/\n  ${fs.readdirSync(path.join(OUT, dir)).join('\n  ')}`);
  }
})().catch((e) => { console.error(e); process.exit(1); });
