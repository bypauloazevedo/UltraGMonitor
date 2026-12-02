const fs = require('fs');
const path = require('path');
const os = require('os');
const https = require('https');
const { spawn, execFile } = require('child_process');

// Versão informada ao app-server do Codex. Fora do Electron (testes), usa um valor neutro.
function appVersion() {
  try { return require('electron').app.getVersion(); } catch { return '0.0.0'; }
}

function request(url, headers, body) {
  return new Promise((resolve, reject) => {
    const local = url.startsWith('https://127.0.0.1:');
    const req = https.request(url, { method: body ? 'POST' : 'GET', headers, ...(local ? { rejectUnauthorized: false } : {}) }, res => {
      let text = '';
      res.on('data', chunk => {
        text += chunk;
        if (text.length > 2_000_000) req.destroy(new Error('response'));
      });
      res.on('end', () => {
        if (res.statusCode < 200 || res.statusCode >= 300) {
          reject(new Error(res.statusCode === 401 || res.statusCode === 403 ? 'signin' : res.statusCode === 429 ? 'throttled' : 'unavailable'));
          return;
        }
        try { resolve(JSON.parse(text)); } catch { reject(new Error('response')); }
      });
      res.on('error', () => reject(new Error('unavailable')));
    });
    req.setTimeout(10000, () => req.destroy(new Error('timeout')));
    const deadline = setTimeout(() => req.destroy(new Error('timeout')), 15000);
    req.once('close', () => clearTimeout(deadline));
    req.on('error', error => reject(new Error(['signin', 'throttled', 'timeout'].includes(error.message) ? error.message : 'unavailable')));
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

let cachedCodexExecutable;
async function codexExecutable() {
  const candidates = [cachedCodexExecutable].filter(Boolean);
  for (const folder of (process.env.PATH || '').split(path.delimiter).filter(Boolean)) {
    candidates.push(path.join(folder, process.platform === 'win32' ? 'codex.exe' : 'codex'));
    if (process.platform === 'win32') candidates.push(path.join(folder, 'node_modules/@openai/codex/node_modules/@openai/codex-win32-x64/vendor/x86_64-pc-windows-msvc/codex/codex.exe'));
  }
  if (process.platform === 'win32') {
    candidates.push(path.join(os.homedir(), 'AppData/Local/Programs/Codex/resources/codex.exe'));
  }
  const exists = file => { try { return fs.statSync(file).isFile(); } catch { return false; } };
  const found = candidates.find(exists);
  if (found) { cachedCodexExecutable = found; return found; }
  if (process.platform !== 'win32') return null;
  const script = "@(Get-AppxPackage -Name 'OpenAI.Codex' | Select-Object -ExpandProperty InstallLocation) | ConvertTo-Json -Compress";
  return new Promise(resolve => {
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')], { windowsHide: true, timeout: 10000, maxBuffer: 100000 }, (error, text) => {
      if (error) { resolve(null); return; }
      try {
        const locations = [JSON.parse(text)].flat().filter(folder => typeof folder === 'string' && path.isAbsolute(folder));
        cachedCodexExecutable = locations.map(folder => path.join(folder, 'app/resources/codex.exe')).find(exists);
        resolve(cachedCodexExecutable || null);
      } catch { resolve(null); }
    });
  });
}

async function readCodex() {
  const exe = await codexExecutable();
  if (!exe) throw new Error('install');
  return new Promise((resolve, reject) => {
    const child = spawn(exe, ['app-server', '--listen', 'stdio://'], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    let buffer = '';
    let finished = false;
    const finish = (error, result) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      child.stdin.destroy();
      child.kill();
      if (error) reject(error); else resolve(result);
    };
    const timer = setTimeout(() => finish(new Error('timeout')), 15000);
    const send = value => { if (!child.stdin.destroyed) child.stdin.write(`${JSON.stringify(value)}\n`); };
    child.on('error', () => finish(new Error('install')));
    child.on('exit', () => finish(new Error('unavailable')));
    child.stdin.on('error', () => finish(new Error('unavailable')));
    child.stderr.resume();
    child.stdout.on('data', chunk => {
      buffer += chunk;
      if (buffer.length > 2_000_000) { finish(new Error('response')); return; }
      let end;
      while ((end = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 1);
        let message;
        try { message = JSON.parse(line); } catch { continue; }
        if (message.id === 1) {
          if (message.error) { finish(new Error('unavailable')); return; }
          send({ method: 'initialized' });
          send({ id: 2, method: 'account/rateLimits/read' });
        }
        if (message.id === 2) {
          finish(message.error ? new Error('signin') : null, message.result);
          return;
        }
      }
    });
    send({ id: 1, method: 'initialize', params: { clientInfo: { name: 'ultragmonitor', title: 'UltraGMonitor', version: appVersion() } } });
  });
}

async function readClaude() {
  let credentials;
  try { credentials = JSON.parse(await fs.promises.readFile(path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), '.credentials.json'), 'utf8')); } catch { throw new Error('signin'); }
  const token = credentials.claudeAiOauth?.accessToken;
  if (typeof token !== 'string' || !token) throw new Error('signin');
  // O token de acesso vence em poucas horas e só o Claude Code o renova. Com o arquivo
  // presente, um token vencido ou recusado significa sessão a renovar, não conta desconectada.
  const expiresAt = Number(credentials.claudeAiOauth?.expiresAt);
  if (Number.isFinite(expiresAt) && expiresAt > 0 && expiresAt <= Date.now()) throw new Error('expired');
  return request('https://api.anthropic.com/api/oauth/usage', { Authorization: `Bearer ${token}`, 'anthropic-beta': 'oauth-2025-04-20', Accept: 'application/json', 'User-Agent': 'UltraGMonitor' }).catch(error => { throw error.message === 'signin' ? new Error('expired') : error; });
}

function antigravityServer() {
  return new Promise((resolve, reject) => {
    const script = "$p = Get-CimInstance Win32_Process -Filter \"Name = 'language_server.exe' OR Name = 'language_server_windows_x64.exe'\" | Where-Object { $_.ExecutablePath -match 'antigravity' }; $p | ForEach-Object { $c = $_.CommandLine; $port = [regex]::Match($c, '--https_server_port[= ]+\"?(\\d+)').Groups[1].Value; $token = [regex]::Match($c, '--csrf_token[= ]+\"?([^\" ]+)').Groups[1].Value; @{ port = [int]$port; token = $token } } | ConvertTo-Json -Compress";
    const exe = process.platform === 'win32' ? 'powershell.exe' : 'ps';
    const args = process.platform === 'win32' ? ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')] : ['-axo', 'args='];
    execFile(exe, args, { windowsHide: true, timeout: 10000, maxBuffer: 1_000_000 }, (error, text) => {
      if (error) { reject(new Error('open')); return; }
      try {
        let servers;
        if (process.platform === 'win32') servers = [JSON.parse(text)].flat();
        else servers = text.split('\n').filter(line => /antigravity.*language_server|language_server.*antigravity/i.test(line)).map(line => ({ port: Number(line.match(/--https_server_port[= ]+(\d+)/)?.[1]), token: line.match(/--csrf_token[= ]+([^ ]+)/)?.[1] }));
        const server = servers.find(value => Number.isInteger(value?.port) && value.port > 0 && value.port < 65536 && typeof value.token === 'string' && value.token.length < 1000);
        if (!server) throw new Error(servers.some(value => value && typeof value === 'object') ? 'unsupported' : 'open');
        resolve(server);
      } catch (failure) { reject(new Error(failure.message === 'unsupported' ? 'unsupported' : 'open')); }
    });
  });
}

async function readAntigravity() {
  const candidates = process.platform === 'win32' ? [path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData/Local'), 'agy/bin/agy.exe')] : [path.join(os.homedir(), '.local/bin/agy')];
  candidates.push(...(process.env.PATH || '').split(path.delimiter).filter(folder => path.isAbsolute(folder)).map(folder => path.join(folder, process.platform === 'win32' ? 'agy.exe' : 'agy')));
  const exe = candidates.find(file => { try { return fs.statSync(file).isFile(); } catch { return false; } });
  if (exe) return new Promise((resolve, reject) => {
    const options = {
      cwd: os.homedir(),
      env: { ...process.env, AGY_CLI_DISABLE_AUTO_UPDATE: 'true' },
      windowsHide: true,
      timeout: 20000,
      maxBuffer: 2_000_000,
    };
    execFile(exe, ['--print', '/usage', '--output-format', 'json', '--log-file', process.platform === 'win32' ? 'NUL' : '/dev/null'], options, (error, text, stderr) => {
      let data;
      try { data = JSON.parse(text); } catch {}
      if (error || data?.status !== 'SUCCESS') {
        const reason = `${data?.error || ''} ${stderr || ''}`;
        reject(new Error(error?.killed ? 'timeout' : /sign.?in|log.?in|authentica|credential/i.test(reason) ? 'signin' : /rate.?limit|too many|429/i.test(reason) ? 'throttled' : 'unavailable'));
        return;
      }
      if (data.command?.name !== 'usage' || data.num_turns !== 0 || !Array.isArray(data.command?.data?.groups)) { reject(new Error('response')); return; }
      resolve({ groups: data.command.data.groups });
    });
  });
  const server = await antigravityServer();
  return request(`https://127.0.0.1:${server.port}/exa.language_server_pb.LanguageServerService/GetUserStatus`, { 'Content-Type': 'application/json', 'Connect-Protocol-Version': '1', 'X-Codeium-Csrf-Token': server.token }, { metadata: { ideName: 'antigravity', extensionName: 'antigravity' } });
}

const connections = new Map();
function connect(provider) {
  if (connections.has(provider)) return connections.get(provider);
  const task = (async () => {
    const exe = provider === 'codex' ? await codexExecutable() : provider === 'claude' ? [path.join(os.homedir(), '.local/bin', process.platform === 'win32' ? 'claude.exe' : 'claude'), ...(process.env.PATH || '').split(path.delimiter).filter(Boolean).map(folder => path.join(folder, process.platform === 'win32' ? 'claude.exe' : 'claude'))].find(file => fs.existsSync(file)) : null;
    if (!exe) return false;
    if (provider === 'codex' && await new Promise(resolve => execFile(exe, ['login', 'status'], { windowsHide: true, timeout: 10000, maxBuffer: 100000 }, error => resolve(!error)))) return true;
    return new Promise(resolve => {
      const child = spawn(exe, provider === 'claude' ? ['auth', 'login'] : ['login'], { windowsHide: true, stdio: ['ignore', 'ignore', 'ignore'] });
      const timer = setTimeout(() => { child.kill(); resolve(false); }, 180000);
      child.on('error', () => { clearTimeout(timer); resolve(false); });
      child.on('exit', code => { clearTimeout(timer); resolve(code === 0); });
    });
  })().finally(() => connections.delete(provider));
  connections.set(provider, task);
  return task;
}

module.exports = { readCodex, readClaude, readAntigravity, connect };
