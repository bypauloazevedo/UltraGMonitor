const fonts = window.HudFonts;
const theme = window.HudTheme;
const i18n = window.HudI18n;
const { t } = i18n;
const MODULES = [
  ['clock', 'Relógio'],
  ['date', 'Dia'],
  ['weather', 'Clima'],
  ['fps', 'FPS'],
  ['cpu', 'CPU'],
  ['gpu', 'GPU'],
  ['ram', 'RAM'],
  ['disk', 'SSD'],
];
const $ = (id) => document.getElementById(id);

let settings = null;
let appState = null;
let sensors = null;
let allFonts = false;
let previewFrame = null;
let previewSize = { width: 400, height: 300 };
let aiData = { providers: [] };
let aiPreview = null;

function updatePreview() {
  if (!previewFrame) return;
  previewFrame.contentWindow.postMessage({
    type: 'preview:update', visible: activeTab === 'aparencia',
    settings: { ...settings, locked: true, hidden: false, position: null },
    sensors, state: appState, weather: previewWeather, aiUsage: aiData,
  }, '*');
}

let previewWeather = null;

function fitWidgetPreview() {
  const holder = $('widget-preview');
  if (!previewFrame || !holder.clientWidth) return;
  const scale = Math.min(1, holder.clientWidth / previewSize.width, 360 / previewSize.height);
  previewFrame.style.width = `${previewSize.width}px`;
  previewFrame.style.height = `${previewSize.height}px`;
  previewFrame.style.transform = `scale(${scale})`;
  holder.style.height = `${Math.ceil(previewSize.height * scale)}px`;
}

function initPreview() {
  const holder = $('widget-preview');
  window.addEventListener('message', (event) => {
    if (!previewFrame || event.source !== previewFrame.contentWindow || !event.data) return;
    if (event.data.type === 'preview:ready') updatePreview();
    if (event.data.type === 'preview:size' && Number.isFinite(event.data.width) && event.data.width > 0 && Number.isFinite(event.data.height) && event.data.height > 0) {
      const size = { width: Math.ceil(event.data.width), height: Math.ceil(event.data.height) };
      if (size.width === previewSize.width && size.height === previewSize.height && previewFrame.classList.contains('is-ready')) return;
      previewSize = size;
      previewFrame.classList.add('is-ready');
      fitWidgetPreview();
      scheduleLayout();
    }
  });
  let previewFitFrame = 0;
  new ResizeObserver(() => {
    if (!previewFitFrame) previewFitFrame = requestAnimationFrame(() => { previewFitFrame = 0; fitWidgetPreview(); });
  }).observe(holder);
}

function ensurePreview() {
  if (activeTab !== 'aparencia' || previewFrame) return;
  previewFrame = document.createElement('iframe');
  previewFrame.title = t('Prévia do widget');
  previewFrame.src = '../overlay/index.html?preview=1';
  $('widget-preview').appendChild(previewFrame);
}

function save(patch) {
  return window.hud.setSettings(patch);
}

function isLinux() {
  return !!appState && appState.platform === 'linux';
}

function renderPlatform() {
  document.body.dataset.platform = isLinux() ? 'linux' : 'win32';
  $('startWithWindows-label').textContent = t(isLinux() ? 'Iniciar com o sistema' : 'Iniciar com o Windows');
}

function setFill(input) {
  const pct = ((input.value - input.min) / (input.max - input.min)) * 100;
  input.style.setProperty('--fill', `${pct}%`);
}

function setRange(id, value, label) {
  const input = $(id);
  if (document.activeElement !== input) input.value = value;
  $(`${id}-out`).textContent = label;
  setFill(input);
}

function markSegmented(id, value) {
  for (const btn of $(id).querySelectorAll('button')) {
    const selected = btn.dataset.value === value;
    btn.classList.toggle('on', selected);
    btn.setAttribute('aria-pressed', String(selected));
  }
}

function renderVisual() {
  markSegmented('language', i18n.lang());
  markSegmented('theme', settings.theme || 'system');
  markSegmented('layout', settings.layout);
  markSegmented('cardLayout', settings.cardLayout || 'grid');
  $('card-layout-field').hidden = settings.layout !== 'card';
  markSegmented('compactLayout', settings.compactLayout || 'list');
  $('compact-layout-field').hidden = settings.layout !== 'compact';
  setRange('scale', settings.scale, `${Math.round(settings.scale * 100)}%`);
  setRange('opacity', settings.opacity, `${Math.round(settings.opacity * 100)}%`);
}

function renderAccents() {
  const wrap = $('accent');
  if (!wrap.children.length) {
    for (const { color, name } of theme.accents) {
      const btn = document.createElement('button');
      btn.style.setProperty('--c', color);
      btn.addEventListener('click', () => save({ accent: color }));
      wrap.appendChild(btn);
    }
  }
  const current = theme.accents.find((a) => a.color === settings.accent);
  [...wrap.children].forEach((btn, i) => {
    btn.classList.toggle('on', theme.accents[i].color === settings.accent);
    btn.title = t(theme.accents[i].name);
  });
  $('accent-out').textContent = current ? t(current.name) : '';
  theme.apply(settings.accent);
}

function fitPreview(btn) {
  const sample = btn.firstElementChild;
  sample.style.fontSize = '';
  const room = btn.clientWidth - 16;
  if (room > 0 && sample.scrollWidth > room) sample.style.fontSize = `${(13 * room) / sample.scrollWidth}px`;
}

function fitPreviews() {
  for (const btn of document.querySelectorAll('.font-grid button')) fitPreview(btn);
}

function fitPreviewsWhenLoaded() {
  const shown = [...document.querySelectorAll('.font-grid button:not([hidden])')].map((btn) => btn.dataset.font);
  const loads = fonts.list.filter((f) => shown.includes(f.id)).map((f) => document.fonts.load(`13px ${f.family}`, '23:45 78% 52°').catch(() => null));
  Promise.all(loads).then(() => requestAnimationFrame(fitPreviews));
}

function fontGrid(id, part, group) {
  const grid = $(id);
  if (!grid.children.length) {
    for (const f of fonts.forGroup(group)) {
      const btn = document.createElement('button');
      btn.dataset.font = f.id;
      btn.title = f.label;
      const sample = document.createElement('span');
      sample.textContent = part === 'clock' ? '23:45' : '78% · 52°';
      sample.style.fontFamily = fonts.stack(f.id);
      sample.style.fontWeight = Math.max(450, f.weight);
      btn.appendChild(sample);
      const caption = document.createElement('small');
      caption.textContent = f.label;
      btn.appendChild(caption);
      btn.addEventListener('click', () => {
        const patch = { font: f.id };
        if (part === 'clock') patch.weight = f.weight;
        save({ typography: { [part]: patch } });
      });
      grid.appendChild(btn);
    }
  }
  const current = settings.typography[part].font;
  const common = ['geist', 'geist-mono', 'outfit', 'space-grotesk', 'orbitron', 'rajdhani'];
  for (const btn of grid.children) {
    const selected = btn.dataset.font === current;
    btn.classList.toggle('on', selected);
    btn.setAttribute('aria-pressed', String(selected));
    btn.hidden = !allFonts && !selected && !common.includes(btn.dataset.font);
  }
  $(`${id}-out`).textContent = fonts.byId(current).label;
}

function renderTypography() {
  $('fonts-more').textContent = t(allFonts ? 'Mostrar menos fontes' : 'Ver todas as fontes');
  fontGrid('fonts-display', 'clock', 'display');
  fontGrid('fonts-metrics', 'metrics', 'metrics');
  for (const part of ['clock', 'date', 'weather', 'metrics']) {
    const size = settings.typography[part].size;
    setRange(`size-${part}`, size, `${Math.round(size * 100)}%`);
  }
  const clock = settings.typography.clock;
  const weight = clock.weight || fonts.byId(clock.font).weight;
  setRange('weight', weight, String(weight));
}

function renderBackground() {
  const bg = settings.background || {};
  const el = $('bg-current');
  el.textContent = bg.file ? bg.name || bg.file : t('Nenhum fundo animado');
  el.classList.toggle('empty', !bg.file);
  $('bg-clear').hidden = !bg.file;
  $('bg-opacity-field').hidden = !bg.file;
  const opacity = bg.opacity ?? 0.6;
  setRange('bg-opacity', opacity, `${Math.round(opacity * 100)}%`);
}

function renderModules() {
  const wrap = $('modules');
  if (!wrap.children.length) {
    for (const [key] of MODULES) {
      const btn = document.createElement('button');
      btn.dataset.key = key;
      btn.addEventListener('click', () => {
        const on = !settings.modules[key];
        const patch = { modules: { [key]: on } };
        if (key === 'fps') patch.fpsEnabled = on;
        save(patch);
      });
      wrap.appendChild(btn);
    }
  }
  for (const btn of wrap.children) {
    btn.hidden = btn.dataset.key === 'fps' && isLinux();
    btn.classList.toggle('on', !!settings.modules[btn.dataset.key]);
    btn.textContent = t(MODULES.find(([key]) => key === btn.dataset.key)[1]);
  }
}

function renderSwitches() {
  for (const id of ['clock24h', 'showSeconds', 'fpsEnabled', 'adminSensors', 'startWithWindows', 'hoverFade', 'recordSystemAudio', 'recordMic', 'captureWinShiftS']) {
    $(id).checked = !!settings[id];
  }
  for (const id of ['captureCloseOnCopy', 'updateCheck', 'monitoring', 'autoSaveShots']) {
    $(id).checked = settings[id] !== false;
  }
  renderHardwareNames();
}

const HW_MODES = [
  ['label', 'Rótulo'],
  ['name', 'Nome'],
  ['model', 'Simplificado'],
];

function renderHardwareNames() {
  const cpu = sensors && sensors.cpu && sensors.cpu.name;
  const gpu = sensors && sensors.gpu && sensors.gpu.name;
  const signature = `${cpu}|${gpu}|${i18n.lang()}`;
  const defaults = { hwNames: 'name', hwNamesStrip: 'model' };
  for (const id of ['hwNames', 'hwNamesStrip']) {
    const wrap = $(id);
    if (wrap.dataset.sig !== signature) {
      wrap.dataset.sig = signature;
      wrap.innerHTML = '';
      for (const [mode, caption] of HW_MODES) {
        const btn = document.createElement('button');
        btn.dataset.value = mode;
        for (const [key, raw] of [['cpu', cpu], ['gpu', gpu]]) {
          const line = document.createElement('span');
          line.className = 'hw-line';
          line.textContent = window.HudHardware.label(key, raw || (key === 'cpu' ? 'Intel Core i7-12700F' : 'NVIDIA GeForce RTX 4060 Ti'), mode);
          btn.appendChild(line);
        }
        const small = document.createElement('small');
        small.textContent = t(caption);
        btn.appendChild(small);
        wrap.appendChild(btn);
      }
    }
    const current = settings[id] || defaults[id];
    for (const btn of wrap.children) btn.classList.toggle('on', btn.dataset.value === current);
  }
}

function renderCity() {
  const el = $('city-current');
  const c = settings.city;
  el.classList.toggle('empty', !c);
  el.innerHTML = '';
  if (!c) {
    el.textContent = t('Nenhuma cidade escolhida');
    return;
  }
  el.textContent = c.name;
  const small = document.createElement('small');
  small.textContent = [c.admin1, c.country].filter(Boolean).join(', ');
  el.appendChild(small);
}

function defaultDisk(disks) {
  return disks.find((d) => d.system) || disks.find((d) => typeof d.temp === 'number') || disks[0];
}

function renderDisks() {
  const select = $('disk');
  const disks = (sensors && sensors.disks) || [];
  const signature = disks.map((d) => `${d.id}:${d.name}`).join('|') + settings.diskId + i18n.lang();
  if (select.dataset.sig === signature) return;
  select.dataset.sig = signature;
  select.innerHTML = '';
  if (!disks.length) {
    const opt = document.createElement('option');
    opt.textContent = t('Nenhum disco lido');
    select.appendChild(opt);
    select.disabled = true;
    return;
  }
  select.disabled = false;
  const chosen = disks.find((d) => d.id === settings.diskId) || defaultDisk(disks);
  for (const d of disks) {
    const opt = document.createElement('option');
    opt.value = d.id;
    opt.textContent = d.letters ? `${d.letters} · ${d.name}` : d.name;
    opt.selected = d === chosen;
    select.appendChild(opt);
  }
}

function renderDisplays() {
  const select = $('display');
  const list = (appState && appState.displays) || [];
  const holder = settings.layout === 'dock' ? settings.dock : settings.position;
  const current = holder ? holder.displayId : list[0] && list[0].id;
  select.innerHTML = '';
  for (const d of list) {
    const opt = document.createElement('option');
    opt.value = d.id;
    opt.textContent = d.label;
    opt.selected = d.id === current;
    select.appendChild(opt);
  }
}

function statusItem(level, title, detail) {
  const li = document.createElement('li');
  if (level) li.className = level;
  const body = document.createElement('div');
  body.textContent = t(title);
  if (detail) {
    const small = document.createElement('small');
    small.textContent = t(detail);
    body.appendChild(small);
  }
  li.appendChild(body);
  return li;
}

function renderVersion() {
  const update = appState && appState.update;
  const version = (appState && appState.version) || '';
  $('version-text').textContent = update ? t('Nova versão {v} disponível', { v: update.version }) : t('Versão {v}', { v: version });
  $('update-open').hidden = !update;
}

const FOLDER_KEYS = { shots: 'shotsFolder', videos: 'videosFolder' };

function renderFolders() {
  const folders = (appState && appState.folders) || {};
  for (const row of document.querySelectorAll('.folder')) {
    const kind = row.dataset.kind;
    row.querySelector('.folder-path').textContent = folders[kind] || '';
    row.querySelector('[data-folder="reset"]').hidden = !settings[FOLDER_KEYS[kind]];
  }
}

function renderStatus() {
  const list = $('status');
  list.innerHTML = '';
  if (appState && appState.persistence && appState.persistence.error) list.appendChild(statusItem('warn', 'Não deu pra salvar as configurações', 'Seus ajustes estão ativos nesta sessão. Confira o acesso à pasta de dados.'));
  if (appState && appState.persistence && appState.persistence.recovered) list.appendChild(statusItem('warn', 'Configurações recuperadas', 'O arquivo anterior estava inválido. Usamos a cópia de segurança quando disponível.'));
  const st = (appState && appState.sensor) || {};
  if (st.missing) {
    list.appendChild(statusItem('warn', 'Ajudante de sensores não encontrado', 'Rode "npm run setup" pra compilar'));
    return;
  }
  list.appendChild(statusItem(st.running ? 'ok' : 'warn', st.running ? 'Lendo sensores' : 'Sensores parados'));
  if (st.starting) list.appendChild(statusItem('warn', 'Carregando sensores…', 'Aguardando a conexão com o ajudante de sensores.'));
  if (isLinux()) {
    list.appendChild(statusItem('warn', 'FPS ainda não funciona no Linux', 'CPU, GPU, RAM, disco, relógio, clima, captura e gravação funcionam normal.'));
    return;
  }
  const admin = sensors ? sensors.admin : false;
  list.appendChild(
    statusItem(
      admin ? 'ok' : 'warn',
      admin ? 'Rodando como admin' : 'Rodando sem admin',
      admin ? '' : st.elevationDenied ? 'O pedido de admin foi recusado. FPS e temperatura da CPU e do SSD ficam de fora.' : 'FPS e temperatura da CPU e do SSD ficam de fora.',
    ),
  );
  const pawn = sensors ? sensors.pawnio : false;
  list.appendChild(
    statusItem(
      pawn ? 'ok' : 'warn',
      pawn ? 'PawnIO instalado' : 'PawnIO não instalado',
      pawn ? '' : 'É o driver que lê a temperatura da CPU. Instale e reinicie os sensores.',
    ),
  );
  $('pawnio').hidden = pawn;
  $('restart-admin').hidden = admin;
}

function renderLock() {
  $('lock').textContent = settings.locked ? t('Destravar pra mover') : t('Travar posição');
}

const HOTKEY_ROWS = [
  ['capture', 'Capturar tela'],
  ['record', 'Gravar vídeo (aperta de novo pra parar)'],
  ['history', 'Abrir os últimos prints'],
  ['lock', 'Destravar / travar pra mover e redimensionar'],
  ['fps', 'Liga / desliga FPS'],
  ['visible', 'Mostrar / esconder o monitor'],
];
const SOLO_KEYS = /^(F([1-9]|1[0-9]|2[0-4])|PrintScreen|Home|End|Insert|Delete|PageUp|PageDown|Scrolllock|num.+)$/;
const KEY_MAP = {
  PrintScreen: 'PrintScreen',
  Home: 'Home',
  End: 'End',
  Insert: 'Insert',
  Delete: 'Delete',
  PageUp: 'PageUp',
  PageDown: 'PageDown',
  ArrowUp: 'Up',
  ArrowDown: 'Down',
  ArrowLeft: 'Left',
  ArrowRight: 'Right',
  Space: 'Space',
  Tab: 'Tab',
  Enter: 'Enter',
  Backquote: '`',
  Minus: '-',
  Equal: '=',
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
  ScrollLock: 'Scrolllock',
  NumpadAdd: 'numadd',
  NumpadSubtract: 'numsub',
  NumpadMultiply: 'nummult',
  NumpadDivide: 'numdiv',
  NumpadDecimal: 'numdec',
};
let recording = null;
let hotkeyError = '';

function keyName(e) {
  if (/^Key[A-Z]$/.test(e.code)) return e.code.slice(3);
  if (/^Digit[0-9]$/.test(e.code)) return e.code.slice(5);
  if (/^F([1-9]|1[0-9]|2[0-4])$/.test(e.code)) return e.code;
  if (/^Numpad[0-9]$/.test(e.code)) return `num${e.code.slice(6)}`;
  return KEY_MAP[e.code] || null;
}

function pretty(accelerator) {
  return accelerator.replace('CommandOrControl', 'Ctrl').replace('PrintScreen', 'Print Screen').split('+');
}

function renderHotkeys() {
  const hook = appState && appState.captureShortcut;
  const hookStatus = $('capture-shortcut-status');
  const message = !settings.captureWinShiftS ? 'Atalho do Windows mantido.'
    : recording ? 'Atalho em pausa enquanto você edita uma combinação.'
    : hook && hook.missing ? 'Ajudante do atalho não encontrado. Reinstale o app ou compile o ajudante de teclado.'
    : hook && hook.hookActive ? 'Win+Shift+S ativo. Ctrl+Win+Shift+S também funciona.'
    : !hook || hook.starting ? 'Ativando o atalho de captura…'
    : 'Atalho indisponível. Tentando reconectar…';
  hookStatus.textContent = t(message);
  hookStatus.classList.toggle('error', !!settings.captureWinShiftS && !!hook && !hook.hookActive && !hook.starting && !recording);
  const wrap = $('hotkeys');
  const keys = settings.hotkeys || {};
  const status = (appState && appState.hotkeyStatus) || {};
  wrap.innerHTML = '';
  for (const [id, label] of HOTKEY_ROWS) {
    if (id === 'fps' && isLinux()) continue;
    const row = document.createElement('div');
    row.className = 'hotkey';
    const name = document.createElement('span');
    name.textContent = t(label);
    if (status[id] === 'busy' || status[id] === 'invalid') {
      row.classList.add('bad');
      const small = document.createElement('small');
      small.textContent = status[id] === 'busy' ? t('Outro programa já usa esse atalho') : t('Atalho inválido');
      name.appendChild(small);
    }
    const btn = document.createElement('button');
    btn.className = 'hk-btn';
    btn.dataset.id = id;
    if (recording === id) {
      btn.classList.add('rec');
      btn.textContent = t('Aperte a tecla…');
    } else if (keys[id]) {
      for (const part of pretty(keys[id])) {
        const kbd = document.createElement('kbd');
        kbd.textContent = part;
        btn.appendChild(kbd);
      }
    } else {
      btn.textContent = t('Sem atalho');
      btn.classList.add('empty');
    }
    row.append(name, btn);
    wrap.appendChild(row);
  }
  const help = $('hotkey-help');
  help.classList.toggle('error', !!hotkeyError);
  if (hotkeyError) help.textContent = hotkeyError;
  else help.textContent = t(help.dataset.text);
}

function startRecording(id) {
  recording = id;
  hotkeyError = '';
  window.hud.pauseHotkeys();
  renderHotkeys();
}

function stopRecording() {
  if (!recording) return;
  recording = null;
  window.hud.resumeHotkeys();
  renderHotkeys();
}

function onHotkeyKey(e) {
  if (!recording) return;
  e.preventDefault();
  e.stopPropagation();
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return;
  const mods = [];
  if (e.ctrlKey) mods.push('Ctrl');
  if (e.altKey) mods.push('Alt');
  if (e.shiftKey) mods.push('Shift');
  if (e.metaKey) mods.push('Super');
  if (!mods.length && e.key === 'Escape') {
    hotkeyError = '';
    stopRecording();
    return;
  }
  if (!mods.length && e.key === 'Backspace') {
    const id = recording;
    stopRecording();
    save({ hotkeys: { [id]: '' } });
    return;
  }
  const key = keyName(e);
  if (!key) return;
  if (!mods.length && !SOLO_KEYS.test(key)) {
    hotkeyError = t('Essa tecla sozinha ia parar de funcionar no Windows inteiro. Use com Ctrl, Alt ou Shift, ou uma tecla especial (Print Screen, F13–F24, Home…).');
    renderHotkeys();
    return;
  }
  const value = [...mods, key].join('+');
  const taken = HOTKEY_ROWS.find(([other]) => other !== recording && (settings.hotkeys || {})[other] === value);
  if (taken) {
    hotkeyError = t('Esse atalho já tá em "{name}".', { name: t(taken[1]) });
    renderHotkeys();
    return;
  }
  const id = recording;
  hotkeyError = '';
  stopRecording();
  save({ hotkeys: { [id]: value } });
}

function renderAll() {
  renderPlatform();
  renderVisual();
  renderAccents();
  renderTypography();
  renderBackground();
  renderModules();
  renderSwitches();
  renderCity();
  renderDisks();
  renderDisplays();
  renderStatus();
  renderVersion();
  renderFolders();
  renderLock();
  renderHotkeys();
  renderAiUsage();
  ensurePreview();
  updatePreview();
  scheduleLayout();
}

function renderAiUsage() {
  const config = settings.aiUsage || {};
  $('ai-enabled').checked = !!config.enabled;
  $('ai-mode').querySelectorAll('button').forEach(button => button.classList.toggle('on', button.dataset.value === (config.mode || 'separate')));
  for (const [id, value] of [['ai-style', config.style || 'full'], ['ai-measure', config.measure || 'used'], ['ai-bars', config.barLayout || 'stacked'], ['ai-edge', config.edge || 'right']]) $(id).querySelectorAll('button').forEach(button => button.classList.toggle('on', button.dataset.value === value));
  $('ai-edge-field').hidden = config.mode !== 'lateral';
  $('ai-bars-field').hidden = config.style === 'mini' || config.mode === 'lateral';
  $('ai-style').closest('.field').hidden = config.mode === 'lateral';
  if (!aiPreview) aiPreview = window.HudAiUsage.mount($('ai-live-preview'), { id: 'settings-ai', config });
  aiPreview.configure(config);
  aiPreview.render(aiData);
  $('ai-preview-empty').hidden = window.HudAiUsage.visible(aiData).length > 0;
  if (!$('ai-providers').children.length) {
    for (const [id, name] of [['codex', 'Codex'], ['claude', 'Claude'], ['antigravity', 'Antigravity']]) {
      const row = document.createElement('div');
      row.className = 'ai-provider-setting';
      const label = document.createElement('label');
      label.className = 'switch-row';
      const text = document.createElement('span');
      text.textContent = name;
      const detail = document.createElement('small');
      detail.id = `ai-status-${id}`;
      text.appendChild(detail);
      const input = document.createElement('input');
      input.type = 'checkbox'; input.className = 'switch'; input.id = `ai-provider-${id}`;
      input.addEventListener('change', () => save({ aiUsage: { providers: { [id]: input.checked } } }));
      label.append(text, input); row.appendChild(label);
      if (id !== 'antigravity') {
        const login = document.createElement('button');
        login.type = 'button'; login.className = 'btn ghost'; login.textContent = t('Entrar'); login.id = `ai-connect-${id}`;
        login.addEventListener('click', async () => {
          login.disabled = true;
          login.textContent = t('Conectando…');
          $('ai-feedback').textContent = t('Conclua a entrada no navegador. Nenhuma mensagem será enviada.');
          try {
            const ok = await window.hud.connectAi(id);
            $('ai-feedback').textContent = t(ok ? 'Conta conectada.' : 'Entrada não concluída. Abra o aplicativo, confira o login e tente atualizar os limites.');
          } catch {
            $('ai-feedback').textContent = t('Não deu pra conectar. Abra o aplicativo e tente novamente.');
          } finally { login.disabled = false; login.textContent = t('Entrar'); }
        });
        row.appendChild(login);
      }
      $('ai-providers').appendChild(row);
    }
  }
  for (const id of ['codex', 'claude', 'antigravity']) {
    $(`ai-provider-${id}`).checked = config.providers?.[id] !== false;
    const provider = aiData.providers.find(item => item.id === id);
    const status = !config.enabled ? 'Desligado' : provider?.status === 'ready' ? 'Conectado' : provider?.status === 'signin' ? 'Entre na conta pelo aplicativo' : provider?.status === 'expired' ? 'Sessão vencida · abra o Claude Code para renovar' : provider?.status === 'unsupported' ? 'Instale o Antigravity CLI (agy) para consultar o uso' : provider?.status === 'stale' ? 'Última leitura salva · tentando atualizar' : provider?.status === 'install' ? 'Aplicativo não encontrado' : provider?.status === 'open' ? 'Abra o Antigravity ou instale o CLI (agy)' : provider?.status === 'loading' ? 'Consultando limites…' : 'Sem leitura disponível';
    $(`ai-status-${id}`).textContent = t(status);
  }
  $('ai-reset-position').disabled = !config.enabled || config.mode === 'integrated' && !['dock', 'bar'].includes(settings.layout);
}

const COLUMN_MIN = 400;
const TABS = ['sistema', 'captura', 'conteudo', 'atalhos', 'aparencia', 'ias'];
const sections = [...document.querySelectorAll('main > section')];
let activeTab = readTab();
let layoutKey = '';
let layoutFrame = 0;
let appearanceLayout = { key: '', groups: [] };

function readTab() {
  try {
    const saved = localStorage.getItem('ugm-tab');
    return TABS.includes(saved) ? saved : TABS[0];
  } catch {
    return TABS[0];
  }
}

function setTab(tab) {
  if (!TABS.includes(tab) || tab === activeTab) return;
  activeTab = tab;
  try {
    localStorage.setItem('ugm-tab', tab);
  } catch {}
  renderTabs();
  window.scrollTo(0, 0);
  layoutColumns();
  ensurePreview();
  updatePreview();
}

function renderTabs() {
  for (const btn of document.querySelectorAll('#tabs button')) btn.classList.toggle('on', btn.dataset.tab === activeTab);
}

function makeColumns(count) {
  return Array.from({ length: count }, () => {
    const col = document.createElement('div');
    col.className = 'col';
    return col;
  });
}

function placeSection(parent, section, before = null) {
  if (section.parentElement === parent && section.nextElementSibling === before) return;
  if (parent.moveBefore && parent.isConnected && section.isConnected) parent.moveBefore(section, before);
  else parent.insertBefore(section, before);
}

function partition(heights, count, gap) {
  const n = heights.length;
  const total = (a, b) => heights.slice(a, b).reduce((s, h) => s + h, 0) + gap * Math.max(0, b - a - 1);
  let best = null;
  const walk = (start, left, ranges) => {
    if (left === 1) {
      const all = [...ranges, [start, n]];
      const sizes = all.map(([a, b]) => total(a, b));
      const score = Math.max(...sizes) * 1000 + (Math.max(...sizes) - Math.min(...sizes));
      if (!best || score < best.score) best = { score, all };
      return;
    }
    for (let end = start + 1; end <= n - left + 1; end++) walk(end, left - 1, [...ranges, [start, end]]);
  };
  walk(0, Math.min(count, n), []);
  return best.all;
}

function layoutColumns() {
  layoutFrame = 0;
  const main = document.querySelector('main');
  const stash = $('stash');
  const style = getComputedStyle(main);
  const gap = parseFloat(style.columnGap) || 12;
  const inner = main.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const visible = sections.filter((s) => s.dataset.tab === activeTab && !(isLinux() && s.classList.contains('win-only')));
  const count = Math.max(1, Math.min(3, visible.length, Math.floor((inner + gap) / (COLUMN_MIN + gap))));
  for (const s of sections) {
    if (!visible.includes(s) && s.parentElement !== stash) placeSection(stash, s);
  }
  main.style.setProperty('--cols', String(count));
  const columns = [...main.children].filter(element => element.classList.contains('col'));
  while (columns.length < count) {
    const column = makeColumns(1)[0];
    main.appendChild(column);
    columns.push(column);
  }
  const current = columns.slice(0, count);
  if (activeTab === 'aparencia' && count > 1) {
    for (const section of visible) section.classList.remove('grow');
    if (visible.some(section => !current.includes(section.parentElement))) {
      visible.forEach((section, i) => placeSection(current[i % count], section));
    }
    const key = JSON.stringify([count, Math.round(inner), allFonts, settings.layout, settings.cardLayout, settings.compactLayout, !!previewFrame?.classList.contains('is-ready'), visible.length, i18n.lang()]);
    if (appearanceLayout.key !== key) {
      const groups = current.map(() => []);
      groups[0].push($('preview-section'));
      groups[1].push($('style-section'));
      const heights = groups.map(group => group.reduce((height, section) => height + section.offsetHeight + gap, 0));
      for (const section of visible) {
        if (['preview-section', 'style-section'].includes(section.id)) continue;
        const shortest = heights.indexOf(Math.min(...heights));
        groups[shortest].push(section);
        heights[shortest] += section.offsetHeight + gap;
      }
      appearanceLayout = { key, groups };
    }
    appearanceLayout.groups.forEach((group, i) => {
      let before = null;
      for (const section of [...group].reverse()) {
        placeSection(current[i], section, before);
        before = section;
      }
    });
    for (const column of columns.slice(count)) column.remove();
    layoutKey = '';
    requestAnimationFrame(fitPreviews);
    return;
  }
  if (visible.some(section => !current.includes(section.parentElement))) {
    visible.forEach((section, i) => placeSection(current[i % count], section));
  }
  const grown = visible.filter((s) => s.classList.contains('grow'));
  grown.forEach((s) => s.classList.remove('grow'));
  const heights = visible.map((s) => s.offsetHeight);
  const key = `${activeTab}:${count}:${heights.join(',')}`;
  if (key === layoutKey) {
    grown.forEach((s) => s.classList.add('grow'));
    return;
  }
  layoutKey = key;
  const ranges = partition(heights, count, gap);
  ranges.forEach(([a, b], i) => {
    let before = null;
    for (let j = b - 1; j >= a; j--) {
      placeSection(current[i], visible[j], before);
      before = visible[j];
    }
    if (count > 1) visible[b - 1].classList.add('grow');
  });
  for (const column of columns.slice(count)) column.remove();
  requestAnimationFrame(fitPreviews);
}

function scheduleLayout() {
  if (!layoutFrame) layoutFrame = requestAnimationFrame(layoutColumns);
}

function bind() {
  $('ai-enabled').addEventListener('change', event => save({ aiUsage: { enabled: event.target.checked } }));
  $('ai-mode').addEventListener('click', event => {
    const button = event.target.closest('button');
    if (button) save({ aiUsage: { mode: button.dataset.value } });
  });
  for (const [id, field] of [['ai-style', 'style'], ['ai-measure', 'measure'], ['ai-bars', 'barLayout'], ['ai-edge', 'edge']]) $(id).addEventListener('click', event => {
    const button = event.target.closest('button');
    if (button) save({ aiUsage: { [field]: button.dataset.value } });
  });
  $('ai-refresh').addEventListener('click', async event => {
    event.target.disabled = true;
    try { aiData = await window.hud.refreshAiUsage(); renderAiUsage(); updatePreview(); } finally { event.target.disabled = false; }
  });
  $('ai-reset-position').addEventListener('click', () => window.hud.resetAiPosition());
  initPreview();
  for (const input of document.querySelectorAll('input[id], select[id]')) {
    const label = input.closest('.field')?.querySelector('.label');
    if (label && !input.labels.length) {
      label.id = label.id || `${input.id}-label`;
      input.setAttribute('aria-labelledby', label.id);
    }
  }
  renderTabs();
  $('tabs').addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (btn) setTab(btn.dataset.tab);
  });
  window.addEventListener('resize', () => {
    scheduleLayout();
    fitPreviews();
  });
  $('hotkey-help').dataset.text = $('hotkey-help').textContent.replace(/\s+/g, ' ').trim();
  $('hotkeys').addEventListener('click', (e) => {
    const btn = e.target.closest('.hk-btn');
    if (!btn) return;
    if (recording === btn.dataset.id) stopRecording();
    else startRecording(btn.dataset.id);
  });
  window.addEventListener('keydown', onHotkeyKey, true);
  window.addEventListener('keyup', (e) => {
    if (recording && e.code === 'PrintScreen') onHotkeyKey(e);
  }, true);
  window.addEventListener('blur', stopRecording);
  document.fonts.ready.then(() => {
    fitPreviews();
    scheduleLayout();
  });
  for (const id of ['language', 'theme', 'cardLayout', 'compactLayout']) {
    $(id).addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (btn) save({ [id]: btn.dataset.value });
    });
  }
  $('layout').addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (btn) save({ layout: btn.dataset.value });
  });
  for (const id of ['scale', 'opacity']) {
    $(id).addEventListener('input', (e) => {
      setFill(e.target);
      save({ [id]: Number(e.target.value) });
    });
  }
  for (const part of ['clock', 'date', 'weather', 'metrics']) {
    $(`size-${part}`).addEventListener('input', (e) => {
      setFill(e.target);
      save({ typography: { [part]: { size: Number(e.target.value) } } });
    });
  }
  $('weight').addEventListener('input', (e) => {
    setFill(e.target);
    save({ typography: { clock: { weight: Number(e.target.value) } } });
  });
  $('bg-opacity').addEventListener('input', (e) => {
    setFill(e.target);
    save({ background: { opacity: Number(e.target.value) } });
  });
  for (const id of ['hwNames', 'hwNamesStrip']) {
    $(id).addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (btn) save({ [id]: btn.dataset.value });
    });
  }
  $('bg-choose').addEventListener('click', () => window.hud.chooseBackground());
  $('bg-clear').addEventListener('click', () => window.hud.clearBackground());
  $('fonts-more').addEventListener('click', () => {
    allFonts = !allFonts;
    $('fonts-more').textContent = t(allFonts ? 'Mostrar menos fontes' : 'Ver todas as fontes');
    $('fonts-more').setAttribute('aria-expanded', String(allFonts));
    renderTypography();
    fitPreviewsWhenLoaded();
    scheduleLayout();
  });
  for (const id of ['clock24h', 'showSeconds', 'adminSensors', 'startWithWindows', 'hoverFade', 'captureCloseOnCopy', 'recordSystemAudio', 'recordMic', 'updateCheck', 'monitoring', 'autoSaveShots', 'captureWinShiftS']) {
    $(id).addEventListener('change', (e) => save({ [id]: e.target.checked }));
  }
  $('history-open').addEventListener('click', () => window.hud.openHistory());
  for (const row of document.querySelectorAll('.folder')) {
    const kind = row.dataset.kind;
    row.querySelector('[data-folder="open"]').addEventListener('click', () => window.hud.openFolder(kind));
    row.querySelector('[data-folder="choose"]').addEventListener('click', () => window.hud.chooseFolder(kind));
    row.querySelector('[data-folder="reset"]').addEventListener('click', () => save({ [FOLDER_KEYS[kind]]: null }));
  }
  $('fpsEnabled').addEventListener('change', (e) => {
    const on = e.target.checked;
    save(on ? { fpsEnabled: true, modules: { fps: true } } : { fpsEnabled: false });
  });
  $('disk').addEventListener('change', (e) => save({ diskId: e.target.value }));
  $('display').addEventListener('change', (e) => window.hud.moveToDisplay(Number(e.target.value)));
  $('lock').addEventListener('click', () => save({ locked: !settings.locked }));
  $('restart-admin').addEventListener('click', () => window.hud.restartSensors(true));
  $('pawnio').addEventListener('click', () => window.hud.openPawnIo());
  $('update-open').addEventListener('click', () => window.hud.openUpdate());

  let timer = null;
  let seq = 0;
  $('city-search').addEventListener('input', (e) => {
    clearTimeout(timer);
    const q = e.target.value;
    timer = setTimeout(async () => {
      const mine = ++seq;
      const results = await window.hud.searchCity(q);
      if (mine !== seq) return;
      const ul = $('city-results');
      ul.innerHTML = '';
      for (const r of results) {
        const li = document.createElement('li');
        li.textContent = r.name;
        const small = document.createElement('small');
        small.textContent = [r.admin1, r.country].filter(Boolean).join(', ');
        li.appendChild(small);
        li.addEventListener('click', () => {
          save({ city: r });
          ul.innerHTML = '';
          $('city-search').value = '';
        });
        ul.appendChild(li);
      }
      scheduleLayout();
    }, 300);
  });
}

async function init() {
  settings = await window.hud.getSettings();
  appState = await window.hud.getState();
  sensors = await window.hud.lastSensors();
  previewWeather = await window.hud.lastWeather();
  aiData = await window.hud.lastAiUsage?.() || { providers: [] };
  bind();
  i18n.setLang(settings.language);
  i18n.apply();
  renderAll();
  window.hud.onSettings((next) => {
    settings = next;
    if (settings.language !== i18n.lang()) {
      i18n.setLang(settings.language);
      i18n.apply();
    }
    renderAll();
  });
  window.hud.onState((next) => {
    appState = next;
    renderStatus();
    renderVersion();
    renderFolders();
    renderDisplays();
    renderHotkeys();
    scheduleLayout();
    updatePreview();
  });
  window.hud.onSensors((data) => {
    const statusChanged = !sensors || sensors.admin !== data.admin || sensors.pawnio !== data.pawnio;
    sensors = data;
    updatePreview();
    renderDisks();
    renderHardwareNames();
    if (statusChanged) {
      renderStatus();
      scheduleLayout();
    }
  });
  window.hud.onWeather((data) => { previewWeather = data; updatePreview(); });
  window.hud.onAiUsage?.(data => { aiData = data; renderAiUsage(); updatePreview(); scheduleLayout(); });
  window.hud.onSettingsTab?.(setTab);
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState === 'hidden') return;
    [sensors, appState, previewWeather] = await Promise.all([window.hud.lastSensors(), window.hud.getState(), window.hud.lastWeather()]);
    renderAll();
  });
  fitPreviewsWhenLoaded();
  window.hud.settingsReady();
}

init();
