// Publisher: applies one owner-signed change set to a site's content, with no Claude session involved.
// Usage: node apply-changeset.mjs <changeset.json> <owners.json> <uploads-dir-with-the-new-files> <out-dir>
// It trusts nothing in the change set except what the registry already holds: the owner's public key (registered
// out of band, by the owner's keeper) decides who may change which site. Prints no secret; it holds none.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync } from 'node:fs';
import { createHash, createPublicKey, verify } from 'node:crypto';
import { join, extname } from 'node:path';
const [csPath, regPath, upDir, outDir] = process.argv.slice(2);
const fail = (m) => { console.error('REFUSED: ' + m); process.exit(1); };
const canon = (v) => Array.isArray(v) ? '[' + v.map(canon).join(',') + ']' : (v && typeof v === 'object') ? '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}' : JSON.stringify(v);
const cs = JSON.parse(readFileSync(csPath, 'utf8')), reg = JSON.parse(readFileSync(regPath, 'utf8'));
const { signature, ...body } = cs;
if (body.format !== 'sws-cms-changeset/1') fail('unknown format');
const entry = reg.owners?.[body.owner]; if (!entry) fail('owner not registered');
if (!entry.sites.includes(body.site)) fail('this owner may not change that site');
if (!signature || signature.alg !== 'ECDSA-P256-SHA256') fail('no usable signature');
if (!entry.keys.includes(signature.public_key_spki)) fail('signing key is not one the registry holds for this owner');
const pub = createPublicKey({ key: Buffer.from(signature.public_key_spki, 'base64'), format: 'der', type: 'spki' });
if (!verify('sha256', Buffer.from(canon(body)), { key: pub, dsaEncoding: 'ieee-p1363' }, Buffer.from(signature.value, 'base64'))) fail('signature does not match the content');
const PATH = /^uploads\/[A-Za-z0-9_-]{1,64}\.(jpg|png|webp|mp4|webm|svg)$/;
const known = new Set(), files = [];
for (const u of body.uploads || []) {
  if (!/^uploads\/[0-9a-f]{16}\.(jpg|png|webp|mp4|webm)$/.test(u.path)) fail('bad upload path ' + u.path);
  const f = join(upDir, u.path.split('/')[1]); if (!existsSync(f)) fail('missing file ' + u.path);
  const b = readFileSync(f); if (createHash('sha256').update(b).digest('hex') !== u.sha256 || b.length !== u.bytes) fail('file does not match its hash ' + u.path);
  known.add(u.path); files.push([f, u.path]);
}
const walk = (v) => { if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (k === 'path' && typeof x === 'string' && !PATH.test(x)) fail('bad media path ' + x); if (typeof x === 'string' && x.length > 20000) fail('text too long in ' + k); walk(x); } };
walk(body.data);
for (const k of ['photos', 'videos']) for (const m of body.data[k] || []) { if (!m.alt?.trim()) fail('media without a description'); if (/^uploads\/[0-9a-f]{16}\./.test(m.path) && !known.has(m.path) && !existsSync(join(outDir, m.path))) fail('media not supplied ' + m.path); }
mkdirSync(join(outDir, 'uploads'), { recursive: true });
for (const [f, p] of files) copyFileSync(f, join(outDir, p));
writeFileSync(join(outDir, 'content.json'), JSON.stringify({ format: 'sws-cms-content/1', owner: body.owner, site: body.site, type: body.type, updated: body.created, data: body.data }, null, 2) + '\n');
console.log(`APPLIED: ${body.site} for ${body.owner}, ${files.length} new file(s)`);
