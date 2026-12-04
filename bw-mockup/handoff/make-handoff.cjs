// Builds the handoff PDF for BWH Digital Marketing from the running preview.
//
//   1. Start the preview:          npm run preview      (http://localhost:4321)
//   2. Build the handoff:          PROTOTYPE_URL=https://… node handoff/make-handoff.cjs
//
// Needs playwright-core and a local Chrome. If playwright-core is not
// resolvable from here, point PLAYWRIGHT_CORE at an installed copy.
// Screenshots are taken with reduced motion so every page is fully composed.
const path = require('path');
const fs = require('fs');
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');

const BASE = process.env.BASE_URL || 'http://localhost:4321';
const PROTOTYPE_URL = process.env.PROTOTYPE_URL || '';
const DIR = __dirname;
const SHOTS = path.join(DIR, 'screenshots');
const DATE = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

const guest = [
  ['01-home', '/', 'Home'],
  ['02-rooms', '/rooms.html', 'Rooms & Accommodations'],
  ['03-amenities', '/amenities.html', 'Amenities'],
  ['04-corporate-crew', '/corporate-crew.html', 'Corporate & Crew Lodging'],
  ['05-airport-parking', '/airport-parking.html', 'Airport Parking'],
  ['06-location-contact', '/location.html', 'Location & Contact'],
  ['07-privacy', '/privacy.html', 'Privacy Policy (placeholder)'],
];
const review = [
  ['10-review-overview', '/review/', 'Review: overview'],
  ['11-review-reservation-flow', '/review/reservation-flow.html', 'Review: reservation flow'],
  ['12-review-compliance-checklist', '/review/compliance-checklist.html', 'Review: compliance checklist'],
  ['13-review-open-items', '/review/open-items.html', 'Review: items for confirmation'],
];

async function capture(browser) {
  fs.mkdirSync(SHOTS, { recursive: true });
  const dims = {};
  const shoot = async (opts, list, suffix) => {
    const ctx = await browser.newContext({ ...opts, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    for (const [name, url] of list) {
      await page.goto(BASE + url, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      const file = `${name}-${suffix}.png`;
      await page.screenshot({ path: path.join(SHOTS, file), fullPage: true });
      const h = await page.evaluate(() => document.documentElement.scrollHeight);
      dims[file] = { w: opts.viewport.width, h };
    }
    await ctx.close();
  };
  const desktop = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 };
  const mobile = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
  await shoot(desktop, guest, 'desktop');
  await shoot(mobile, guest, 'mobile');
  await shoot({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 }, review, 'desktop');

  // Two states worth showing on their own.
  const m = await browser.newContext({ ...mobile, reducedMotion: 'reduce' });
  const mp = await m.newPage();
  await mp.goto(BASE + '/', { waitUntil: 'networkidle' });
  await mp.evaluate(() => document.fonts.ready);
  await mp.click('.menu-toggle');
  await mp.waitForTimeout(400);
  await mp.screenshot({ path: path.join(SHOTS, '08-mobile-menu-open-mobile.png') });
  await m.close();

  const d = await browser.newContext({ ...desktop, reducedMotion: 'reduce' });
  const dp = await d.newPage();
  await dp.goto(BASE + '/corporate-crew.html', { waitUntil: 'networkidle' });
  await dp.evaluate(() => document.fonts.ready);
  await dp.fill('#g-name', 'Sample Contact');
  await dp.fill('#g-company', 'Sample Company');
  await dp.fill('#g-email', 'contact@example.com');
  await dp.fill('#g-phone', '504-555-0100');
  await dp.fill('#g-rooms', '8');
  await dp.click('#inquiry button[type=submit]');
  // The sticky header would sit over the element capture.
  await dp.addStyleTag({ content: '.site-header{position:static!important}' });
  await dp.waitForTimeout(200);
  await dp.locator('#inquiry').screenshot({ path: path.join(SHOTS, '09-group-inquiry-submitted-desktop.png') });
  await d.close();
  return dims;
}

// A tall full-page screenshot is shown as side-by-side strips, each a clipped
// window onto the same image, so a whole page reads at a glance.
function strips(file, { w, h }, cols) {
  // Fit each strip to the printable column: Letter content is about 7.3in
  // wide and 9.2in tall below the page heading, with 0.14in gutters.
  const colIn = (7.3 - (cols - 1) * 0.14) / cols;
  const maxH = Math.floor((9.2 * w) / colIn);
  const n = Math.max(1, Math.ceil(h / maxH));
  const stripH = Math.ceil(h / n);
  let out = '';
  for (let i = 0; i < n; i++) {
    const sliceH = Math.min(stripH, h - i * stripH);
    out += `<div class="strip" style="aspect-ratio:${w}/${sliceH}">` +
      `<img src="screenshots/${file}" style="top:-${((i * stripH) / sliceH) * 100}%;height:${(h / sliceH) * 100}%" alt=""></div>`;
  }
  return `<div class="strips" style="--cols:${cols}">${out}</div>`;
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function html(dims) {
  const link = PROTOTYPE_URL
    ? `<a href="${esc(PROTOTYPE_URL)}">${esc(PROTOTYPE_URL)}</a>`
    : '<span class="blank">To be added after deployment</span>';
  const reviewLink = PROTOTYPE_URL ? `${esc(PROTOTYPE_URL.replace(/\/$/, ''))}/review/` : 'the prototype link + <code>/review/</code>';

  const guestPages = guest.map(([name, , title], i) => `
  <section class="shot-page">
    <header class="shot-head"><span>${i + 1} / ${guest.length}</span><h2>${esc(title)}</h2><span>Desktop, 1440 px</span></header>
    ${strips(`${name}-desktop.png`, dims[`${name}-desktop.png`], 2)}
  </section>
  <section class="shot-page">
    <header class="shot-head"><span>${i + 1} / ${guest.length}</span><h2>${esc(title)}</h2><span>Mobile, 390 px</span></header>
    ${strips(`${name}-mobile.png`, dims[`${name}-mobile.png`], 4)}
  </section>`).join('');

  const reviewPages = review.map(([name, , title]) => `
  <section class="shot-page">
    <header class="shot-head"><span>Reviewer document</span><h2>${esc(title)}</h2><span>Desktop, 1280 px</span></header>
    ${strips(`${name}-desktop.png`, dims[`${name}-desktop.png`], 2)}
  </section>`).join('');

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>Website Design Submission: Best Western Plus New Orleans Airport Hotel (#19119)</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Serif:wght@400;500&family=Inter:wght@400;500;600&display=swap">
<style>
  @page { size: letter; margin: 0.55in 0.6in; }
  * { box-sizing: border-box; }
  body { margin: 0; font: 400 10pt/1.5 Inter, system-ui, sans-serif; color: #0F1B2D; }
  h1, h2, h3 { font-family: "IBM Plex Serif", Georgia, serif; font-weight: 500; letter-spacing: -0.01em; margin: 0 0 .4em; }
  h1 { font-size: 26pt; line-height: 1.1; }
  h2 { font-size: 15pt; line-height: 1.2; margin-top: 1.4em; }
  h3 { font-size: 11.5pt; margin-top: 1.2em; }
  p { margin: 0 0 .7em; }
  a { color: #680018; }
  code { font: 8.5pt ui-monospace, Menlo, monospace; background: #F3ECE2; padding: 0 .25em; overflow-wrap: anywhere; }
  .muted { color: #4A5568; }
  .rule { border: 0; border-top: 1px solid #E8DDD0; margin: 1.2em 0; }
  .cover { min-height: 9.7in; display: flex; flex-direction: column; }
  .cover .kicker { color: #4A5568; margin-bottom: 1.2in; font-size: 9.5pt; }
  .cover h1 { font-size: 30pt; max-width: 6in; }
  .cover .sub { font-size: 12pt; color: #4A5568; max-width: 5.6in; margin-bottom: .5in; }
  .meta { display: grid; grid-template-columns: 1.6in 1fr; gap: .35em 1em; margin: 0; font-size: 9.5pt; }
  .meta dt { font-weight: 600; } .meta dd { margin: 0; }
  .status { margin-top: auto; border-left: 2px solid #680018; padding: .6em .9em; background: #FBF8F3; font-size: 9.5pt; }
  .blank { color: #9C8A70; border-bottom: 1px solid #9C8A70; padding: 0 2em 0 0; }
  .page { break-before: page; }
  table { width: 100%; border-collapse: collapse; font-size: 8.8pt; margin: .5em 0 1em; }
  th, td { text-align: left; vertical-align: top; padding: .45em .6em; border-bottom: 1px solid #E8DDD0; }
  thead th { background: #F3ECE2; font-weight: 600; }
  tr { break-inside: avoid; }
  .pill { font-weight: 600; white-space: nowrap; font-size: 8pt; }
  .met { color: #1d5c2e; } .partial { color: #6b4a00; } .pending { color: #8a1f12; }
  ul, ol { padding-left: 1.1em; margin: .3em 0 .8em; } li { margin-bottom: .25em; }
  .flow { counter-reset: s; list-style: none; padding: 0; display: grid; grid-template-columns: repeat(5, 1fr); gap: .5em; font-size: 8.6pt; }
  .flow li { border: 1px solid #E8DDD0; padding: .6em; border-radius: 3px; }
  .flow li.bw { border-color: #680018; }
  .flow b { display: block; font-size: 9pt; margin-bottom: .2em; }
  .flow em { display: block; font-style: normal; color: #4A5568; margin-top: .4em; font-weight: 600; }
  .shot-page { break-before: page; }
  .shot-head { display: flex; align-items: baseline; gap: 1em; justify-content: space-between; border-bottom: 1px solid #E8DDD0; padding-bottom: .3em; margin-bottom: .6em; font-size: 8.5pt; color: #4A5568; }
  .shot-head h2 { margin: 0; font-size: 13pt; color: #0F1B2D; flex: 1; }
  .strips { display: grid; grid-template-columns: repeat(var(--cols), minmax(0, 1fr)); gap: .14in; align-items: start; }
  .strip { position: relative; overflow: hidden; border: 1px solid #E8DDD0; break-inside: avoid; }
  .strip img { position: absolute; left: 0; width: 100%; display: block; }
  .states { display: grid; grid-template-columns: 2.1in 1fr; gap: .3in; align-items: start; }
  .states img { width: 100%; border: 1px solid #E8DDD0; display: block; }
  .cap { font-size: 8.5pt; color: #4A5568; margin-top: .3em; }
</style></head><body>

<section class="cover">
  <p class="kicker">Preliminary design submission · Individual Property Website (Not Brand-Managed)</p>
  <h1>Best Western Plus New Orleans Airport Hotel</h1>
  <p class="sub">Proposed independent property website: design prototype for BWH Digital Marketing brand compliance review, before development begins.</p>
  <dl class="meta">
    <dt>Property</dt><dd>Best Western Plus New Orleans Airport Hotel, Property ID #19119</dd>
    <dt>Address</dt><dd>189 West Airline Drive, Kenner, LA 70062</dd>
    <dt>Telephone</dt><dd>(504) 360-2990</dd>
    <dt>Prototype link</dt><dd>${link}</dd>
    <dt>Reviewer notes</dt><dd>${reviewLink}</dd>
    <dt>Guideline reference</dt><dd>Master Brand Digital Guidelines (March 2024), page 18</dd>
    <dt>Prepared</dt><dd>${DATE}</dd>
  </dl>
  <p class="status"><strong>Status: preliminary, not approved.</strong> This prototype has not been approved by Best Western and is not production-ready. The prototype link is temporary hosting for review. It is not a proposed production domain.</p>
</section>

<section class="page">
  <h2 style="margin-top:0">What this submission is</h2>
  <p>A navigable, responsive prototype of a proposed independent website for the hotel. It shows the planned appearance, structure, content, branding and reservation flow, so that compliance can be assessed before we invest in development. It does not replace bestwestern.com or the Best Western reservation system.</p>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:.3in">
    <div><h3>Included</h3><ul>
      <li>Seven guest pages: Home, Rooms &amp; Accommodations, Amenities, Corporate &amp; Crew Lodging, Airport Parking, Location &amp; Contact, Privacy Policy (placeholder)</li>
      <li>Desktop and mobile layouts with shared navigation and footer</li>
      <li>Every reservation button links to the hotel's page on bestwestern.com</li>
      <li>Mock inquiry and contact forms that show a notice instead of sending</li>
      <li>Separate reviewer documents at <code>/review/</code>: reservation flow, compliance checklist, items for confirmation</li>
    </ul></div>
    <div><h3>Not included</h3><ul>
      <li>No reservation engine, availability, rates, inventory or payment processing</li>
      <li>No backend or database. Forms do not send or store data.</li>
      <li>No analytics, tag manager, ad pixels or cookies. Web fonts load from Google Fonts.</li>
      <li>No SSOB code (to be supplied by BWH after review)</li>
      <li>Not indexed by search engines (noindex on every page)</li>
    </ul></div>
  </div>

  <h2>How to read the prototype</h2>
  <ul>
    <li><strong>Prototype bar.</strong> The thin dark bar at the very top of each guest page marks the site as a review prototype. It is not part of the proposed design and will be removed in production.</li>
    <li><strong>Logo position.</strong> The dashed box in the upper-left corner reserves the position and approximate size of the official Best Western Plus logo. The mark has not been redrawn; we need the official file.</li>
    <li><strong>Photography.</strong> Dark panels labelled "Property photo pending" mark where the hotel's own approved photographs will go. No stock imagery is presented as the property.</li>
    <li><strong>Motion.</strong> Page titles and sections have short entrance animations. With the device's reduced-motion setting on, pages appear without animation.</li>
  </ul>

  <h2>Page 18 requirements at a glance</h2>
  <table>
    <thead><tr><th>Requirement</th><th>In the prototype</th><th>Status</th></tr></thead>
    <tbody>
      <tr><td>Official Best Western Plus logo, upper-left, every page</td><td>Position reserved on all pages; official file needed</td><td class="pill pending">Pending BWH input</td></tr>
      <tr><td>Navigation in the upper quarter, above content and booking modules</td><td>Ends 115 px from the top on desktop (1440 × 900) and 121 px on mobile (375 × 812)</td><td class="pill met">Met in prototype</td></tr>
      <tr><td>Approved navigation typeface</td><td>Inter used as a placeholder</td><td class="pill pending">Pending BWH input</td></tr>
      <tr><td>Typography outside navigation chosen independently</td><td>IBM Plex Serif headings, Inter body</td><td class="pill met">Met in prototype</td></tr>
      <tr><td>Telephone number and accessible contact information</td><td>Header, hero, footer and contact page; tap-to-call; 711 relay note</td><td class="pill partial">Number to be reconfirmed</td></tr>
      <tr><td>Link to bestwesternrewards.com</td><td>Footer on every page; Rewards strip on Home</td><td class="pill met">Met in prototype</td></tr>
      <tr><td>Separate link to bestwestern.com</td><td>Footer on every page; Rewards strip on Home</td><td class="pill met">Met in prototype</td></tr>
      <tr><td>Reservation CTAs go to the official Best Western platform</td><td>All link to the bestwestern.com property page; SSOB and link format pending</td><td class="pill partial">Needs confirmation</td></tr>
      <tr><td>No independent or third-party reservation engine</td><td>None</td><td class="pill met">Met in prototype</td></tr>
      <tr><td>No independent reservations, availability, payments or card data</td><td>None; inquiry form states it is not a reservation</td><td class="pill met">Met in prototype</td></tr>
      <tr><td>Domain complies with domain name policy</td><td>No domain selected or assumed approved</td><td class="pill pending">Pending BWH input</td></tr>
      <tr><td>Mandatory legal disclaimer in every footer</td><td>Reproduced as provided; year and wording to confirm</td><td class="pill partial">Needs confirmation</td></tr>
    </tbody>
  </table>
  <p class="muted">The full checklist, with notes, is in the reviewer documents at <code>/review/compliance-checklist.html</code>.</p>
</section>

<section class="page">
  <h2 style="margin-top:0">Items we need from BWH Digital Marketing</h2>
  <ol>
    <li><strong>Domain name.</strong> Policy requirements, and review of our proposed domain before registration.</li>
    <li><strong>Logo files.</strong> The official Best Western Plus logo (SVG preferred, plus a reversed version if permitted), with clear-space and minimum-size rules.</li>
    <li><strong>Navigation typeface.</strong> The approved font, web font files or licensing route, and any specifications.</li>
    <li><strong>Color palette.</strong> The prototype uses the property's existing independent palette (maroon <code>#680018</code>, ink <code>#0F1B2D</code>, warm and sand neutrals), not Best Western Plus brand colors. Please confirm whether this is acceptable, or supply official color values and usage rules.</li>
    <li><strong>SSOB code and booking link format.</strong> The SSOB code for this website and the approved deep-link format.</li>
    <li><strong>Legal disclaimer.</strong> Confirm the copyright year (2024 as prescribed) and the exact "BWHS℠ Hotels" wording.</li>
    <li><strong>Naming and program copy.</strong> Any rules for "Best Western Plus" in running text, and approval of the short Best Western Rewards description.</li>
    <li><strong>Photography.</strong> Whether brand-library images of this property may be reused on an independent site.</li>
  </ol>
  <p>The property will separately confirm the telephone number, address, room categories, airport parking details, breakfast details and nearby places, and will supply current photography. It will also choose a form-handling method and map provider, and complete the privacy policy before launch.</p>

  <h2>Proposed reservation flow</h2>
  <ol class="flow">
    <li><b>Visitor arrives</b>Lands on the independent website from search, a campaign or a direct visit.<em>Independent website</em></li>
    <li><b>Explores rooms</b>Reviews rooms, amenities, parking and location. No rates or availability shown.<em>Independent website</em></li>
    <li><b>Selects Book Now</b>A plain link to the hotel's bestwestern.com page. No booking widget.<em>Independent website</em></li>
    <li class="bw"><b>Redirects to Best Western</b>Dates, availability and rates are shown by Best Western.<em>bestwestern.com</em></li>
    <li class="bw"><b>Completes reservation</b>Guest details, payment and confirmation on Best Western's platform.<em>bestwestern.com</em></li>
  </ol>
  <p><strong>Prototype link:</strong> <code>https://www.bestwestern.com/en_US/book/hotel-details.19119.html</code><br>
  <strong>Production link:</strong> <code>[link format confirmed by BWH] + [SSOB code supplied by BWH]</code>. No SSOB code has been created or assumed, and reservation tracking is not established.</p>
  <p class="muted">Future marketing technologies (GA4, Google Tag Manager, Google Ads conversion tracking, UTM parameters, SSOB attribution) would run on the independent website only. None are installed in the prototype, and no tags will be placed on Best Western's reservation platform.</p>
</section>

<section class="page">
  <h2 style="margin-top:0">Screenshots</h2>
  <p>Each guest page is shown at desktop width (1440 px) and mobile width (390 px). Long pages are split into side-by-side strips that read top to bottom, left to right. The images keep full resolution, so you can zoom in to read the text. Separate PNG files of every screen are supplied alongside this document.</p>
  <div class="states" style="margin-top:.3in">
    <div><img src="screenshots/08-mobile-menu-open-mobile.png" alt=""><p class="cap">Mobile navigation open. Labelled menu, with a call button.</p></div>
    <div><img src="screenshots/09-group-inquiry-submitted-desktop.png" alt=""><p class="cap">Corporate &amp; group inquiry after a mock submission. The form states it is an inquiry, not a reservation, and the prototype sends nothing.</p></div>
  </div>
</section>
${guestPages}
${reviewPages}
</body></html>`;
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const dims = await capture(browser);
  const htmlPath = path.join(DIR, 'handoff.html');
  fs.writeFileSync(htmlPath, html(dims));
  const page = await browser.newPage();
  await page.goto('file://' + htmlPath, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const pdf = path.join(DIR, 'BWP-19119-Website-Design-Submission.pdf');
  await page.pdf({ path: pdf, format: 'Letter', printBackground: true, preferCSSPageSize: true });
  await browser.close();
  console.log('Wrote', path.relative(process.cwd(), pdf));
})().catch((e) => { console.error(e); process.exit(1); });
