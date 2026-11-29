const { app, BrowserWindow, ipcMain } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert/strict');
app.disableHardwareAcceleration();
const output = fs.mkdtempSync(path.join(os.tmpdir(), 'ultragmonitor-previa-'));
app.setPath('userData', output);
const settings = require('../src/main/settings');
const { GamePositions } = require('../src/main/game-positions');
const sensors = { receivedAt: Date.now(), admin: true, pawnio: true, cpu: { name: 'Intel Core i7-12700F', load: 34, temp: 57 }, gpu: { name: 'NVIDIA GeForce RTX 4060 Ti', load: 40, temp: 42 }, ram: { load: 61, used: 19.5, total: 32 }, disks: [], fps: { enabled: false } };
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(test, message) {
  for (let i = 0; i < 100; i++) { if (await test()) return; await wait(30); }
  throw new Error(message);
}
app.whenReady().then(async () => {
  try {
    settings.load();
    settings.update({ language: 'pt', theme: 'dark', layout: 'compact', compactLayout: 'tall', typography: { clock: { font: 'outfit' }, metrics: { font: 'orbitron' } } });
    let win;
    let addResult = { canceled: true };
    const positions = new GamePositions({ supported: true, getSettings: settings.get, saveSettings: settings.update, onChange: () => win?.webContents.send('state', state()) });
    const state = () => ({ platform: 'win32', version: '0.6.0', sensor: { running: true }, hotkeyStatus: {}, folders: {}, displays: [], persistence: {}, gamePositions: positions.status(), widgetPosition: positions.position() });
    for (const [name, handler] of Object.entries({
      'settings:get': () => settings.get(),
      'settings:set': (_event, patch) => { settings.update(patch); positions.refresh(); win.webContents.send('settings', settings.get()); return settings.get(); },
      'state:get': state,
      'game-positions:add': () => { if (addResult.ok) positions.add('D:\\Jogos\\Robinot\\client.exe'); return addResult; },
      'game-positions:remove': (_event, executable) => { positions.remove(executable); return true; },
      'sensors:last': () => sensors, 'weather:last': () => null, 'hotkeys:pause': () => {}, 'hotkeys:resume': () => {},
    })) ipcMain.handle(name, handler);
    win = new BrowserWindow({ width: 1460, height: 1040, show: false, webPreferences: { offscreen: true, backgroundThrottling: false, contextIsolation: true, sandbox: true, preload: path.resolve(__dirname, '../src/preload/preload.js') } });
    const js = code => win.webContents.executeJavaScript(code);
    await win.loadFile(path.resolve(__dirname, '../src/renderer/settings/index.html'));
    await until(() => js('!!document.querySelector("#tabs button.on")'), 'As configurações não iniciaram');
    await js('document.querySelector("#tabs [data-tab=aparencia]").click();true;');
    await until(() => js('!!document.querySelector("iframe")?.contentDocument?.querySelector(".mini")'), 'A prévia não carregou');
    await wait(150);
    await js('window.originalPreviewDocument=previewFrame.contentDocument;previewFrame.contentWindow.previewAlive="preservado";document.getElementById("scale").focus();true;');
    for (const scale of [1.29, .8, 1.5, 1.1]) {
      await js('window.hud.setSettings({scale:' + scale + '})');
      await wait(150);
      assert.equal(await js('previewFrame.contentDocument===originalPreviewDocument && previewFrame.contentWindow.previewAlive==="preservado"'), true, 'Redimensionar o widget recarregou a prévia');
      assert.equal(await js('document.activeElement.id'), 'scale', 'O controle perdeu o foco durante o ajuste');
    }
    for (const width of [960, 480, 1460]) {
      win.setContentSize(width, 1040);
      await wait(180);
      assert.equal(await js('previewFrame.contentDocument===originalPreviewDocument && previewFrame.contentWindow.previewAlive==="preservado"'), true, 'Reorganizar as colunas recarregou a prévia');
      if (width >= 960) assert.equal(await js('(()=>{const preview=document.getElementById("preview-section").getBoundingClientRect();const style=document.getElementById("style-section").getBoundingClientRect();return style.left>preview.right && Math.abs(style.top-preview.top)<1;})()'), true, 'Estilo precisa ficar ao lado direito da prévia');
    }
    for (const tab of ['sistema', 'aparencia', 'captura', 'aparencia']) {
      await js('document.querySelector("#tabs [data-tab=' + tab + ']").click();true;');
      await wait(100);
      assert.equal(await js('previewFrame.contentDocument===originalPreviewDocument && previewFrame.contentWindow.previewAlive==="preservado"'), true, 'Trocar de aba recriou a prévia');
    }
    await js('document.querySelector("#accent button").click();true;');
    await until(() => settings.get().accent === '#5ee6ff', 'O botão parou de responder');
    await js('document.getElementById("rememberGamePositions").click();true;');
    await until(() => settings.get().rememberGamePositions, 'A opção de posição por jogo não ligou');
    await js('document.getElementById("game-position-add").click();true;');
    await until(() => js('!document.getElementById("game-position-add").disabled'), 'Cancelar o cadastro deixou o botão travado');
    assert.equal(await js('document.getElementById("game-position-error").hidden'), true);
    addResult = { ok: true };
    await js('document.getElementById("game-position-add").click();true;');
    await until(() => js('document.querySelectorAll("#game-position-list li").length===1'), 'O jogo adicionado não apareceu');
    const foreground = { own: false, pid: 30, path: 'D:\\Jogos\\Robinot\\client.exe', visible: true };
    const now = Date.now();
    positions.update(foreground, { enabled: false }, { now });
    positions.update(foreground, { enabled: false }, { now: now + 2000 });
    positions.savePosition({ displayId: 2, anchorX: 'left', anchorY: 'bottom', offsetX: 120, offsetY: 140 });
    await until(() => js('document.getElementById("game-position-status").textContent.includes("Posição de client")'), 'O jogo ativo não atualizou o estado da tela');
    await until(() => js('document.querySelector("#game-position-list small").textContent==="Posição salva"'), 'A lista não mostrou a posição salva');
    await js('window.originalGameButton=document.querySelector("#game-position-list button");originalGameButton.focus();true;');
    positions.savePosition({ displayId: 2, anchorX: 'left', anchorY: 'bottom', offsetX: 150, offsetY: 160 });
    await wait(100);
    assert.equal(await js('document.activeElement===originalGameButton'), true, 'Atualizar a posição refez a lista e perdeu o foco do controle');
    assert.equal(await js('previewFrame.contentDocument===originalPreviewDocument'), true, 'Trocar a posição por jogo recarregou a prévia');
    assert.equal(await js('previewFrame.contentDocument.querySelector(".mini").classList.contains("grip-b")'), true, 'A posição do jogo alterou a âncora da prévia');
    await js('originalGameButton.click();true;');
    await until(() => js('document.querySelectorAll("#game-position-list li").length===0'), 'O jogo não foi removido');
    assert.equal(positions.active, null);
    addResult = { ok: false };
    await js('document.getElementById("game-position-add").click();true;');
    await until(() => js('!document.getElementById("game-position-error").hidden'), 'A falha no cadastro não foi explicada');
    await js('document.getElementById("scale").focus();true;');
    fs.writeFileSync(path.join(output, 'previa-estavel.png'), (await win.webContents.capturePage()).toPNG());
    console.log(JSON.stringify({ resultado: 'Prévia preservada durante escala, colunas, abas e posições por jogo; cadastro, cancelamento, salvamento e remoção funcionando', pasta: output }));
    app.exit(0);
  } catch (error) { console.error(error); app.exit(1); }
});
setTimeout(() => { console.error('A verificação da prévia demorou demais'); app.exit(1); }, 20000);
