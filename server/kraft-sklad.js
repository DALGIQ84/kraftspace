// KRAFT-СКЛАД – общ склад за обектите на KRAFTSPACE (и после за другите KRAFT програми)
// Без външни пакети. Пуска се в Container Station на QNAP (виж НАСТРОЙКА-QNAP.md).
// Обектите са файлове в папка на NAS-а: „Клиент - адрес__<id>.kraftspace“ – виждат се и в File Station.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');

const PORT = +process.env.PORT || 8787;
const DATA = process.env.DATA_DIR || '/data';
const KEY = process.env.KRAFT_KEY || '';                 // ключ за достъп – въвежда се веднъж в програмата
const ORIGINS = (process.env.ALLOW_ORIGINS || '*').split(',').map(s => s.trim()).filter(Boolean);
const MAX_BODY = (+process.env.MAX_MB || 200) * 1024 * 1024;
const KEEP_HISTORY = +process.env.KEEP_HISTORY || 15;     // колко стари версии да пази на обект
const VERSION = '1.0';

const DIRS = { obj: path.join(DATA, 'kraftspace'), hist: path.join(DATA, 'kraftspace', '.история'), trash: path.join(DATA, 'kraftspace', '.изтрити') };
for (const d of Object.values(DIRS)) fs.mkdirSync(d, { recursive: true });
const TOMB = path.join(DIRS.trash, 'изтрити.json');      // кои id са изтрити и кога (за другите устройства)

if (!KEY) console.warn('ВНИМАНИЕ: KRAFT_KEY не е зададен – складът е отворен за всеки, който знае адреса!');

const clean = s => String(s || '').replace(/[^\p{L}\d _.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Обект';
const idOk = id => /^[A-Za-z0-9_-]{4,64}$/.test(id);
const fileName = (p, id) => `${clean([p.client || 'Обект', p.address].filter(Boolean).join(' - '))}__${id}.kraftspace`;

// индекс в паметта: id -> {file, meta}
const index = new Map();
function metaOf(doc) {
  const p = (doc.projects || [])[0] || {};
  return { id: p.id, client: p.client || '', address: p.address || '', designer: p.designer || '', date: p.date || '',
    rooms: (p.rooms || []).length, updated: p.updated || 0, photos: (doc.photos || []).length };
}
function scan() {
  index.clear();
  for (const f of fs.readdirSync(DIRS.obj)) {
    const m = f.match(/__([A-Za-z0-9_-]+)\.kraftspace$/); if (!m) continue;
    try { const doc = JSON.parse(fs.readFileSync(path.join(DIRS.obj, f), 'utf8')); const meta = metaOf(doc); if (meta.id === m[1]) index.set(meta.id, { file: f, meta }); }
    catch (e) { console.warn('Повреден файл, пропускам:', f); }
  }
}
function tombs() { try { return JSON.parse(fs.readFileSync(TOMB, 'utf8')) } catch (e) { return {} } }
function saveTombs(t) { writeAtomic(TOMB, JSON.stringify(t)) }
function writeAtomic(fp, data) { const tmp = fp + '.tmp-' + process.pid; fs.writeFileSync(tmp, data); fs.renameSync(tmp, fp) }
function keepHistory(id, srcFile) {
  try {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    fs.copyFileSync(path.join(DIRS.obj, srcFile), path.join(DIRS.hist, `${id}__${stamp}.kraftspace`));
    const old = fs.readdirSync(DIRS.hist).filter(f => f.startsWith(id + '__')).sort();
    for (const f of old.slice(0, Math.max(0, old.length - KEEP_HISTORY))) fs.unlinkSync(path.join(DIRS.hist, f));
  } catch (e) { }
}
scan();
console.log(`KRAFT-СКЛАД ${VERSION}: ${index.size} обекта в ${DIRS.obj}, порт ${PORT}`);

function cors(req, res) {
  const o = req.headers.origin;
  const allow = ORIGINS.includes('*') ? '*' : (o && ORIGINS.includes(o) ? o : ORIGINS[0]);
  res.setHeader('Access-Control-Allow-Origin', allow);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET,PUT,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization,Content-Type');
  res.setHeader('Access-Control-Max-Age', '86400');
}
function send(res, code, obj) { const b = JSON.stringify(obj); res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(b) }
function authOk(req) {
  if (!KEY) return true;
  const h = req.headers.authorization || ''; const got = h.startsWith('Bearer ') ? h.slice(7) : '';
  const a = Buffer.from(got), b = Buffer.from(KEY);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
function readBody(req) {
  return new Promise((ok, bad) => { let n = 0; const ch = [];
    req.on('data', c => { n += c.length; if (n > MAX_BODY) { bad(new Error('too big')); req.destroy() } else ch.push(c) });
    req.on('end', () => ok(Buffer.concat(ch).toString('utf8'))); req.on('error', bad) });
}

const server = http.createServer(async (req, res) => {
  cors(req, res);
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end() }
  const u = new URL(req.url, 'http://x'); const parts = u.pathname.replace(/\/+$/, '').split('/').filter(Boolean);
  if (parts[0] !== 'api') return send(res, 404, { error: 'not found' });
  if (parts[1] === 'ping') return send(res, 200, { ok: true, app: 'kraft-sklad', version: VERSION, auth: authOk(req), objects: index.size, time: Date.now() });
  if (!authOk(req)) return send(res, 401, { error: 'грешен ключ' });

  try {
    // GET /api/objects  → списък (без снимки) + изтритите
    if (parts[1] === 'objects' && parts.length === 2 && req.method === 'GET') {
      return send(res, 200, { objects: [...index.values()].map(x => x.meta), deleted: tombs(), time: Date.now() });
    }
    if (parts[1] === 'objects' && parts.length === 3) {
      const id = parts[2]; if (!idOk(id)) return send(res, 400, { error: 'лош id' });
      const cur = index.get(id);
      if (req.method === 'GET') {
        if (!cur) return send(res, 404, { error: 'няма такъв обект' });
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        return fs.createReadStream(path.join(DIRS.obj, cur.file)).pipe(res);
      }
      if (req.method === 'PUT') {
        let doc; try { doc = JSON.parse(await readBody(req)) } catch (e) { return send(res, 400, { error: 'лош файл' }) }
        const p = (doc.projects || [])[0];
        if (doc.app !== 'razmeri' || !p || p.id !== id) return send(res, 400, { error: 'не е обект на KRAFTSPACE' });
        const base = +u.searchParams.get('base') || 0;          // версията, от която устройството е тръгнало
        // конфликт: на склада има по-нова версия, която устройството не е виждало
        if (cur && cur.meta.updated > base && cur.meta.updated !== (p.updated || 0) && !u.searchParams.has('force')) {
          return send(res, 409, { error: 'конфликт', server: cur.meta });
        }
        doc.format = 'kraftspace-object';
        const fn = fileName(p, id);
        if (cur) keepHistory(id, cur.file);
        writeAtomic(path.join(DIRS.obj, fn), JSON.stringify(doc));
        if (cur && cur.file !== fn) { try { fs.unlinkSync(path.join(DIRS.obj, cur.file)) } catch (e) { } }
        const t = tombs(); if (t[id]) { delete t[id]; saveTombs(t) }
        index.set(id, { file: fn, meta: metaOf(doc) });
        return send(res, 200, { ok: true, meta: metaOf(doc) });
      }
      if (req.method === 'DELETE') {
        if (cur) { keepHistory(id, cur.file); fs.renameSync(path.join(DIRS.obj, cur.file), path.join(DIRS.trash, cur.file)); index.delete(id) }
        const t = tombs(); t[id] = Date.now(); saveTombs(t);
        return send(res, 200, { ok: true });
      }
    }
    return send(res, 404, { error: 'not found' });
  } catch (e) { console.error(e); return send(res, 500, { error: 'грешка на склада' }) }
});
// ако някой копира файл ръчно в папката (File Station) – обнови индекса
let rescanT; try { fs.watch(DIRS.obj, () => { clearTimeout(rescanT); rescanT = setTimeout(scan, 1500) }) } catch (e) { }
server.listen(PORT, () => console.log('Слуша на', PORT));
