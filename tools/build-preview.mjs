// 식스샵 없이 휴대폰에서 바로 열어 볼 수 있는 단일 HTML 미리보기를 만듭니다.
// blocks/kids-play-world.sbm(.sbmc)을 읽어 template/style을 기본 설정값으로 미리 렌더링하고,
// 최소한의 bm 흉내(localStorage만, bm.call 없음)와 블록 스크립트를 한 파일에 넣습니다.
// 출력: preview/index.html (커밋하지 않음). 실제 식스샵 동작 검증을 대신하지 않습니다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const Handlebars = createRequire(import.meta.url)('handlebars');
const sbm = fs.readFileSync(path.join(root, 'blocks/kids-play-world.sbm'), 'utf8');
const sbmc = JSON.parse(fs.readFileSync(path.join(root, 'blocks/kids-play-world.sbmc'), 'utf8'));

const pick = (tag) => { const m = sbm.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>\\s*(?=<|$)`)); return m ? m[1] : ''; };
const scriptSrc = sbm.slice(sbm.lastIndexOf('<script>') + 8, sbm.lastIndexOf('</script>'));
if (/<\/script/i.test(scriptSrc)) throw new Error('script contains </script');

Handlebars.registerHelper('eq', (a, b) => a === b);
Handlebars.registerHelper('defaultTo', (v, d) => (v === null || v === undefined ? d : v));
const property = { ...sbmc.property, displayMode: 'fullscreen', tryFullscreen: false };
const context = { id: 'preview-block-1', property };
const css = Handlebars.compile(pick('style'))(context);
const tpl = Handlebars.compile(pick('template'))(context);

const shim = `
(function () {
  var container = document.getElementById('block');
  var prefix = 'bm:preview-block-1:';
  function store(s) {
    var mem = {};
    return {
      getItem: function (k) { try { var v = s.getItem(prefix + k); return v === null ? null : JSON.parse(v); } catch (e) { return k in mem ? mem[k] : null; } },
      setItem: function (k, v) { try { s.setItem(prefix + k, JSON.stringify(v)); } catch (e) { mem[k] = v; } },
      removeItem: function (k) { try { s.removeItem(prefix + k); } catch (e) { delete mem[k]; } }
    };
  }
  var ls = null, ss = null;
  try { ls = window.localStorage; ss = window.sessionStorage; } catch (e) {}
  var none = { getItem: function () { throw new Error('no storage'); }, setItem: function () { throw new Error('no storage'); }, removeItem: function () {} };
  window.bm = {
    container: container,
    context: ${JSON.stringify(context)},
    onContextChange: null, onDestroy: null,
    apply: function () {},
    localStorage: store(ls || none),
    sessionStorage: store(ss || none),
    call: function () { return Promise.reject(new Error('미리보기에서는 bm.call을 쓰지 않습니다')); },
    do: function () { return Promise.resolve(); }
  };
})();`;

const html = `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>키즈 플레이 월드 미리보기</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<style>
/*
 VOICE: 아이용 놀이 앱 그대로 — 미리보기 전용 장식 없음
 IDEA: 식스샵 블록을 전체 화면으로 띄운 것과 같은 모습
 PICTURE: 앱 자체(탐험기지 홈)
 COLOUR and TYPE: 블록 기본 테마, Pretendard
 LAYOUT: 블록이 화면 전체를 채움
*/
:root { color-scheme: light; --font-family-body: 'Pretendard Variable', Pretendard, system-ui, sans-serif; --font-family-heading: 'Pretendard Variable', Pretendard, system-ui, sans-serif; --font-weight-body: 500; --font-weight-heading: 800; }
html, body { margin: 0; height: 100%; background: #1B2A6B; overflow: hidden; }
${css}
</style>
</head>
<body>
<div id="block" class="bm-block-container" data-block-id="preview-block-1">${tpl}</div>
<script>${shim}</script>
<script>{
try {
(function (bm) {
${scriptSrc}
})(window.bm);
} catch (e) { console.error('[preview]', e); }
}</script>
</body>
</html>
`;
fs.mkdirSync(path.join(root, 'preview'), { recursive: true });
fs.writeFileSync(path.join(root, 'preview/index.html'), html);
console.log(`built preview/index.html (${(html.length / 1024).toFixed(1)} KB)`);
