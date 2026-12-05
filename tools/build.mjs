// Build: src/** -> blocks/kids-play-world.sbm (+ .sbmc)
// 식스샵 블록은 하나의 .sbm 파일(<style>/<template>/<script>)이어야 하므로,
// 모듈별 소스를 정해진 순서로 하나의 IIFE 스크립트로 합칩니다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = (p) => path.join(root, 'src', p);
const read = (p) => fs.readFileSync(src(p), 'utf8');

// 로딩 순서 (의존성 순서). 새 모듈/게임을 추가하면 여기에 등록합니다.
export const MODULES = [
  'core/util.js',
  'core/storage.js',
  'core/audio.js',
  'core/speech.js',
  'core/intent.js',
  'core/dialogue.js',
  'art/svg.js',
  'core/character.js',
  'core/anim.js',
  'engines/scope.js',
  'engines/hints.js',
  'engines/drag.js',
  'engines/choice.js',
  'engines/counting.js',
  'engines/assembly.js',
  'engines/exploration.js',
  'games/registry.js',
  'games/robot-build.js',
  'games/rocket-launch.js',
  'games/solar-system.js',
  'games/earth-layers.js',
  'games/numbers.js',
  'games/shopping.js',
  'core/home.js',
  'core/parent.js',
  'core/nav.js',
  'core/app.js',
];
const CONTENT = ['app_settings', 'characters', 'categories', 'games', 'dialogues', 'voice_commands', 'science_contents'];

export function build() {
  const content = {};
  for (const c of CONTENT) content[c] = JSON.parse(read(`content/${c}.json`));
  const body = MODULES.map((m) => `/* ==== ${m} ==== */\n${read(m).trim()}\n`).join('\n');
  const script = `(function (bm) {\n'use strict';\nconst KX = { version: ${JSON.stringify(JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version)} };\nKX.content = ${JSON.stringify(content)};\n${body}\nKX.boot(bm);\n})(bm);`;
  // 스크립트에는 Handlebars 문법이 처리되지 않지만, 안전을 위해 이중 중괄호를 금지합니다.
  if (script.includes('{{')) throw new Error('script must not contain "{{" (Handlebars safety)');
  if (/<\/script/i.test(script)) throw new Error('script must not contain a closing script tag');
  const style = read('block/style.css');
  const template = read('block/template.html');
  const sbm = `<style>\n${style.trim()}\n</style>\n\n<template>\n${template.trim()}\n</template>\n\n<script>\n${script}\n</script>\n`;
  const sbmc = JSON.parse(read('block/settings.json'));
  checkSettings(sbmc);
  fs.mkdirSync(path.join(root, 'blocks'), { recursive: true });
  fs.writeFileSync(path.join(root, 'blocks/kids-play-world.sbm'), sbm);
  fs.writeFileSync(path.join(root, 'blocks/kids-play-world.sbmc'), JSON.stringify(sbmc, null, 2) + '\n');
  return { bytes: Buffer.byteLength(sbm), modules: MODULES.length };
}

// 공식 문서(blockmaker-system-guide)의 세팅 규칙 일부를 빌드 시 점검합니다.
function checkSettings(cfg) {
  const RESERVED = new Set(['new', 'class', 'function', 'this', 'default', 'switch', 'case', 'for', 'var', 'let', 'const', 'if', 'else', 'return', 'delete', 'in', 'do', 'while']);
  const ids = new Set();
  const walk = (list) => {
    for (const s of list) {
      if (s.type === 'TAB') { walk(s.settings); continue; }
      if (['TITLE', 'DESCRIPTION'].includes(s.type)) continue;
      if (!/^[A-Za-z0-9_.]+$/.test(s.id)) throw new Error(`bad setting id ${s.id}`);
      if (RESERVED.has(s.id)) throw new Error(`reserved id ${s.id}`);
      if (ids.has(s.id)) throw new Error(`duplicate id ${s.id}`);
      ids.add(s.id);
      if (s.type === 'RADIO' && s.options.length > 5) throw new Error(`RADIO max 5 options: ${s.id}`);
      if (s.type === 'RANGE') for (const k of ['min', 'max', 'step', 'unit']) if (s[k] === undefined) throw new Error(`RANGE ${s.id} missing ${k}`);
      if (!(s.id in cfg.property)) throw new Error(`property default missing for ${s.id}`);
    }
  };
  const top = cfg.settings;
  if (top.some((s) => s.type === 'TAB') && !top.every((s) => s.type === 'TAB')) throw new Error('TAB must be only top-level type');
  walk(top);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const r = build();
  console.log(`built blocks/kids-play-world.sbm (${(r.bytes / 1024).toFixed(1)} KB, ${r.modules} modules)`);
}
