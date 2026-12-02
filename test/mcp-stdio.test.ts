import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { TOOL_NAMES } from '../src/mcp.ts';
import { respondLine } from '../src/mcp-stdio.ts';

const INIT = JSON.stringify({
  jsonrpc: '2.0', id: 1, method: 'initialize',
  params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '0' } },
});
const LIST = JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' });

test('stdio initialize and tools/list need no secrets and list every tool', async () => {
  const keys = ['REFRESH_TOKEN', 'CONTACT_EMAIL', 'SNAPSHOT_SIGNING_KEY', 'SAME_AS_URLS'] as const;
  const saved = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  for (const key of keys) delete process.env[key];
  const init = JSON.parse(await respondLine(INIT) ?? '') as { result: { serverInfo: { name: string }; protocolVersion: string } };
  assert.equal(init.result.protocolVersion, '2025-06-18');
  assert.equal(init.result.serverInfo.name, 'ReserveWatch');
  const list = JSON.parse(await respondLine(LIST) ?? '') as { result: { tools: { name: string }[] } };
  assert.deepEqual(list.result.tools.map(tool => tool.name), [...TOOL_NAMES]);
  assert.equal(await respondLine('{"jsonrpc":"2.0","method":"notifications/initialized"}'), null);
  assert.equal(await respondLine(''), null);
  for (const key of keys) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
});

test('the stdio process writes only JSON lines on stdout', async () => {
  const proc = spawn(process.execPath, ['--import', 'tsx', 'src/mcp-stdio.ts'], {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    env: { PATH: process.env.PATH, HOME: process.env.HOME },
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  let stdout = '';
  let stderr = '';
  proc.stdout.setEncoding('utf8');
  proc.stderr.setEncoding('utf8');
  proc.stdout.on('data', chunk => { stdout += chunk; });
  proc.stderr.on('data', chunk => { stderr += chunk; });
  proc.stdin.write(INIT + '\n' + LIST + '\n');
  proc.stdin.end();
  const code = await new Promise<number>((resolve, reject) => {
    const timer = setTimeout(() => { proc.kill(); reject(new Error('stdio process hung: ' + stderr)); }, 20000);
    proc.on('exit', c => { clearTimeout(timer); resolve(c ?? 1); });
  });
  assert.equal(code, 0, stderr);
  const lines = stdout.trim().split('\n');
  assert.equal(lines.length, 2);
  const names = (JSON.parse(lines[1]) as { result: { tools: { name: string }[] } }).result.tools.map(tool => tool.name);
  assert.deepEqual(names, [...TOOL_NAMES]);
  assert.equal(stderr.includes('REFRESH_TOKEN'), false);
});
