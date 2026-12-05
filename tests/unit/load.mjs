// 브라우저 없이 순수 로직 모듈(util/intent/dialogue)을 로드하는 헬퍼
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export function loadKX(mods = ['core/util.js', 'core/intent.js', 'core/dialogue.js']) {
  const KX = { content: {} };
  for (const c of ['voice_commands', 'dialogues', 'games', 'characters', 'categories', 'app_settings', 'science_contents']) {
    const f = path.join(root, 'src/content', c + '.json'); if (!fs.existsSync(f)) continue;
    KX.content[c] = JSON.parse(fs.readFileSync(path.join(root, 'src/content', c + '.json'), 'utf8'));
  }
  const ctx = vm.createContext({ KX, console, window: {}, document: {} });
  for (const m of mods) vm.runInContext(fs.readFileSync(path.join(root, 'src', m), 'utf8'), ctx, { filename: m });
  return KX;
}
