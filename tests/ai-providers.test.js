const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const { EventEmitter } = require('node:events');
const { PassThrough } = require('node:stream');

function codexProvider({ logged = true, missing = false } = {}) {
  const calls = [];
  let location = 'C:/Program Files/WindowsApps/OpenAI.Codex_1_x64__pacote';
  const module = { exports: {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/main/ai-providers.js'), 'utf8'), {
    module, Buffer, setTimeout, clearTimeout,
    process: { platform: 'win32', env: { PATH: '' } },
    require: name => name === 'fs' ? { statSync: file => { if (missing || file.replaceAll('\\', '/') !== `${location}/app/resources/codex.exe`) throw new Error('ausente'); return { isFile: () => true }; } } : name === 'path' ? path.win32 : name === 'os' ? { homedir: () => 'C:/usuario' } : name === 'child_process' ? {
      execFile: (exe, args, options, callback) => {
        calls.push({ exe, args: Array.from(args), options });
        setImmediate(() => callback(exe === 'powershell.exe' || logged ? null : new Error('signin'), JSON.stringify([location])));
      },
      spawn: (exe, args, options) => {
        calls.push({ exe, args: Array.from(args), options });
        const child = new EventEmitter();
        child.stdin = new PassThrough(); child.stdout = new PassThrough(); child.stderr = new PassThrough(); child.kill = () => {};
        child.stdin.on('data', chunk => {
          const message = JSON.parse(chunk.toString());
          if (message.id) setImmediate(() => child.stdout.write(JSON.stringify({ id: message.id, result: message.id === 2 ? { rateLimits: { primary: { usedPercent: 70, windowDurationMins: 10080 } } } : {} }) + '\n'));
        });
        if (args[0] === 'login') setImmediate(() => child.emit('exit', 0));
        return child;
      },
    } : require(name),
  });
  return { ...module.exports, calls, update: () => { location = location.replace('_1_', '_2_'); } };
}

test('Codex da Store é localizado pelo registro do usuário sem listar WindowsApps', async () => {
  const api = codexProvider();
  assert.equal((await api.readCodex()).rateLimits.primary.usedPercent, 70);
  const lookup = api.calls.find(call => call.exe === 'powershell.exe');
  assert.match(Buffer.from(lookup.args.at(-1), 'base64').toString('utf16le'), /Get-AppxPackage -Name 'OpenAI.Codex'/);
  assert.equal(lookup.options.windowsHide, true);
  assert.ok(api.calls.some(call => call.args[0] === 'app-server' && call.options.windowsHide));
  await api.readCodex();
  assert.equal(api.calls.filter(call => call.exe === 'powershell.exe').length, 1);
  api.update();
  await api.readCodex();
  assert.equal(api.calls.filter(call => call.exe === 'powershell.exe').length, 2, 'A atualização da Store precisa invalidar o caminho antigo');
});

test('Entrar no Codex reaproveita o login existente e só abre fluxo de login quando necessário', async () => {
  for (const logged of [true, false]) {
    const api = codexProvider({ logged });
    const first = api.connect('codex');
    assert.equal(api.connect('codex'), first);
    assert.equal(await first, true);
    assert.equal(api.calls.some(call => call.args.length === 1 && call.args[0] === 'login'), !logged);
  }
  const absent = codexProvider({ missing: true });
  await assert.rejects(absent.readCodex(), /install/);
  assert.equal(await absent.connect('codex'), false);
});

function provider(response, error = null, stderr = '') {
  const calls = [];
  const module = { exports: {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/main/ai-providers.js'), 'utf8'), {
    module, Buffer, setTimeout, clearTimeout,
    process: { platform: 'win32', env: Object.freeze({ LOCALAPPDATA: 'C:/usuario/AppData/Local', PATH: '' }) },
    require: name => name === 'fs' ? { statSync: file => { if (!file.endsWith('agy.exe')) throw new Error('ausente'); return { isFile: () => true }; } } : name === 'path' ? path.win32 : name === 'os' ? { homedir: () => 'C:/usuario' } : name === 'child_process' ? {
      execFile: (exe, args, options, callback) => { calls.push({ exe, args, options }); setImmediate(() => callback(error, typeof response === 'string' ? response : JSON.stringify(response), stderr)); },
    } : require(name),
  });
  return { read: module.exports.readAntigravity, calls };
}

test('Consulta do Antigravity executa somente /usage e devolve só os grupos de cota', async () => {
  const groups = [{ name: 'Gemini Models', buckets: [{ id: 'gemini-weekly', window: 'weekly', remaining_fraction: .6 }] }];
  const reader = provider({ status: 'SUCCESS', num_turns: 0, email: 'privado', command: { name: 'usage', data: { groups, account: 'privado' } } });
  assert.deepEqual(JSON.parse(JSON.stringify(await reader.read())), { groups });
  assert.deepEqual(Array.from(reader.calls[0].args), ['--print', '/usage', '--output-format', 'json', '--log-file', 'NUL']);
  assert.equal(reader.calls[0].options.windowsHide, true);
  assert.equal(reader.calls[0].options.cwd, 'C:/usuario');
  assert.deepEqual({ ...reader.calls[0].options.env }, {
    LOCALAPPDATA: 'C:/usuario/AppData/Local',
    PATH: '',
    AGY_CLI_DISABLE_AUTO_UPDATE: 'true',
  });
});

test('Antigravity rejeita uma resposta de modelo ou outro comando como leitura de cota', async () => {
  for (const response of ['não é JSON', { status: 'SUCCESS', num_turns: 1, command: { name: 'usage', data: { groups: [] } } }, { status: 'SUCCESS', num_turns: 0, command: { name: 'models', data: { groups: [] } } }, { status: 'SUCCESS', num_turns: 0, command: { name: 'usage', data: { groups: null } } }]) {
    await assert.rejects(provider(response).read(), /^(Error: )?(response|unavailable)$/);
  }
});

test('Antigravity identifica entrada, limite e timeout sem expor a mensagem privada', async () => {
  for (const [message, error, expected] of [['authentication required: segredo', null, 'signin'], ['429 Too many requests: segredo', null, 'throttled'], ['segredo', { killed: true }, 'timeout'], ['segredo', { code: 1 }, 'unavailable']]) {
    await assert.rejects(provider({ status: 'ERROR', error: message }, error).read(), failure => failure.message === expected && !failure.message.includes('segredo'));
  }
});

function claudeProvider(credentials, statusCode = 200) {
  const requests = [];
  const module = { exports: {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/main/ai-providers.js'), 'utf8'), {
    module, Buffer, setTimeout, clearTimeout,
    process: { platform: 'win32', env: { PATH: '' } },
    require: name => name === 'path' ? path.win32 : name === 'os' ? { homedir: () => 'C:/usuario' } : name === 'fs' ? { promises: { readFile: async () => { if (!credentials) throw new Error('ausente'); return JSON.stringify(credentials); } } } : name === 'https' ? {
      request: (url, options, callback) => {
        requests.push({ url, options });
        const req = new EventEmitter();
        req.setTimeout = () => {}; req.write = () => {}; req.destroy = () => {};
        req.end = () => setImmediate(() => {
          const res = new EventEmitter();
          res.statusCode = statusCode;
          callback(res);
          res.emit('data', JSON.stringify({ five_hour: { utilization: 12 } }));
          res.emit('end');
          req.emit('close');
        });
        return req;
      },
    } : require(name),
  });
  return { read: module.exports.readClaude, requests };
}

test('Claude diferencia conta desconectada de sessão vencida', async () => {
  await assert.rejects(claudeProvider(null).read(), /^Error: signin$/);
  const expired = claudeProvider({ claudeAiOauth: { accessToken: 'segredo', expiresAt: Date.now() - 1000 } });
  await assert.rejects(expired.read(), /^Error: expired$/);
  assert.equal(expired.requests.length, 0, 'Um token vencido não pode ser enviado');
  await assert.rejects(claudeProvider({ claudeAiOauth: { accessToken: 'segredo', expiresAt: Date.now() + 60000 } }, 401).read(), /^Error: expired$/);
  const valid = claudeProvider({ claudeAiOauth: { accessToken: 'segredo', expiresAt: Date.now() + 60000 } });
  assert.equal((await valid.read()).five_hour.utilization, 12);
  assert.equal(valid.requests[0].options.headers.Authorization, 'Bearer segredo');
});
