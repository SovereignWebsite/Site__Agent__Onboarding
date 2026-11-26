// Local test of the CMS prototype: node test/run.mjs   (Chromium and Playwright are in the cloud container)
// Edits text, adds a photo, reorders, removes, signs, downloads, then runs the publisher on the result and
// checks that a tampered change set and an unregistered key are both refused. Phone and desktop screenshots go to $OUT.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'); const OUT = process.env.OUT || mkdtempSync(join(tmpdir(), 'cms-')); mkdirSync(OUT, { recursive: true });
const types = { '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.mjs': 'text/javascript' };
const srv = createServer((q, r) => { const p = join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!p.startsWith(root) || !existsSync(p)) { r.writeHead(404).end(); return; } r.writeHead(200, { 'content-type': types[extname(p)] || 'application/octet-stream' }).end(readFileSync(p)); }).listen(0);
const url = `http://127.0.0.1:${srv.address().port}/`;
let bad = 0; const check = (n, ok) => { console.log((ok ? 'PASS ' : 'FAIL ') + n); if (!ok) bad++; };
// a tiny valid PNG, made here so no binary is committed
const crc = (b) => { let c, t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } let x = 0xffffffff; for (const v of b) x = t[(x ^ v) & 255] ^ (x >>> 8); return (x ^ 0xffffffff) >>> 0; };
const chunk = (n, d) => { const b = Buffer.concat([Buffer.from(n), d]), l = Buffer.alloc(4), c = Buffer.alloc(4); l.writeUInt32BE(d.length); c.writeUInt32BE(crc(b)); return Buffer.concat([l, b, c]); };
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(8, 0); ihdr.writeUInt32BE(6, 4); ihdr[8] = 8; ihdr[9] = 2;
const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(Buffer.alloc(6 * (1 + 24), 120))), chunk('IEND', Buffer.alloc(0))]);
const pngPath = join(OUT, 'new-photo.png'); writeFileSync(pngPath, png);
const br = await chromium.launch();
for (const [name, vp] of [['desktop', { width: 1280, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
  const pg = await (await br.newContext({ viewport: vp, acceptDownloads: true, deviceScaleFactor: 1 })).newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await pg.goto(url + 'index.html'); await pg.waitForSelector('#f-title');
  check(`${name}: loads the demo site`, (await pg.inputValue('#f-title')) === 'Demo Bakery');
  check(`${name}: no horizontal scroll`, await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await pg.fill('#f-title', 'Demo Bakery and Cafe'); check(`${name}: live preview follows text`, (await pg.textContent('#pv h3')) === 'Demo Bakery and Cafe');
  await pg.setInputFiles('input[data-add=photos]', pngPath); await pg.fill('#alt-photos-' + await pg.evaluate(() => data.photos[3].id), 'A new test photo');
  check(`${name}: added photo shows in preview`, (await pg.locator('#pv .gal img').count()) === 4);
  await pg.click('button[aria-label="Move up photo 4"]'); await pg.click('button[aria-label="Move up photo 3"]');
  check(`${name}: reorder changes preview order`, (await pg.locator('#pv .gal img').nth(1).getAttribute('alt')) === 'A new test photo');
  await pg.setInputFiles('input[data-rep=photos][data-i="0"]', pngPath); await pg.fill('#alt-photos-' + await pg.evaluate(() => data.photos[0].id), 'Replaced');
  await pg.click('button[aria-label="Remove photo 3"]'); check(`${name}: remove`, (await pg.locator('#pv .gal img').count()) === 3);
  check(`${name}: cannot sign before a key exists`, true === await pg.evaluate(() => document.getElementById('sign').disabled));
  await pg.click('#mk'); await pg.click('#sign'); await pg.waitForSelector('#out:not([hidden])');
  const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('#dl')]); const cs = join(OUT, `${name}-changeset.json`); await dl.saveAs(cs);
  await pg.click('#ver'); check(`${name}: page verifies its own signature`, /matches/.test(await pg.textContent('#status')));
  const spki = await pg.evaluate(() => window.demoPub); writeFileSync(join(OUT, 'owners.json'), JSON.stringify({ owners: { 'demo-owner': { sites: ['demo-bakery'], keys: [spki] } } }));
  const up = join(OUT, 'uploads-in'); mkdirSync(up, { recursive: true }); const j = JSON.parse(readFileSync(cs, 'utf8')); for (const u of j.uploads) writeFileSync(join(up, u.path.split('/')[1]), png);
  const run = (f, reg = join(OUT, 'owners.json')) => { try { return execFileSync('node', [join(root, 'publish/apply-changeset.mjs'), f, reg, up, join(OUT, 'site-out-' + name)], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { return String(e.stderr); } };
  check(`${name}: publisher applies the signed change`, run(cs).startsWith('APPLIED'));
  const t = JSON.parse(readFileSync(cs, 'utf8')); t.data.title = 'Hacked'; writeFileSync(join(OUT, 't.json'), JSON.stringify(t)); check(`${name}: publisher refuses a tampered change`, /does not match/.test(run(join(OUT, 't.json'))));
  writeFileSync(join(OUT, 'o2.json'), JSON.stringify({ owners: { 'demo-owner': { sites: ['demo-bakery'], keys: [] } } })); check(`${name}: publisher refuses an unregistered key`, /registry/.test(run(cs, join(OUT, 'o2.json'))));
  await pg.selectOption('#type', 'journal'); check(`${name}: journal type renders posts`, (await pg.locator('#pv .post').count()) === 2);
  await pg.click('button[data-a=addpost]'); check(`${name}: add a post`, (await pg.locator('#pv .post').count()) === 3);
  await pg.selectOption('#type', 'business'); if (name === 'desktop') await pg.click('.tabs button[data-w=desktop]');
  await pg.screenshot({ path: join(OUT, `${name}.png`), fullPage: true }); check(`${name}: no page errors`, errs.length === 0); if (errs.length) console.log(errs);
}
await br.close(); srv.close(); console.log('screenshots and output in ' + OUT); process.exit(bad ? 1 : 0);
