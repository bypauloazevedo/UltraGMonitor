const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { configureDevData } = require('../src/main/dev-data');
const storage = require('../src/main/atomic-json');

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ultragmonitor-dados-'));
  assert.equal(path.dirname(path.resolve(root)), path.resolve(os.tmpdir()));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const home = path.join(root, 'usuario');
  const appData = path.join(home, 'AppData', 'Roaming');
  const original = path.join(appData, 'UltraGMonitor');
  const cached = path.join(home, 'AppData', 'Local', 'Packages', 'Ambiente.Teste', 'LocalCache', 'Roaming', 'UltraGMonitor');
  const app = { isPackaged: false, getPath: name => ({ home, appData, userData: original })[name], setPath: (name, value) => { assert.equal(name, 'userData'); app.selected = value; } };
  const save = (directory, value, time) => {
    const file = path.join(directory, 'settings.json');
    storage.write(file, value);
    fs.utimesSync(file, new Date(time), new Date(time));
    return file;
  };
  return { app, root, home, original, cached, save };
}

test('Teste usa uma pasta única e recupera os perfis e o desktop da configuração mais recente', t => {
  const f = fixture(t);
  const position = { displayId: 1, anchorX: 'right', anchorY: 'top', offsetX: 16, offsetY: 16 };
  const profile = { executable: 'C:\\Jogos\\Tibia\\client.exe', name: 'Tibia', position: { ...position, offsetY: 400 } };
  f.save(f.original, { layout: 'compact', position: { ...position, offsetX: 555 } }, '2026-11-01');
  f.save(f.cached, { layout: 'compact', rememberGamePositions: true, gamePositions: [profile], position }, '2026-11-02');
  const result = configureDevData(f.app, 'win32');
  assert.equal(f.app.selected, path.join(f.home, 'Aplicativos', 'UltraGMonitor-Teste', 'Dados'));
  assert.equal(result.source, path.join(f.cached, 'settings.json'));
  const migrated = storage.read(path.join(result.directory, 'settings.json')).value;
  assert.deepEqual(migrated.position, position);
  assert.deepEqual(migrated.gamePositions, [profile]);
  assert.equal(migrated.rememberGamePositions, true);
});

test('Reabrir por outro caminho mantém a pasta única e não substitui as preferências por uma cópia antiga', t => {
  const f = fixture(t);
  f.save(f.original, { layout: 'compact', rememberGamePositions: true }, '2026-11-01');
  const first = configureDevData(f.app, 'win32');
  storage.write(path.join(first.directory, 'settings.json'), { layout: 'bar', rememberGamePositions: true });
  f.save(f.cached, { layout: 'card', rememberGamePositions: false }, '2026-11-08');
  const reopened = configureDevData(f.app, 'win32');
  assert.equal(reopened.source, null);
  assert.deepEqual(storage.read(path.join(reopened.directory, 'settings.json')).value, { layout: 'bar', rememberGamePositions: true });
});

test('Migração ignora arquivo corrompido e recupera uma configuração válida', t => {
  const f = fixture(t);
  f.save(f.original, { layout: 'compact' }, '2026-11-01');
  fs.mkdirSync(f.cached, { recursive: true });
  fs.writeFileSync(path.join(f.cached, 'settings.json'), '{quebrou');
  const result = configureDevData(f.app, 'win32');
  assert.deepEqual(storage.read(path.join(result.directory, 'settings.json')).value, { layout: 'compact' });
});

test('Instalação publicada e Linux preservam sua pasta de configuração', t => {
  for (const [isPackaged, platform] of [[true, 'win32'], [false, 'linux']]) {
    const f = fixture(t);
    f.app.isPackaged = isPackaged;
    assert.equal(configureDevData(f.app, platform), null);
    assert.equal(f.app.selected, undefined);
    assert.equal(fs.existsSync(f.home), false);
  }
});
