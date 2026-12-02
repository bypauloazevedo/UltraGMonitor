const { app, BrowserWindow, ipcMain } = require('electron');
const fs = require('fs');
const path = require('path');
const os = require('os');
const assert = require('assert/strict');
const { normalize } = require('../src/main/ai-usage');

app.disableHardwareAcceleration();
const output = fs.mkdtempSync(path.join(os.tmpdir(), 'ultragmonitor-ias-'));
app.setPath('home', output);
app.setPath('userData', path.join(output, 'dados'));
const settings = require('../src/main/settings');
const errors = [];
const windows = [];
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
let regions = [];
let data;
let requestedSettingsTab;
const expansionRequests = [];
async function until(test, message) {
  for (let i = 0; i < 100; i++) { if (await test()) return; await wait(25); }
  throw new Error(message);
}
async function create(page, width = 700, height = 1200, query) {
  const win = new BrowserWindow({ width, height, show: false, ...(page === 'ai' ? { backgroundColor: '#0c0e13' } : {}), webPreferences: { preload: path.resolve(__dirname, '../src/preload/preload.js'), offscreen: true, backgroundThrottling: false, contextIsolation: true, sandbox: true } });
  windows.push(win);
  win.webContents.on('console-message', (_event, level, message) => { if (level >= 2) errors.push(message); });
  await win.loadFile(path.resolve(__dirname, `../src/renderer/${page}/index.html`), { query });
  return win;
}

app.whenReady().then(async () => {
  try {
    settings.load();
    settings.update({ language: 'pt', layout: 'card', cardLayout: 'tall', locked: true, opacity: 1, modules: { disk: false }, fpsEnabled: true, city: { name: 'Vila Valqueire', latitude: -22.8, longitude: -43.3 }, position: { displayId: 2, anchorX: 'right', anchorY: 'top', offsetX: 24, offsetY: 32 }, dock: { displayId: 2, offsetX: 800 } });
    const untilReset = Date.now() + 3600000;
    data = { providers: [
      { id: 'codex', name: 'Codex', status: 'ready', updatedAt: Date.now(), limits: normalize('codex', { rateLimits: { primary: { usedPercent: 36, windowDurationMins: 300, resetsAt: untilReset / 1000 }, secondary: { usedPercent: 62, windowDurationMins: 10080, resetsAt: (untilReset + 3 * 86400000) / 1000 } } }) },
      { id: 'claude', name: 'Claude', status: 'ready', updatedAt: Date.now(), limits: normalize('claude', { five_hour: { utilization: 78, resets_at: new Date(untilReset).toISOString() }, seven_day: { utilization: 54, resets_at: new Date(untilReset + 86400000).toISOString() }, seven_day_fable: { utilization: 87, resets_at: new Date(untilReset + 86400000).toISOString() } }) },
      { id: 'antigravity', name: 'Antigravity', status: 'ready', updatedAt: Date.now(), limits: normalize('antigravity', { groups: [{ name: 'Gemini Models', buckets: [{ id: 'gemini-weekly', window: 'weekly', remaining_fraction: .669443, reset_time: new Date(untilReset + 86400000).toISOString() }, { id: 'gemini-5h', window: '5h', remaining_fraction: 1, reset_time: new Date(untilReset).toISOString() }] }, { name: 'Claude and GPT models', buckets: [{ id: '3p-weekly', window: 'weekly', remaining_fraction: 1 }, { id: '3p-5h', window: '5h', remaining_fraction: .4 }] }] }) },
    ] };
    const sensors = () => ({ receivedAt: Date.now(), admin: true, pawnio: true, cpu: { name: 'Intel Core i7-12700F', load: 35, clock: 4100, power: 66, temp: 54 }, gpu: { name: 'NVIDIA GeForce RTX 4060 Ti', load: 37, temp: 51, vramUsed: 3300, vramTotal: 8192, power: 62 }, ram: { load: 64, used: 20.3, total: 31.84 }, disks: [], fps: { enabled: true, value: 394, low1: 168, frametime: 2.5, app: 'rubinot_dx' } });
    const state = () => ({ platform: 'win32', version: '0.7.1', sensor: { running: true }, displays: [], hotkeyStatus: {}, folders: {}, persistence: {} });
    for (const [channel, handler] of Object.entries({
      'settings:get': () => settings.get(),
      'settings:set': (_event, patch) => { settings.update(patch); windows.forEach(win => win.webContents.send('settings', settings.get())); return settings.get(); },
      'state:get': state, 'sensors:last': sensors, 'weather:last': () => ({ temp: 25, icon: 'rain', raining: true, rain: 80, city: 'Vila Valqueire', max: 26, min: 22 }),
      'dock:info': () => ({ height: 48, light: false }), 'ai:last': () => data, 'ai:refresh': () => data, 'ai:connect': () => false, 'ai:reset-position': () => {},
      'open:settings': (_event, tab) => { requestedSettingsTab = tab; },
    })) ipcMain.handle(channel, handler);
    ipcMain.on('ai:regions', (_event, value) => { regions = value; });
    ipcMain.on('ai:expand', (_event, value) => expansionRequests.push(value));
    ipcMain.on('overlay:resize', (event, size) => {
      const win = BrowserWindow.fromWebContents(event.sender);
      if (win?.webContents.getURL().includes('/ai/') && size.height > 0) win.setContentSize(win.getContentBounds().width, Math.min(1000, Math.max(80, Math.ceil(size.height))));
    });
    const overlay = await create('overlay');
    const js = code => overlay.webContents.executeJavaScript(code);
    await until(() => js('!!document.querySelector(".card-tall .tile .meter i")'), 'O Card não iniciou');
    const before = await js('({width:document.querySelector(".card-tall").getBoundingClientRect().width,bars:document.querySelectorAll(".tile .meter").length})');
    await js('window.hud.setSettings({aiUsage:{enabled:true,mode:"integrated"}})');
    await until(() => js('!!document.querySelector(".ai-usage [data-ai-provider=claude]")'), 'As IAs não apareceram no Card');
    const after = await js('({width:document.querySelector(".card-tall").getBoundingClientRect().width,bars:document.querySelectorAll(".tile .meter").length})');
    assert.deepEqual(after, before, 'Adicionar IAs mudou a largura ou removeu as barrinhas do Card');
    const primary = () => js('Array.from(document.querySelector("[data-ai-provider=claude] .ai-main-limits").querySelectorAll(".ai-limit-label")).map(el=>el.textContent)');
    assert.deepEqual(await primary(), ['5 horas78%', 'Semanal54%']);
    assert.equal(await js('document.querySelector(".ai-overview").hidden'), true);
    await until(() => regions.length > 0, 'A região clicável não chegou ao processo principal');
    await js('document.querySelector(".ai-toggle").scrollIntoView({block:"center"});true');
    const rect = await js('(()=>{const b=document.querySelector(".ai-toggle").getBoundingClientRect();return {x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2)}})()');
    overlay.webContents.sendInputEvent({ type: 'mouseDown', ...rect, button: 'left', clickCount: 1 });
    overlay.webContents.sendInputEvent({ type: 'mouseUp', ...rect, button: 'left', clickCount: 1 });
    await until(() => js('document.querySelector(".ai-toggle").getAttribute("aria-expanded")==="true"'), 'O botão não respondeu ao clique');
    assert.deepEqual(await primary(), ['5 horas78%', 'Semanal54%']);
    assert.equal(await js('Array.from(document.querySelector(".ai-overview").querySelectorAll(".ai-limit-label")).some(el=>el.textContent.includes("Fable"))'), true);
    for (const workAreaHeight of [720, 1040]) {
      overlay.webContents.send('dock', { height: 48, light: false, workAreaHeight });
      await wait(70);
      assert.equal(await js(`document.getElementById('hud').getBoundingClientRect().height <= ${workAreaHeight - 38}`), true, 'A seção expandida ultrapassou a área útil da tela');
      assert.equal(await js('getComputedStyle(document.querySelector(".ai-usage")).overflowY'), 'auto');
    }
    const expandedSurface = await js('(()=>{const r=document.querySelector(".surface").getBoundingClientRect();return {x:Math.floor(r.x),y:Math.floor(r.y),width:Math.ceil(r.width),height:Math.ceil(r.height)}})()');
    fs.writeFileSync(path.join(output, 'card-ias-expandido.png'), (await overlay.webContents.capturePage(expandedSurface)).toPNG());
    overlay.webContents.send('ai:usage', data);
    await wait(30);
    assert.equal(await js('document.querySelector(".ai-toggle").getAttribute("aria-expanded")'), 'true');
    await js('window.cpuBefore=document.querySelector(".tile .meter i");true');
    for (let i = 0; i < 5; i++) overlay.webContents.send('sensors', sensors());
    await wait(40);
    assert.equal(await js('cpuBefore===document.querySelector(".tile .meter i")'), true);
    await js('document.querySelector(".ai-toggle").click();true');
    await js('document.querySelector(".ai-usage").scrollTop=0;true');
    await wait(50);
    const surface = await js('(()=>{const r=document.querySelector(".surface").getBoundingClientRect();return {x:Math.floor(r.x),y:Math.floor(r.y),width:Math.ceil(r.width),height:Math.ceil(r.height)}})()');
    fs.writeFileSync(path.join(output, 'card-com-ias.png'), (await overlay.webContents.capturePage(surface)).toPNG());
    const saved = JSON.stringify([settings.get().position, settings.get().dock, settings.get().scales]);
    await js('window.hud.setSettings({layout:"dock",aiUsage:{mode:"separate"}})');
    await until(() => js('!!document.querySelector(".dock")'), 'A Dock não iniciou');
    assert.equal(await js('document.querySelectorAll(".dock .ai-usage").length'), 0);
    assert.equal(JSON.stringify([settings.get().position, settings.get().dock]), JSON.stringify(JSON.parse(saved).slice(0, 2)));
    const panel = await create('ai', 340, 650);
    const clickPanel = async (selector, clickCount = 1) => {
      const point = await panel.webContents.executeJavaScript(`(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}})()`);
      panel.webContents.sendInputEvent({ type: 'mouseDown', ...point, button: 'left', clickCount });
      panel.webContents.sendInputEvent({ type: 'mouseUp', ...point, button: 'left', clickCount });
    };
    await until(() => panel.webContents.executeJavaScript('!!document.querySelector("[data-ai-provider=claude]")'), 'O painel separado não iniciou');
    await panel.webContents.executeJavaScript('document.fonts.ready.then(()=>true)');
    await wait(150);
    assert.equal(await panel.webContents.executeJavaScript('document.querySelector("header, footer, #ai-refresh, #ai-updated")'), null, 'O nome do programa ou o rodapé continuou no painel');
    assert.ok(Math.abs((await panel.webContents.executeJavaScript('document.querySelector(".ai-window").getBoundingClientRect().height')) - panel.getContentBounds().height) < 3, 'O painel deixou espaço vazio depois das cotas');
    fs.writeFileSync(path.join(output, 'painel-ias-separado.png'), (await panel.webContents.capturePage()).toPNG());
    assert.deepEqual(await panel.webContents.executeJavaScript('Array.from(document.querySelector("[data-ai-provider=claude] .ai-main-limits").querySelectorAll(".ai-limit-label")).map(el=>el.textContent)'), ['5 horas78%', 'Semanal54%']);
    assert.deepEqual(await panel.webContents.executeJavaScript('Array.from(document.querySelector("[data-ai-provider=antigravity] .ai-main-limits").querySelectorAll(".ai-limit-label")).map(el=>el.textContent)'), ['5 horas0%', 'Semanal33.1%']);
    assert.equal(await panel.webContents.executeJavaScript('document.querySelector("[data-ai-provider=antigravity] .ai-provider-group").textContent'), 'Gemini Models');
    await clickPanel('#ai-settings');
    await until(() => requestedSettingsTab === 'ias', 'A engrenagem não pediu a configuração de IAs');
    await panel.webContents.executeJavaScript('document.querySelector("#ai-settings").focus();true');
    panel.webContents.send('ai:usage', { ...data, updatedAt: Date.now() });
    await wait(30);
    assert.equal(await panel.webContents.executeJavaScript('document.activeElement.id'), 'ai-settings', 'A engrenagem perdeu o foco depois de atualizar a leitura');
    requestedSettingsTab = undefined;
    panel.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Enter' });
    panel.webContents.sendInputEvent({ type: 'char', keyCode: '\r' });
    panel.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Enter' });
    await until(() => requestedSettingsTab === 'ias', 'Enter não abriu as configurações pela engrenagem');
    const collapsedHeight = panel.getContentBounds().height;
    await clickPanel('[data-ai-provider=antigravity] .ai-toggle');
    await until(() => panel.getContentBounds().height > collapsedHeight + 40, 'Outros limites abriu sem aumentar a janela');
    assert.ok(await panel.webContents.executeJavaScript('Array.from(document.querySelector("[data-ai-provider=antigravity] .ai-overview").querySelectorAll(".ai-limit-label")).some(el=>el.textContent.includes("Claude and GPT models"))'));
    assert.equal(await panel.webContents.executeJavaScript('document.querySelector("[data-ai-provider=antigravity] .ai-overview").hidden'), false);
    const tones = await panel.webContents.executeJavaScript('(()=>{const meter=id=>document.querySelector(`[data-ai-provider=${id}] .ai-main-limits .ai-track i`),shared=[...document.querySelectorAll("[data-ai-provider=antigravity] .ai-overview .ai-limit")].find(el=>el.textContent.includes("Claude and GPT"));return {codex:getComputedStyle(meter("codex")).backgroundColor,claude:getComputedStyle(meter("claude")).backgroundColor,gemini:getComputedStyle(meter("antigravity")).backgroundColor,shared:getComputedStyle(shared.querySelector("i")).backgroundColor,sharedLabel:getComputedStyle(shared.querySelector(".ai-limit-label > span")).color}})()');
    assert.equal(new Set([tones.codex, tones.claude, tones.gemini]).size, 3, 'Os serviços precisam ter cores diferentes');
    assert.equal(tones.shared, tones.claude, 'O grupo compartilhado Claude/GPT precisa ficar laranja');
    assert.equal(tones.sharedLabel, tones.claude, 'A cor precisa continuar identificável mesmo com consumo zero');
    await wait(80);
    fs.writeFileSync(path.join(output, 'ias-outros-limites.png'), (await panel.webContents.capturePage()).toPNG());
    await panel.webContents.executeJavaScript('document.querySelector("[data-ai-provider=antigravity] .ai-toggle").click();true');
    for (const width of [280, 500]) {
      panel.setContentSize(width, 700);
      await wait(30);
      assert.equal(await panel.webContents.executeJavaScript('document.documentElement.scrollWidth<=innerWidth'), true);
    }
    const originalData = JSON.parse(JSON.stringify(data));
    data = { providers: [originalData.providers[0], { ...originalData.providers[1], status: 'signin', limits: [] }, { ...originalData.providers[2], status: 'unsupported', limits: [] }] };
    panel.webContents.send('ai:usage', data);
    await until(() => panel.webContents.executeJavaScript('document.querySelectorAll(".ai-provider").length===1'), 'Contas sem leitura continuaram no painel');
    await wait(100);
    assert.ok(panel.getContentBounds().height < 280, 'Uma única cota deixou o painel alto demais');
    data = originalData;
    panel.webContents.send('ai:usage', data);
    const dimensions = {};
    for (const [style, width] of [['full', 340], ['compact', 300], ['mini', 220]]) {
      panel.setContentSize(width, 700);
      await panel.webContents.executeJavaScript(`window.hud.setSettings({aiUsage:{style:${JSON.stringify(style)},measure:"used"}})`);
      await wait(100);
      assert.equal(await panel.webContents.executeJavaScript('document.documentElement.scrollWidth<=innerWidth'), true);
      const heading = await panel.webContents.executeJavaScript('(()=>{const title=document.querySelector(".ai-title > span"),measure=document.querySelector("[data-ai-measure]"),gear=document.querySelector("#ai-settings"),rects=[title,measure,gear].map(el=>el.getBoundingClientRect());return {centers:rects.map(r=>r.y+r.height/2),ordered:rects[0].right<=rects[1].left&&rects[1].right<=rects[2].left,drag:getComputedStyle(title.parentElement).webkitAppRegion,measureRegion:getComputedStyle(measure).webkitAppRegion,gearRegion:getComputedStyle(gear).webkitAppRegion}})()');
      assert.ok(Math.max(...heading.centers) - Math.min(...heading.centers) < 2, `${style}: título e ações não ficaram numa linha só`);
      assert.equal(heading.ordered, true, `${style}: título e ações ficaram sobrepostos`);
      assert.deepEqual([heading.drag, heading.measureRegion, heading.gearRegion], ['drag', 'no-drag', 'no-drag']);
      dimensions[style] = panel.getContentBounds();
      if (style === 'compact') {
        const stacked = await panel.webContents.executeJavaScript('(()=>{const p=document.querySelector("[data-ai-provider=antigravity]"),r=[...p.querySelectorAll(".ai-main-limits .ai-limit")].map(e=>e.getBoundingClientRect());return {stacked:r[1].top>=r[0].bottom,groupHeight:p.querySelector(".ai-provider-group").getBoundingClientRect().height,fontSize:parseFloat(getComputedStyle(p.querySelector(".ai-provider-group")).fontSize)}})()');
        assert.equal(stacked.stacked, true, 'O padrão do Compacto precisa ter barras uma embaixo da outra');
        assert.ok(stacked.groupHeight < stacked.fontSize * 1.8, 'O subtítulo do Antigravity quebrou em várias linhas');
        await panel.webContents.executeJavaScript('window.hud.setSettings({aiUsage:{barLayout:"side"}})');
        await wait(80);
        assert.equal(await panel.webContents.executeJavaScript('(()=>{const r=[...document.querySelectorAll("[data-ai-provider=antigravity] .ai-main-limits .ai-limit")].map(e=>e.getBoundingClientRect());return Math.abs(r[1].top-r[0].top)<2})()'), true);
        fs.writeFileSync(path.join(output, 'ias-lado-a-lado.png'), (await panel.webContents.capturePage()).toPNG());
        await panel.webContents.executeJavaScript('window.hud.setSettings({aiUsage:{barLayout:"stacked"}})');
        await wait(80);
      }
      fs.writeFileSync(path.join(output, `ias-${style}.png`), (await panel.webContents.capturePage()).toPNG());
    }
    await panel.webContents.executeJavaScript('document.querySelector(".ai-window").style.maxHeight="120px";document.getElementById("ai-panel").scrollTop=10000;true');
    await wait(40);
    assert.equal(await panel.webContents.executeJavaScript('(()=>{const panel=document.getElementById("ai-panel"),title=panel.querySelector(".ai-title");return panel.scrollTop>0&&title.getBoundingClientRect().top>=panel.getBoundingClientRect().top&&title.getBoundingClientRect().bottom<=innerHeight})()'), true, 'O título com engrenagem sumiu ao rolar o painel');
    await panel.webContents.executeJavaScript('document.querySelector(".ai-window").style.removeProperty("max-height");document.getElementById("ai-panel").scrollTop=0;true');
    assert.ok(dimensions.compact.height < dimensions.full.height);
    assert.ok(dimensions.mini.width * dimensions.mini.height < dimensions.compact.width * dimensions.compact.height);
    assert.ok(dimensions.mini.height < dimensions.compact.height, 'Mini precisa ser menor também na altura');
    assert.deepEqual(await panel.webContents.executeJavaScript('Array.from(document.querySelectorAll(".ai-main-limits .ai-ring-percent")).map(el=>el.textContent)'), ['36%', '62%', '78%', '54%', '0%', '33.1%']);
    assert.equal(await panel.webContents.executeJavaScript('document.querySelectorAll(".ai-main-limits svg[role=img]").length'), 6);
    assert.equal(await panel.webContents.executeJavaScript('getComputedStyle(document.querySelector("[data-ai-provider=codex] .ai-ring-value")).stroke'), tones.codex);
    assert.equal(await panel.webContents.executeJavaScript('getComputedStyle(document.querySelector("[data-ai-provider=claude] .ai-ring-value")).stroke'), tones.claude);
    assert.equal(await panel.webContents.executeJavaScript('getComputedStyle(document.querySelector("[data-ai-provider=antigravity] .ai-ring-value")).stroke'), tones.gemini);
    await clickPanel('[data-ai-measure]');
    await wait(40);
    assert.equal(settings.get().aiUsage.measure, 'used', 'Um clique simples do mouse não pode trocar a leitura');
    await clickPanel('[data-ai-measure]', 2);
    await until(() => settings.get().aiUsage.measure === 'remaining', 'O duplo clique não mudou para Disponível');
    assert.deepEqual(await panel.webContents.executeJavaScript('Array.from(document.querySelectorAll(".ai-main-limits .ai-ring-percent")).map(el=>el.textContent)'), ['64%', '38%', '22%', '46%', '100%', '66.9%']);
    assert.equal(await panel.webContents.executeJavaScript('document.querySelector(".ai-title").textContent.includes("Disponível")'), true);
    assert.equal(data.providers[0].limits[0].usedPercent, 36);
    assert.equal(await panel.webContents.executeJavaScript('document.querySelector("[data-ai-measure]").getAttribute("aria-pressed")'), 'true');
    await clickPanel('[data-ai-measure]');
    await clickPanel('[data-ai-measure]', 2);
    await until(() => settings.get().aiUsage.measure === 'used', 'O segundo duplo clique não voltou para Consumido');
    await panel.webContents.executeJavaScript('document.querySelector("[data-ai-measure]").focus();true');
    panel.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Enter' });
    panel.webContents.sendInputEvent({ type: 'char', keyCode: '\r' });
    panel.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Enter' });
    await until(() => settings.get().aiUsage.measure === 'remaining', 'Enter não ativou o botão de leitura');
    assert.equal(await panel.webContents.executeJavaScript('document.activeElement.matches("[data-ai-measure]")'), true, 'O botão perdeu o foco ao atualizar os números');
    const readAlerts = () => panel.webContents.executeJavaScript('Array.from(document.querySelectorAll(".ai-main-limits [data-ai-level]")).map(el=>{const ring=el.matches(".ai-ring-limit"),number=el.querySelector(ring?".ai-ring-percent":".ai-value"),track=el.querySelector(ring?".ai-ring-track":".ai-track"),fill=el.querySelector(ring?".ai-ring-value":"i"),accessible=el.querySelector(ring?"svg":"[role=progressbar]");return {level:el.dataset.aiLevel,text:number.textContent,color:getComputedStyle(number).color,weight:getComputedStyle(number).fontWeight,track:getComputedStyle(track)[ring?"stroke":"backgroundColor"],fill:getComputedStyle(fill)[ring?"stroke":"backgroundColor"],amount:ring?fill.getAttribute("stroke-dasharray"):fill.style.width,description:accessible.getAttribute("aria-label"),value:accessible.getAttribute("aria-valuenow")}})');
    const alertCases = [
      { used: 80, level: 'normal', color: null, track: 'rgba(160, 180, 200, 0.18)', weight: '400' },
      { used: 80.1, level: 'warning', color: 'rgb(244, 197, 75)', track: 'rgb(244, 197, 75)', weight: '700' },
      { used: 90, level: 'warning', color: 'rgb(244, 197, 75)', track: 'rgb(244, 197, 75)', weight: '700' },
      { used: 90.1, level: 'critical', color: 'rgb(255, 119, 125)', track: 'rgb(255, 119, 125)', weight: '700' },
      { used: null, level: 'normal', color: null, track: 'rgba(160, 180, 200, 0.18)', weight: '400' },
      { used: 95, expired: true, level: 'normal', color: null, track: 'rgba(160, 180, 200, 0.18)', weight: '400' },
    ];
    for (const [style, width] of [['full', 340], ['compact', 300], ['mini', 220]]) {
      panel.setContentSize(width, 700);
      for (const measure of ['used', 'remaining']) {
        await panel.webContents.executeJavaScript(`window.hud.setSettings({aiUsage:{style:${JSON.stringify(style)},measure:${JSON.stringify(measure)}}})`);
        for (const example of alertCases) {
          data = JSON.parse(JSON.stringify(originalData));
          for (const provider of data.providers) for (const limit of provider.limits) {
            limit.usedPercent = example.used;
            limit.resetsAt = Date.now() + (example.expired ? -1000 : 3600000);
          }
          panel.webContents.send('ai:usage', data);
          await wait(35);
          const readings = await readAlerts();
          const value = example.used === null || example.expired ? null : measure === 'used' ? example.used : Math.round((100 - example.used) * 10) / 10;
          assert.equal(readings.length, 6);
          for (const [index, reading] of readings.entries()) {
            assert.equal(reading.level, example.level, `${style}/${measure}: alerta incorreto com ${example.used}% consumido`);
            assert.equal(reading.text, value === null ? '—' : `${value}%`);
            assert.equal(reading.weight, style === 'mini' && example.level === 'normal' ? '600' : example.weight);
            assert.equal(reading.track, example.track);
            assert.equal(reading.fill, [tones.codex, tones.claude, tones.gemini][Math.floor(index / 2)], 'O alerta mudou o preenchimento do serviço');
            if (example.color) assert.equal(reading.color, example.color);
            else assert.ok(!['rgb(244, 197, 75)', 'rgb(255, 119, 125)'].includes(reading.color), 'Uma leitura sem alerta ficou amarela ou vermelha');
            assert.equal(reading.amount, style === 'mini' ? `${value ?? 0} 100` : `${value ?? 0}%`);
            if (example.level !== 'normal') assert.ok(reading.description.includes(example.level === 'critical' ? 'Mais de 90% consumido' : 'Mais de 80% consumido'));
            if (value === null && style !== 'mini') assert.equal(reading.value, null);
          }
        }
        data = JSON.parse(JSON.stringify(originalData));
        for (const provider of data.providers) for (const limit of provider.limits) limit.usedPercent = limit.kind === 'session' ? 85 : 95;
        panel.webContents.send('ai:usage', data);
        await wait(70);
        assert.equal(await panel.webContents.executeJavaScript('document.documentElement.scrollWidth<=innerWidth'), true);
        fs.writeFileSync(path.join(output, `ias-alertas-${style}-${measure}.png`), (await panel.webContents.capturePage()).toPNG());
      }
    }
    data = JSON.parse(JSON.stringify(originalData));
    panel.webContents.send('ai:usage', data);
    await panel.webContents.executeJavaScript('window.hud.setSettings({aiUsage:{style:"mini",measure:"used"}})');
    for (const value of [0, 17, 39.5, 99.9, 100, null]) {
      data.providers[0].limits[0].usedPercent = value;
      panel.webContents.send('ai:usage', data);
      await wait(35);
      const fit = await panel.webContents.executeJavaScript(`(async () => {
        await document.fonts.ready;
        const number = document.querySelector('[data-ai-provider=codex] .ai-ring-percent');
        const ring = number.closest('.ai-ring');
        const track = ring.querySelector('circle');
        const bounds = ring.getBoundingClientRect();
        const text = number.getBoundingClientRect();
        const unit = number.querySelector('small');
        const innerWidth = (2 * track.r.baseVal.value - parseFloat(getComputedStyle(track).strokeWidth)) * track.getScreenCTM().a;
        return {
          value: number.textContent,
          clearance: (innerWidth - text.width) / 2,
          centered: Math.abs(text.x + text.width / 2 - bounds.x - bounds.width / 2) < .5 &&
            Math.abs(text.y + text.height / 2 - bounds.y - bounds.height / 2) < .5,
          unitSmaller: unit ? parseFloat(getComputedStyle(unit).fontSize) < parseFloat(getComputedStyle(number).fontSize) : null
        };
      })()`);
      assert.equal(fit.value, value === null ? '—' : `${value}%`);
      assert.ok(fit.clearance >= (value === 100 ? 4 : 2), `${value}% ficou a ${fit.clearance}px do traço do Mini`);
      assert.equal(fit.centered, true);
      assert.equal(fit.unitSmaller, value === null ? null : true);
    }
    data.providers[0].limits[0].usedPercent = 39.5;
    panel.webContents.send('ai:usage', data);
    await wait(70);
    fs.writeFileSync(path.join(output, 'ias-mini-decimais.png'), (await panel.webContents.capturePage()).toPNG());
    await panel.webContents.executeJavaScript('window.hud.setSettings({aiUsage:{style:"full",measure:"used"}})');
    data.providers[1].limits[0].resetsAt = Date.now() - 10;
    panel.webContents.send('ai:usage', data);
    await wait(30);
    assert.equal(await panel.webContents.executeJavaScript('document.querySelector("[data-ai-provider=claude] .ai-main-limits .ai-value").textContent'), '—');
    data.providers[1].limits[2].group = '<img src=x onerror=alert(1)>';
    panel.webContents.send('ai:usage', data);
    await panel.webContents.executeJavaScript('document.querySelector(".ai-toggle").click();true');
    assert.equal(await panel.webContents.executeJavaScript('document.querySelectorAll(".ai-overview img").length'), 0);
    const config = await create('settings', 1120, 900);
    await until(() => config.webContents.executeJavaScript('!!document.querySelector("#tabs button.on")'), 'As configurações não iniciaram');
    config.webContents.send('settings:tab', requestedSettingsTab);
    await until(() => config.webContents.executeJavaScript('document.querySelector("#tabs button.on").dataset.tab==="ias"'), 'A configuração não foi direto à aba das IAs');
    await panel.webContents.executeJavaScript('document.querySelector("[data-ai-measure]").dispatchEvent(new MouseEvent("dblclick",{bubbles:true,button:0}));true');
    await until(() => config.webContents.executeJavaScript('document.querySelector("#ai-measure [data-value=remaining]").classList.contains("on")'), 'A troca no painel não sincronizou com as configurações');
    await config.webContents.executeJavaScript('document.querySelector("#ai-bars [data-value=side]").click();true');
    await until(() => settings.get().aiUsage.barLayout === 'side', 'A configuração de barras não foi salva');
    assert.equal(await config.webContents.executeJavaScript('document.querySelector("#ai-live-preview").classList.contains("ai-bars-side")'), true);
    const position = JSON.stringify(settings.get().position);
    await config.webContents.executeJavaScript('document.getElementById("ai-enabled").click();true');
    await until(() => settings.get().aiUsage.enabled === false, 'A opção de desligar não respondeu');
    assert.equal(settings.get().layout, 'dock');
    assert.equal(JSON.stringify(settings.get().position), position);
    await config.webContents.executeJavaScript('document.querySelector("#ai-style [data-value=mini]").click();document.querySelector("#ai-measure [data-value=remaining]").click();true');
    await until(() => settings.get().aiUsage.style === 'mini' && settings.get().aiUsage.measure === 'remaining', 'Os controles de estilo e valor não responderam');
    await config.webContents.executeJavaScript('document.getElementById("ai-connect-codex").click();true');
    await until(() => config.webContents.executeJavaScript('document.getElementById("ai-feedback").textContent.includes("Entrada não concluída")'), 'Entrar falhou sem dar retorno ao usuário');
    assert.equal(await config.webContents.executeJavaScript('document.getElementById("ai-connect-codex").disabled'), false);
    data = JSON.parse(JSON.stringify(originalData));
    windows.forEach(win => win.webContents.send('ai:usage', data));
    await config.webContents.executeJavaScript('document.getElementById("ai-enabled").click();document.querySelector("#ai-mode [data-value=lateral]").click();true');
    await until(() => settings.get().aiUsage.mode === 'lateral', 'A configuração Lateral não foi salva');
    await until(() => config.webContents.executeJavaScript('!document.getElementById("ai-edge-field").hidden'), 'A escolha de borda não apareceu no modo Lateral');
    panel.setContentSize(64, 700);
    panel.webContents.send('ai:rail-state', false);
    await wait(100);
    assert.equal(await panel.webContents.executeJavaScript('document.body.dataset.aiView'), 'rail');
    assert.equal(await panel.webContents.executeJavaScript('document.documentElement.scrollWidth<=innerWidth'), true);
    assert.equal(await panel.webContents.executeJavaScript('document.querySelectorAll("#ai-rail-content [role=button]").length'), 3);
    await until(() => panel.webContents.executeJavaScript('Array.from(document.querySelectorAll("#ai-rail-content .ai-provider-name img")).filter(img=>img.complete&&img.naturalWidth>0).length===3'), 'Os logos das IAs não carregaram');
    assert.equal(await panel.webContents.executeJavaScript('document.querySelectorAll("#ai-rail-content .ai-provider[title], #ai-rail-content .ai-provider [title]").length'), 0, 'O tooltip nativo não pode cobrir os detalhes');
    fs.writeFileSync(path.join(output, 'ias-lateral.png'), (await panel.webContents.capturePage()).toPNG());
    panel.webContents.send('ai:rail-state', true);
    panel.setContentSize(4, panel.getContentBounds().height);
    await wait(50);
    assert.equal(await panel.webContents.executeJavaScript('getComputedStyle(document.getElementById("ai-rail")).visibility'), 'hidden');
    fs.writeFileSync(path.join(output, 'ias-lateral-recolhida.png'), (await panel.webContents.capturePage()).toPNG());
    panel.webContents.send('ai:rail-state', false);
    panel.setContentSize(64, panel.getContentBounds().height);
    await wait(50);
    const hover = await panel.webContents.executeJavaScript('(()=>{const r=document.querySelector("#ai-rail-content [data-ai-provider=codex]").getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}})()');
    panel.webContents.sendInputEvent({ type: 'mouseMove', ...hover });
    await until(() => expansionRequests.some(value => value.open && value.provider === 'codex' && !value.focus), 'Passar o mouse não abriu os detalhes');
    const popup = await create('ai', 320, 400, { detail: '1' });
    popup.webContents.send('ai:selection', 'codex');
    await until(() => popup.webContents.executeJavaScript('document.querySelectorAll("#ai-panel .ai-provider").length===1'), 'Os detalhes não filtraram a IA selecionada');
    assert.equal(await popup.webContents.executeJavaScript('document.querySelector("#ai-panel .ai-provider").dataset.aiProvider'), 'codex');
    assert.equal(await popup.webContents.executeJavaScript('document.documentElement.scrollWidth<=innerWidth'), true);
    assert.equal(await popup.webContents.executeJavaScript('getComputedStyle(document.querySelector(".ai-window")).animationName'), 'none', 'Os detalhes precisam aparecer sem animação');
    const readPopup = code => popup.webContents.executeJavaScript(code);
    const weekly = data.providers[0].limits.find(limit => limit.kind === 'weekly');
    weekly.usedPercent = 83;
    weekly.resetsAt = Date.now() + 143 * 60000;
    data.providers[0].limits = [weekly];
    data.providers[0].status = 'stale';
    data.providers[0].updatedAt = Date.now() - 3 * 60000;
    windows.forEach(win => win.webContents.send('ai:usage', data));
    await until(() => readPopup('document.querySelector(".ai-detail-reading")?.textContent==="Restam 17% da semana"'), 'O resumo semanal não mostrou o saldo real');
    assert.equal(await readPopup('document.querySelector(".ai-title > span").textContent'), 'Codex');
    assert.equal(await readPopup('document.querySelector(".ai-reset b").textContent'), '2h 23min');
    const lastReading = new Date(data.providers[0].updatedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    assert.equal(await readPopup('document.querySelector(".ai-stale").textContent'), `Última leitura às ${lastReading} · tentando atualizar`);
    assert.deepEqual(await panel.webContents.executeJavaScript('Array.from(document.querySelectorAll("#ai-rail-content .ai-stale-badge"),badge=>badge.closest(".ai-provider").dataset.aiProvider)'), ['codex']);
    await readPopup('document.querySelector("[data-ai-measure]").dispatchEvent(new MouseEvent("dblclick",{bubbles:true,button:0}));true');
    await until(() => readPopup('document.querySelector(".ai-detail-reading")?.textContent==="Você usou 83% da semana"'), 'A troca de medida não atualizou a frase');
    data.providers[0].status = 'ready';
    windows.forEach(win => win.webContents.send('ai:usage', data));
    await until(() => readPopup('!document.querySelector(".ai-stale")'), 'O horário antigo permaneceu após uma leitura nova');
    await until(() => panel.webContents.executeJavaScript('!document.querySelector("#ai-rail-content .ai-stale-badge")'), 'O relógio permaneceu no logo após uma leitura nova');
    popup.webContents.send('ai:selection', 'antigravity');
    await until(() => readPopup('document.querySelector(".ai-title > span")?.textContent==="Antigravity"'), 'O título não acompanhou a troca de IA');
    assert.deepEqual(await readPopup('Array.from(document.querySelectorAll(".ai-detail-reading"),row=>row.textContent)'), ['Você usou 0% das 5 horas', 'Você usou 33,1% da semana']);
    assert.equal(await readPopup('document.querySelector("#ai-panel .ai-provider-group").textContent'), 'Gemini Models');
    await readPopup('document.querySelector("#ai-panel .ai-toggle").click();true');
    assert.equal(await readPopup('document.querySelector("#ai-panel .ai-overview").hidden'), false);
    popup.webContents.send('ai:selection', 'codex');
    await readPopup('window.hud.setSettings({aiUsage:{measure:"remaining"}})');
    await wait(280);
    fs.writeFileSync(path.join(output, 'ias-lateral-detalhes.png'), (await popup.webContents.capturePage()).toPNG());
    await popup.webContents.executeJavaScript('document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}));true');
    await until(() => expansionRequests.some(value => value.immediate && !value.open), 'Escape não pediu para recolher');
    await config.webContents.executeJavaScript('document.querySelector("#ai-edge [data-value=left]").click();true');
    await until(() => settings.get().aiUsage.edge === 'left', 'A borda escolhida não foi salva');
    assert.equal(JSON.stringify(settings.get().position), position);
    assert.deepEqual(errors, []);
    assert.ok(windows.every(win => !win.isVisible()), 'O teste abriu uma janela visível');
    console.log(JSON.stringify({ resultado: 'Card mantém barrinhas; limites principais fixos; extras, leitura vencida, Dock e painel separado verificados', pasta: output }));
    app.exit(0);
  } catch (error) { console.error(error); console.log(JSON.stringify({ erros: errors, pasta: output })); app.exit(1); }
});
setTimeout(() => { console.error('A verificação das IAs demorou demais'); app.exit(1); }, 30000);
