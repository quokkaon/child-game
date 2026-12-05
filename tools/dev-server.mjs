// 로컬 개발/테스트용 정적 서버 (식스샵 미리보기 대체용 하네스)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.css': 'text/css', '.sbm': 'text/plain; charset=utf-8', '.sbmc': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const ALLOW = ['dev', 'blocks', 'node_modules/handlebars/dist'];

export function startServer(port = Number(process.env.PORT) || 5173) {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p === '/') p = '/dev/index.html';
    const file = path.normalize(path.join(root, p));
    const rel = path.relative(root, file);
    if (!ALLOW.some((a) => rel.startsWith(a)) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404); res.end('not found'); return;
    }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const s = await startServer();
  console.log(`dev harness: http://127.0.0.1:${s.address().port}/`);
}
