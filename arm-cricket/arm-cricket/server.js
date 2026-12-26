// Run: node server.js   (no npm install needed)
const http = require('http'), fs = require('fs'), path = require('path');
const rooms = {};
const int = (v, lo, hi, d) => Number.isInteger(v) && v >= lo && v <= hi ? v : d;
const seed = () => Math.floor(Math.random() * 1e9);

function sync(m) {
  const code = String(m.room).slice(0, 12), id = String(m.id).slice(0, 20), now = Date.now();
  const key = 'r:' + code;
  let r = rooms[key];
  const active = () => Object.values(r.players).filter(p => now - p.seen < 20000);
  if (!r || !active().length)
    r = rooms[key] = { round: 1, seed: seed(), overs: int(m.overs, 1, 20, 2), diff: int(m.diff, 0, 2, 1), players: {} };
  if (m.next === r.round && active().every(p => p.done)) { r.round++; r.seed = seed(); r.players = {}; }
  const fresh = m.round !== r.round;
  r.players[id] = {
    name: String(m.name).slice(0, 14), seen: now, tag: id.slice(0, 4), country: String(m.country || '').slice(0, 3),
    runs: fresh ? 0 : int(m.runs, 0, 9999, 0), wkts: fresh ? 0 : int(m.wkts, 0, 10, 0),
    balls: fresh ? 0 : int(m.balls, 0, 120, 0), done: !fresh && !!m.done,
    fours: fresh ? 0 : int(m.fours, 0, 120, 0), sixes: fresh ? 0 : int(m.sixes, 0, 120, 0)
  };
  return { round: r.round, seed: r.seed, overs: r.overs, diff: r.diff, players: active() };
}

// player progress is kept in save.json next to this file
const FILE = path.join(__dirname, 'save.json');
let saves = {};
try { saves = JSON.parse(fs.readFileSync(FILE, 'utf8')); }
catch (e) { if (e.code !== 'ENOENT') fs.copyFileSync(FILE, FILE + '.broken'); }
function profile(m) {
  const key = 'p:' + String(m.key).slice(0, 24);
  if (m.data && typeof m.data === 'object') {
    saves[key] = m.data;
    fs.writeFileSync(FILE + '.tmp', JSON.stringify(saves));
    fs.renameSync(FILE + '.tmp', FILE);
  }
  return saves[key] || null;
}

http.createServer((req, res) => {
  if (req.method === 'POST' && (req.url === '/sync' || req.url === '/profile')) {
    let body = '';
    req.on('data', d => { body += d; if (body.length > 4000) req.destroy(); });
    req.on('end', () => {
      try {
        const out = JSON.stringify((req.url === '/sync' ? sync : profile)(JSON.parse(body)));
        res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(out);
      } catch { res.writeHead(400); res.end(); }
    });
    return;
  }
  fs.readFile(path.join(__dirname, 'index.html'), (e, html) => {
    res.writeHead(e ? 500 : 200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(e ? 'index.html must be next to server.js' : html);
  });
}).listen(3000, () => console.log('Game running: http://localhost:3000'));
