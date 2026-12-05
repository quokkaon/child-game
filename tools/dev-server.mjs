// 로컬 개발/테스트용 정적 서버 (식스샵 미리보기 대체용 하네스)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import os from 'node:os';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.css': 'text/css', '.sbm': 'text/plain; charset=utf-8', '.sbmc': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const ALLOW = ['dev', 'blocks', 'node_modules/handlebars/dist'];

// host 기본값은 이 컴퓨터만(127.0.0.1). 같은 와이파이의 휴대폰/태블릿에서 보려면 HOST=0.0.0.0 (npm run dev:phone 또는 --phone)
export function startServer(port = Number(process.env.PORT) || 5173, host = process.env.HOST || (process.argv.includes('--phone') ? '0.0.0.0' : '127.0.0.1')) {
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
  return new Promise((resolve, reject) => {
    server.once('error', (e) => {
      if (e.code === 'EADDRINUSE') console.error(`포트 ${port}를 이미 쓰고 있어요. 앞에서 켠 서버를 Ctrl+C로 끄거나, 다른 포트로 실행하세요 (예: PORT=5174).`);
      reject(e);
    });
    server.listen(port, host, () => resolve(server));
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const s = await startServer().catch(() => process.exit(1));
  const { port, address } = s.address();
  console.log(`dev harness: http://127.0.0.1:${port}/`);
  if (address === '0.0.0.0' || address === '::') {
    const ips = Object.values(os.networkInterfaces()).flat().filter((n) => n && n.family === 'IPv4' && !n.internal).map((n) => n.address);
    console.log('\n같은 와이파이의 휴대폰/태블릿 브라우저에 아래 주소를 입력하세요:');
    for (const ip of ips) console.log(`  http://${ip}:${port}/`);
    console.log('\n※ http 주소라서 휴대폰에서는 마이크(음성 인식)가 막힐 수 있습니다. 터치·음성 출력은 동작합니다.');
    console.log('※ 확인이 끝나면 Ctrl+C로 종료하세요. 같은 와이파이의 다른 기기도 이 주소로 접속할 수 있습니다.');
  }
}
