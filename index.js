// Сайт приложений Zetfrick: отдаёт файлы из public/, включая /app-ads.txt. Зависимостей нет.
const http = require('http');
const fs = require('fs');
const path = require('path');
const raffleState = require('./raffle');

const PORT = Number(process.env.PORT) || 3000;
const ROOT = path.join(__dirname, 'public');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
};

// Файлов мало, поэтому все читаются в память при старте; отдаётся только то, что есть в этом списке.
const files = new Map();
for (const entry of fs.readdirSync(ROOT, { recursive: true })) {
  const name = String(entry).split(path.sep).join('/');
  const type = TYPES[path.extname(name)];
  if (type) files.set('/' + name, { type, body: fs.readFileSync(path.join(ROOT, name)) });
}
files.set('/', files.get('/index.html'));
files.set('/rozygrysh', files.get('/rozygrysh/index.html'));
files.set('/rozygrysh/', files.get('/rozygrysh/index.html'));
files.set('/privacy', files.get('/privacy.html'));
files.set('/privacy-elementarno', files.get('/privacy-elementarno.html'));

http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' });
    return res.end();
  }
  if (url === '/rozygrysh/state') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify(raffleState()));
  }
  const file = url === '/health' ? { type: TYPES['.txt'], body: Buffer.from('ok') } : files.get(url);
  const body = file ? file.body : Buffer.from('Страница не найдена');
  res.writeHead(file ? 200 : 404, {
    'Content-Type': file ? file.type : TYPES['.txt'],
    'Content-Length': body.length,
    'Cache-Control': /\.(webp|png|jpg|svg|woff2)$/.test(url) ? 'public, max-age=86400' : 'public, max-age=300',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(req.method === 'HEAD' ? undefined : body);
}).listen(PORT, '0.0.0.0', () => console.log(`Сайт запущен, порт ${PORT}, файлов: ${files.size}`));
