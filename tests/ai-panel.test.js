const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { EventEmitter } = require('node:events');

test('Lateral mantém a borda, abre sem foco e preserva o lugar do painel normal', () => {
  class Window extends EventEmitter {
    constructor(options) { super(); this.options = options; this.bounds = { x: 0, y: 0, width: options.width, height: options.height }; this.visible = false; this.sent = []; this.webContents = { send: (...args) => this.sent.push(args) }; }
    setAlwaysOnTop() {}
    setContentProtection(value) { this.protected = value; }
    setIgnoreMouseEvents(value) { this.ignoring = value; }
    moveTop() { this.raised = true; }
    setMinimumSize() {}
    setResizable(value) { this.resizable = value; }
    setShape(value) { this.shape = value; }
    setMaximumSize() {}
    setSkipTaskbar() {}
    loadFile(_file, options) { this.query = options?.query; }
    isDestroyed() { return false; }
    getBounds() { return this.bounds; }
    setBounds(bounds) { this.bounds = bounds; }
    showInactive() { this.visible = true; this.emit('show'); }
    isVisible() { return this.visible; }
    hide() { this.visible = false; this.focused = false; }
    focus() { this.focused = true; }
    isFocused() { return this.focused === true; }
    close() { this.emit('closed'); }
    destroy() { this.visible = false; this.emit('closed'); }
  }
  const timers = new Map();
  const screen = new EventEmitter();
  const area = { x: -1920, y: -100, width: 1920, height: 1040 };
  screen.getPrimaryDisplay = screen.getDisplayMatching = () => ({ workArea: area });
  let cursor = { x: -500, y: 900 };
  screen.getCursorScreenPoint = () => cursor;
  const normal = { x: -1300, y: 40, width: 300, height: 350 };
  const preferences = { layout: 'dock', aiUsage: { enabled: true, mode: 'separate', style: 'compact', edge: 'right' }, aiUsageBounds: normal, position: { offsetX: 12 }, dock: { offsetX: 80 } };
  const preserved = JSON.stringify([preferences.position, preferences.dock, normal]);
  const module = { exports: {} };
  const intervals = new Map();
  new Function('require', 'module', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', fs.readFileSync(path.resolve(__dirname, '../src/main/ai-panel.js'), 'utf8'))(
    name => name === 'electron' ? { BrowserWindow: Window, screen } : { asset: () => 'icon', preload: () => 'preload', page: () => 'ai' }, module,
    (fn, ms) => { const id = {}; timers.set(id, { fn, ms }); return id; }, id => timers.delete(id),
    (fn, ms) => { const id = {}; intervals.set(id, { fn, ms }); return id; }, id => intervals.delete(id),
  );
  const panel = new module.exports.AiPanel({ get: () => preferences, update: patch => Object.assign(preferences, patch) });
  panel.refreshVisibility(); panel.resizeContent(350); panel.win.emit('ready-to-show');
  assert.deepEqual(panel.win.bounds, normal);
  preferences.aiUsage.mode = 'lateral'; panel.refreshVisibility(); panel.resizeContent(270); panel.win.emit('ready-to-show');
  assert.equal(panel.win.options.transparent, true, 'O fundo fora da faixa precisa ser transparente');
  assert.equal(panel.win.options.backgroundColor, '#00000000');
  assert.equal(panel.win.bounds.width, 4, 'A barra precisa iniciar recolhida');
  assert.equal(panel.win.bounds.x, -4);
  assert.equal(panel.win.ignoring, true, 'A janela recolhida precisa deixar os cliques passarem');
  cursor = { x: -3, y: panel.win.bounds.y + 20 };
  panel.checkPointer();
  assert.equal(panel.win.bounds.width, 64);
  assert.equal(panel.win.bounds.x, -64);
  const rail = { ...panel.win.bounds };
  assert.equal(panel.win.ignoring, false);
  assert.equal(panel.win.focused, undefined, 'Detectar o cursor não pode ativar a janela');
  panel.setExpanded({ open: true, provider: 'codex' });
  assert.deepEqual(panel.detailWin.query, { detail: '1' });
  assert.equal(panel.detailWin.visible, false, 'Detalhes em branco não devem aparecer');
  panel.detailWin.emit('ready-to-show'); panel.resizeContent(250, panel.detailWin.webContents);
  assert.equal(panel.detailWin.visible, true);
  assert.equal(panel.detailWin.focused, undefined, 'Hover não pode tirar foco do jogo');
  assert.ok(panel.detailWin.bounds.x + panel.detailWin.bounds.width < rail.x);
  assert.equal(panel.detailWin.bounds.y, rail.y, 'O topo dos detalhes precisa alinhar com o topo da barra');
  assert.deepEqual(panel.win.bounds, rail, 'Abrir detalhes deslocou a barra');
  panel.setExpanded({ open: false });
  assert.equal([...timers.values()].some(timer => timer.ms === 120), true);
  panel.setExpanded({ open: true });
  assert.equal(timers.size, 0, 'Entrar nos detalhes não cancelou o fechamento');
  panel.setExpanded({ open: true, provider: 'codex', focus: true });
  assert.equal(panel.detailWin.focused, true);
  panel.setHovered(panel.detailWin.webContents, true);
  panel.setExpanded({ open: false });
  const closing = [...timers.entries()].find(([, timer]) => timer.ms === 120);
  timers.delete(closing[0]); closing[1].fn();
  assert.equal(panel.detailWin.visible, true, 'Os detalhes fecharam com o cursor dentro deles');
  panel.setHovered(panel.detailWin.webContents, false);
  panel.setExpanded({ open: false });
  const returningToRail = [...timers.entries()].find(([, timer]) => timer.ms === 120);
  timers.delete(returningToRail[0]); returningToRail[1].fn();
  assert.equal(panel.detailWin.visible, false, 'Voltar à lateral fora dos logos precisa fechar o card mesmo após clicar nele');
  assert.equal(panel.win.bounds.width, 64);
  panel.setCapturing(true); panel.setContentProtection(true);
  assert.ok(panel.win.ignoring && panel.detailWin.ignoring && panel.win.protected && panel.detailWin.protected);
  panel.setCapturing(false);
  preferences.aiUsage.edge = 'left'; panel.refreshVisibility();
  assert.equal(panel.win.bounds.x, area.x);
  assert.ok(panel.detailWin.bounds.x > area.x + 64);
  panel.win.bounds.y = 100; panel.win.emit('moved');
  [...timers.values()].find(timer => timer.ms === 250).fn();
  assert.equal(preferences.aiLateralBounds.y, 100);
  assert.equal(preferences.aiLateralBounds.width, 64);
  panel.setExpanded({ open: false, immediate: true });
  assert.equal(panel.detailWin.visible, false);
  panel.setHovered(panel.win.webContents, false);
  const collapse = [...timers.entries()].find(([, timer]) => timer.ms === 320);
  panel.setHovered(panel.detailWin.webContents, true);
  assert.equal(timers.has(collapse[0]), false, 'Entrar nos detalhes não cancelou o recolhimento');
  panel.setHovered(panel.detailWin.webContents, false);
  const inactive = [...timers.entries()].find(([, timer]) => timer.ms === 320);
  timers.delete(inactive[0]); inactive[1].fn();
  assert.equal(panel.win.bounds.width, 4);
  assert.equal(panel.win.bounds.x, area.x);
  assert.equal(panel.boundsToSave().width, 64, 'O tamanho temporário recolhido não pode substituir a posição da barra aberta');
  panel.setHovered(panel.win.webContents, true);
  assert.equal(panel.win.bounds.width, 64);
  preferences.aiUsage.mode = 'separate'; panel.refreshVisibility(); panel.resizeContent(350); panel.win.emit('ready-to-show');
  assert.equal(panel.win.options.transparent, false);
  assert.deepEqual(panel.win.bounds, normal);
  assert.equal(JSON.stringify([preferences.position, preferences.dock, preferences.aiUsageBounds]), preserved);
  panel.stop();
  assert.equal(intervals.size, 0, 'O acompanhamento do cursor precisa parar fora do Lateral');
});
