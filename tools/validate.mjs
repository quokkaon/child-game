// Runs the official Sixshop block dev kit (as-is, via npx) over stdio and calls its validation tool.
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const transport = new StdioClientTransport({
  command: 'npx', args: ['-y', '@sixshop/mcp-block-dev-kit@1.1.2'],
  env: { ...process.env, PROJECT_ROOT: root },
});
const client = new Client({ name: 'kids-play-validate', version: '0.1.0' });
await client.connect(transport);
const { tools } = await client.listTools();
const mode = process.argv[2] || 'validate';
if (mode === 'list') {
  for (const t of tools) console.log(t.name, '\n  ', (t.description || '').slice(0, 300), '\n  ', JSON.stringify(t.inputSchema));
} else {
  const v = tools.find((t) => /valid/i.test(t.name));
  if (!v) {
    // @sixshop/mcp-block-dev-kit@1.1.2 제공 도구: start_preview, stop_preview, get_mcp_guides, get_block_reference (검증 전용 도구 없음)
    console.log('공식 키트에 검증 전용 도구가 없습니다. 제공 도구:', tools.map((t) => t.name).join(', '));
    console.log('정적 검증은 tools/build.mjs(설정 ID·RADIO·RANGE·기본값·{{ 금지 등)가 수행합니다. 미리보기는 start_preview(storeId 필요)로 확인하세요.');
    await client.close();
    process.exit(0);
  }
  const props = Object.keys(v.inputSchema?.properties || {});
  const arg = {};
  for (const p of props) if (/path|file|block/i.test(p)) arg[p] = process.argv[3] || 'kids-play-world';
  const res = await client.callTool({ name: v.name, arguments: arg });
  console.log(JSON.stringify(res, null, 2));
  if (res.isError) process.exitCode = 1;
}
await client.close();
