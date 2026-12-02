const { app, BrowserWindow, ipcMain, screen } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert/strict');
app.disableHardwareAcceleration();
app.on('window-all-closed', () => {});
const output = fs.mkdtempSync(path.join(os.tmpdir(), 'ugm-lateral-nativo-'));
app.setPath('userData', path.join(output, 'dados'));
const settings = require('../src/main/settings');
const windows = [];
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(check) { for (let i = 0; i < 150; i++) { if (await check()) return; await wait(25); } throw new Error('A janela não terminou de carregar'); }
app.whenReady().then(async () => {
  try {
    settings.load(); settings.update({ aiUsage: { enabled: true, mode: 'lateral', edge: 'right' } });
    const data = { providers: [{ id: 'codex', name: 'Codex', status: 'ready', limits: [{ id: 'weekly', label: 'Semanal', kind: 'weekly', usedPercent: 70, resetsAt: Date.now() + 3600000 }] }] };
    data.providers.push({ id: 'antigravity', name: 'Antigravity', status: 'ready', limits: [{ id: '5h', label: '5 horas', kind: 'session', usedPercent: 0, resetsAt: Date.now() + 3600000 }] });
    const module = { exports: {} };
    function HiddenWindow(options) {
      const win = new BrowserWindow({ ...options, show: false, webPreferences: { ...options.webPreferences, offscreen: true } });
      windows.push(win); let requested = false;
      win.showInactive = () => { requested = true; };
      win.isVisible = () => requested;
      win.hide = () => { requested = false; };
      win.focus = () => { throw new Error('Hover pediu foco'); };
      return win;
    }
    let cursor = { x: -99999, y: -99999 };
    const testScreen = { getPrimaryDisplay: () => screen.getPrimaryDisplay(), getDisplayMatching: bounds => screen.getDisplayMatching(bounds), getCursorScreenPoint: () => cursor, on: (...args) => screen.on(...args), removeListener: (...args) => screen.removeListener(...args) };
    new Function('require', 'module', fs.readFileSync(path.resolve(__dirname, '../src/main/ai-panel.js'), 'utf8'))(name => name === 'electron' ? { BrowserWindow: HiddenWindow, screen: testScreen } : require(path.resolve(__dirname, '../src/main', name)), module);
    const panel = new module.exports.AiPanel(settings);
    ipcMain.handle('settings:get', () => settings.get());
    ipcMain.handle('settings:set', (_event, patch) => { settings.update(patch); for (const win of windows) if (!win.isDestroyed()) win.webContents.send('settings', settings.get()); panel.refreshVisibility(); return settings.get(); });
    ipcMain.handle('ai:last', () => data);
    ipcMain.handle('open:settings', () => {});
    ipcMain.on('overlay:resize', (event, size) => { if (panel.owns(event.sender)) panel.resizeContent(size.height, event.sender); });
    ipcMain.on('ai:expand', (event, value) => { if (panel.owns(event.sender)) panel.setExpanded(value); });
    ipcMain.on('ai:hover', (event, active) => { if (panel.owns(event.sender)) panel.setHovered(event.sender, active); });
    panel.refreshVisibility();
    await until(() => panel.win.isVisible());
    const area = screen.getDisplayMatching(panel.win.getBounds()).workArea;
    const initial = panel.win.getBounds();
    assert.equal(initial.x + initial.width, area.x + area.width);
    await wait(80);
    const closedImage = await panel.win.webContents.capturePage();
    const pixels = closedImage.toBitmap(), size = closedImage.getSize();
    const rowWidth = pixels.length / 4 / size.height, y = Math.floor(size.height / 2);
    const alpha = Array.from({ length: rowWidth }, (_, x) => pixels[(y * rowWidth + x) * 4 + 3]);
    // O Xvfb do Linux não tem compositor, então janelas transparentes saem opacas na captura.
    // A transparência só é conferida onde o sistema consegue desenhá-la.
    const canCheckAlpha = process.platform !== 'linux';
    if (canCheckAlpha) assert.equal(alpha[0], 0, 'A janela inteira precisa ser transparente fora da faixa');
    const painted = alpha.filter(value => value > 0).length;
    cursor = { x: initial.x + initial.width - 3, y: initial.y + 20 };
    await until(() => panel.win.getBounds().width === 64);
    assert.equal(await panel.win.webContents.executeJavaScript('document.hasFocus()'), false, 'A abertura do cursor não pode pedir foco');
    const expanded = panel.win.getBounds();
    await until(() => panel.detailReady);
    await panel.detailWin.webContents.executeJavaScript('window.requestAnimationFrame = () => 1; true');
    async function hoverProvider(id) {
      const point = await panel.win.webContents.executeJavaScript(`(() => {
        const rect = document.querySelector('#ai-rail-content [data-ai-provider="${id}"] .ai-ring').getBoundingClientRect();
        return { x: Math.round(rect.x + rect.width / 2), y: Math.round(rect.y + rect.height / 2) };
      })()`);
      cursor = { x: expanded.x + point.x, y: expanded.y + point.y };
      panel.win.webContents.sendInputEvent({ type: 'mouseMove', ...point });
    }
    await hoverProvider('codex');
    await until(() => panel.detailWin?.isVisible());
    const popupTitle = () => panel.detailWin.webContents.executeJavaScript('document.querySelector("#ai-panel .ai-title > span")?.textContent');
    assert.equal(await popupTitle(), 'Codex');
    await hoverProvider('antigravity');
    await until(async () => await popupTitle() === 'Antigravity');
    panel.setExpanded({ open: false, immediate: true });
    await until(() => !panel.detailWin.isVisible() && panel.detailHeight === 0);
    await hoverProvider('codex');
    await until(async () => panel.detailWin.isVisible() && await popupTitle() === 'Codex');
    assert.deepEqual(panel.win.getBounds(), expanded);
    assert.ok(panel.detailWin.getBounds().x + panel.detailWin.getBounds().width < expanded.x);
    assert.equal(panel.detailWin.getBounds().width, 320);
    assert.equal(panel.detailWin.getBounds().y, expanded.y);
    const card = panel.detailWin.getBounds();
    cursor = { x: card.x + 20, y: card.y + 20 };
    await until(() => panel.hovered.has('detail'));
    const settingsPoint = await panel.win.webContents.executeJavaScript(`(() => {
      const rect = document.getElementById('ai-rail-settings').getBoundingClientRect();
      return { x: Math.round(rect.x + rect.width / 2), y: Math.round(rect.y + rect.height / 2) };
    })()`);
    cursor = { x: expanded.x + settingsPoint.x, y: expanded.y + settingsPoint.y };
    panel.win.webContents.sendInputEvent({ type: 'mouseMove', ...settingsPoint });
    await until(() => !panel.detailWin.isVisible());
    assert.equal(panel.railCollapsed, false, 'Voltar à engrenagem precisa deixar só a lateral aberta');
    await hoverProvider('antigravity');
    await until(async () => panel.detailWin.isVisible() && await popupTitle() === 'Antigravity');
    await panel.win.webContents.executeJavaScript('window.hud.setSettings({aiUsage:{edge:"left"}})');
    await until(() => panel.win.getBounds().x === area.x);
    cursor = { x: area.x + 30, y: panel.win.getBounds().y + 20 };
    assert.ok(panel.detailWin.getBounds().x > area.x + 64);
    const detailBounds = panel.detailWin.getBounds();
    cursor = { x: detailBounds.x + 20, y: detailBounds.y + 20 };
    await until(() => panel.hovered.has('detail'));
    panel.detailWin.isFocused = () => true;
    cursor = { x: -99999, y: -99999 };
    await until(() => !panel.detailWin.isVisible());
    await until(() => panel.railCollapsed);
    if (canCheckAlpha) assert.ok(Math.abs(painted - 4 * rowWidth / initial.width) <= 1, 'A faixa recolhida precisa pintar 4 pixels lógicos');
    assert.equal(panel.win.getBounds().x, area.x);
    settings.update({ aiUsage: { mode: 'separate', style: 'mini' } });
    panel.refreshVisibility();
    await until(() => panel.win.getBounds().width === 220);
    assert.ok(windows.filter(win => !win.isDestroyed()).every(win => !BrowserWindow.prototype.isVisible.call(win)));
    panel.stop();
    console.log(JSON.stringify({ resultado: 'Faixa de 4 px e saída do card com um controle focado verificadas nas janelas ocultas' }));
    app.exit(0);
  } catch (error) { console.error(error); app.exit(1); }
});
setTimeout(() => { console.error('Teste nativo excedeu o tempo'); app.exit(1); }, 20000);
