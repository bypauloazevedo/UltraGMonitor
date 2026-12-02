const { BrowserWindow, screen } = require('electron');
const paths = require('./paths');

// Tempo com o mouse parado na borda antes de abrir a lateral recolhida. Evita abrir
// sem querer ao usar a barra de rolagem de um app maximizado, que fica na mesma borda.
const HOVER_INTENT_MS = 250;
// Intervalo da checagem do mouse: mais espaçado com a lateral recolhida, que é o caso
// comum durante o jogo, e rápido só enquanto ela está aberta.
const POINTER_IDLE_MS = 100;
const POINTER_ACTIVE_MS = 40;

class AiPanel {
  constructor(settings, isRecording = () => false) {
    this.settings = settings;
    this.isRecording = isRecording;
    this.win = null;
    this.placing = false;
    this.capturing = false;
    this.saveTimer = null;
    this.ready = false;
    this.pendingBounds = null;
    this.hasContent = false;
    this.contentHeight = 0;
    this.placed = false;
    this.lastStyle = null;
    this.lastMode = null;
    this.lastEdge = null;
    this.detailWin = null;
    this.detailReady = false;
    this.detailHeight = 0;
    this.expanded = false;
    this.closeTimer = null;
    this.collapseTimer = null;
    this.railCollapsed = true;
    this.hovered = new Set();
    this.hoverTimer = null;
    this.hoverIntentSince = 0;
    this.autoHidden = false;
    this.pointerWatching = false;
    this.now = () => Date.now();
    this.windowLateral = null;
    this.onDisplays = () => this.place();
    for (const event of ['display-added', 'display-removed', 'display-metrics-changed']) screen.on(event, this.onDisplays);
  }

  separate() {
    const s = this.settings.get();
    return s.aiUsage?.enabled && (['separate', 'lateral'].includes(s.aiUsage.mode) || ['dock', 'bar'].includes(s.layout));
  }

  create() {
    const lateral = this.settings.get().aiUsage.mode === 'lateral';
    if (this.win && !this.win.isDestroyed()) {
      if (this.windowLateral === lateral) return;
      this.win.destroy();
    }
    this.windowLateral = lateral;
    this.win = new BrowserWindow({ width: lateral ? 64 : 340, height: 140, minWidth: lateral ? 1 : 200, minHeight: 80, maxWidth: 700, frame: false, transparent: lateral, backgroundColor: lateral ? '#00000000' : '#0c0e13', resizable: !lateral, thickFrame: !lateral, roundedCorners: !lateral, maximizable: false, minimizable: false, fullscreenable: false, skipTaskbar: true, focusable: true, hasShadow: false, alwaysOnTop: true, show: false, title: 'UltraGMonitor · Uso das IAs', icon: paths.asset('icon.png'), webPreferences: { preload: paths.preload(), contextIsolation: true, sandbox: true, backgroundThrottling: false } });
    this.win.setAlwaysOnTop(true, 'screen-saver');
    this.win.setContentProtection(!!this.isRecording());
    this.win.setIgnoreMouseEvents(this.capturing);
    this.win.loadFile(paths.page('ai'));
    this.win.once('ready-to-show', () => { this.ready = true; this.place(); this.refreshVisibility(); });
    const save = () => {
      if (this.placing || !this.win || this.win.isDestroyed()) return;
      clearTimeout(this.saveTimer);
      this.pendingBounds = this.boundsToSave();
      this.pendingKey = this.settings.get().aiUsage.mode === 'lateral' ? 'aiLateralBounds' : 'aiUsageBounds';
      this.saveTimer = setTimeout(() => { if (this.pendingBounds) { if (this.pendingKey === 'aiLateralBounds') { this.place(); this.pendingBounds = this.boundsToSave(); } this.settings.update({ [this.pendingKey]: this.pendingBounds }); this.pendingBounds = null; } }, 250);
      this.placeDetails();
    };
    this.win.on('moved', save);
    this.win.on('resized', save);
    this.win.on('closed', () => { clearTimeout(this.saveTimer); clearTimeout(this.closeTimer); clearTimeout(this.collapseTimer); clearTimeout(this.hoverTimer); this.hoverTimer = null; this.hoverIntentSince = 0; this.hovered.clear(); this.railCollapsed = true; if (this.pendingBounds) this.settings.update({ [this.pendingKey]: this.pendingBounds }); this.pendingBounds = null; this.ready = false; this.placed = false; this.lastStyle = null; this.hasContent = false; this.contentHeight = 0; this.win = null; this.detailWin?.destroy(); });
  }

  place(reset = false) {
    if (!this.win || this.win.isDestroyed()) return;
    const config = this.settings.get().aiUsage;
    const lateral = config.mode === 'lateral';
    if (this.lastMode !== config.mode && this.pendingBounds) { clearTimeout(this.saveTimer); this.settings.update({ [this.pendingKey]: this.pendingBounds }); this.pendingBounds = null; }
    if (lateral && this.lastMode !== 'lateral') this.railCollapsed = true;
    const saved = reset ? null : this.settings.get()[lateral ? 'aiLateralBounds' : 'aiUsageBounds'];
    const current = this.placed && this.lastMode === config.mode && !reset ? this.win.getBounds() : saved;
    const area = (current ? screen.getDisplayMatching(current) : screen.getPrimaryDisplay()).workArea;
    const style = this.settings.get().aiUsage?.style || 'full';
    const preset = { full: 340, compact: 300, mini: 220 }[style] || 340;
    const lateralWidth = this.railCollapsed ? 4 : 64;
    const minimum = lateral ? lateralWidth : style === 'mini' ? 220 : style === 'compact' ? 260 : 280;
    const changed = this.lastStyle && this.lastStyle !== style;
    const width = lateral ? lateralWidth : Math.max(minimum, Math.min(changed ? preset : current?.width || preset, 700, area.width));
    const height = Math.max(80, Math.min(this.contentHeight || 140, area.height - 32));
    const right = this.settings.get().layout === 'dock' || this.settings.get().position?.anchorX === 'left';
    const x = lateral ? config.edge === 'left' ? area.x : area.x + area.width - width : Math.max(area.x, Math.min(current?.x ?? (right ? area.x + area.width - width - 24 : area.x + 24), area.x + area.width - width));
    const y = Math.max(area.y, Math.min(current?.y ?? area.y + 24, area.y + area.height - height));
    this.placing = true;
    this.win.setResizable(!lateral);
    this.win.setMinimumSize(0, 0);
    this.win.setMaximumSize(lateral ? lateralWidth : 700, height);
    this.win.setMinimumSize(minimum, height);
    this.win.setBounds({ x, y, width, height });
    if (lateral) {
      const actual = this.win.getBounds();
      const alignedX = config.edge === 'left' ? area.x : area.x + area.width - actual.width;
      if (actual.x !== alignedX) this.win.setBounds({ ...actual, x: alignedX });
    }
    this.win.setIgnoreMouseEvents(this.capturing || lateral && this.railCollapsed, { forward: true });
    this.placing = false;
    this.placed = true;
    this.lastStyle = style;
    this.lastMode = config.mode;
    this.lastEdge = config.edge;
    this.win.webContents?.send('ai:rail-state', this.railCollapsed);
    this.placeDetails();
  }

  boundsToSave() {
    const bounds = this.win.getBounds();
    if (this.settings.get().aiUsage.mode !== 'lateral') return bounds;
    const area = screen.getDisplayMatching(bounds).workArea;
    return { ...bounds, x: this.settings.get().aiUsage.edge === 'left' ? area.x : area.x + area.width - 64, width: 64 };
  }

  setHovered(sender, active) {
    if (this.settings.get().aiUsage.mode !== 'lateral' || !this.owns(sender)) return;
    const key = sender === this.win?.webContents ? 'rail' : 'detail';
    if (active) this.hovered.add(key); else this.hovered.delete(key);
    clearTimeout(this.collapseTimer);
    this.collapseTimer = null;
    if (this.hovered.size) {
      if (active && key === 'detail') clearTimeout(this.closeTimer);
      if (this.railCollapsed) {
        this.win.moveTop();
        this.railCollapsed = false;
        this.place();
      }
      return;
    }
    if (this.expanded) this.setExpanded({ open: false, outside: true });
    this.collapseTimer = setTimeout(() => {
      this.collapseTimer = null;
      if (this.hovered.size) return;
      this.railCollapsed = true;
      this.setExpanded({ open: false, immediate: true });
      this.place();
    }, 320);
  }

  checkPointer() {
    if (this.capturing || !this.win?.isVisible() || this.settings.get().aiUsage.mode !== 'lateral') return;
    const point = screen.getCursorScreenPoint();
    const rail = this.win.getBounds();
    const width = this.railCollapsed ? 6 : rail.width;
    const activation = { ...rail, x: this.settings.get().aiUsage.edge === 'left' ? rail.x : rail.x + rail.width - width, width };
    const inside = rect => point.x >= rect.x && point.x < rect.x + rect.width && point.y >= rect.y && point.y < rect.y + rect.height;
    let overRail = inside(activation);
    if (overRail && this.railCollapsed && !this.hovered.size) {
      const now = this.now();
      if (!this.hoverIntentSince) this.hoverIntentSince = now;
      if (now - this.hoverIntentSince < HOVER_INTENT_MS) overRail = false;
    } else if (!overRail) this.hoverIntentSince = 0;
    const overDetail = !!this.detailWin?.isVisible() && inside(this.detailWin.getBounds());
    if (overRail !== this.hovered.has('rail')) this.setHovered(this.win.webContents, overRail);
    if (this.detailWin && overDetail !== this.hovered.has('detail')) this.setHovered(this.detailWin.webContents, overDetail);
  }

  pointerLoop() {
    this.hoverTimer = null;
    this.checkPointer();
    if (!this.pointerWatching) return;
    const fast = !this.railCollapsed || this.hoverIntentSince;
    this.hoverTimer = setTimeout(() => this.pointerLoop(), fast ? POINTER_ACTIVE_MS : POINTER_IDLE_MS);
    this.hoverTimer.unref?.();
  }

  // O sensor avisa quando o app em primeiro plano ocupa a tela inteira (jogo ou vídeo).
  // A lateral sai de cena na tela onde isso acontece e volta quando o app sai da tela cheia.
  setFullscreen(info) {
    if (this.capturing) return;
    let hide = false;
    if (info && info.active && this.win && !this.win.isDestroyed() && this.settings.get().aiUsage?.mode === 'lateral') {
      const point = screen.screenToDipPoint({ x: info.x, y: info.y });
      hide = screen.getDisplayNearestPoint(point).id === screen.getDisplayMatching(this.win.getBounds()).id;
    }
    if (hide === this.autoHidden) return;
    this.autoHidden = hide;
    this.refreshVisibility();
  }

  // Indica se alguma janela das IAs está à vista. Sem nenhuma, as consultas podem pausar.
  isShowing() {
    return !!(this.win && !this.win.isDestroyed() && this.win.isVisible());
  }

  resizeContent(height, sender) {
    if (this.detailWin && sender === this.detailWin.webContents) {
      this.detailHeight = Math.ceil(height);
      this.placeDetails();
      if (height > 0 && this.expanded && this.detailReady && this.win?.isVisible() && !this.detailWin.isVisible()) this.detailWin.showInactive();
      else if (!height) this.detailWin.hide();
      return;
    }
    this.hasContent = height > 0;
    this.contentHeight = Math.ceil(height);
    if (this.hasContent) this.place();
    this.refreshVisibility();
  }

  refreshVisibility() {
    if (this.separate()) this.create();
    if (!this.win || this.win.isDestroyed() || !this.ready) return;
    const config = this.settings.get().aiUsage;
    const visible = this.separate() && this.hasContent && !this.settings.get().hidden && !(config.mode === 'lateral' && this.autoHidden);
    if (visible && (this.lastStyle !== (config.style || 'full') || this.lastMode !== config.mode || this.lastEdge !== config.edge)) this.place();
    if (visible && !this.win.isVisible()) this.win.showInactive();
    else if (!visible && this.win.isVisible()) this.win.hide();
    this.win.setSkipTaskbar(true);
    if (!visible || config.mode !== 'lateral') this.setExpanded({ open: false, immediate: true });
    if (!visible) { clearTimeout(this.collapseTimer); this.hovered.clear(); this.hoverIntentSince = 0; if (!this.railCollapsed) { this.railCollapsed = true; if (config.mode === 'lateral') this.place(); } }
    if (visible && config.mode === 'lateral') {
      this.pointerWatching = true;
      if (!this.hoverTimer) this.pointerLoop();
      this.createDetails();
    } else { this.pointerWatching = false; clearTimeout(this.hoverTimer); this.hoverTimer = null; }
  }

  owns(sender) {
    return sender === this.win?.webContents || sender === this.detailWin?.webContents;
  }

  createDetails() {
    if (this.detailWin && !this.detailWin.isDestroyed()) return;
    this.detailWin = new BrowserWindow({ width: 320, height: 140, frame: false, transparent: false, backgroundColor: '#0c0e13', resizable: false, maximizable: false, minimizable: false, fullscreenable: false, skipTaskbar: true, focusable: true, hasShadow: false, alwaysOnTop: true, show: false, title: 'UltraGMonitor · Uso das IAs', icon: paths.asset('icon.png'), webPreferences: { preload: paths.preload(), contextIsolation: true, sandbox: true, backgroundThrottling: false } });
    this.detailWin.setAlwaysOnTop(true, 'screen-saver');
    this.detailWin.setContentProtection(!!this.isRecording());
    this.detailWin.setIgnoreMouseEvents(this.capturing);
    this.detailWin.loadFile(paths.page('ai'), { query: { detail: '1' } });
    this.detailWin.once('ready-to-show', () => {
      this.detailReady = true;
      this.detailWin.webContents.send('ai:selection', this.detailProvider);
      this.placeDetails();
      if (this.expanded && this.detailHeight > 0 && this.win?.isVisible()) this.detailWin.showInactive();
    });
    this.detailWin.on('closed', () => { this.detailWin = null; this.detailReady = false; this.detailHeight = 0; });
  }

  placeDetails() {
    if (!this.detailWin || this.detailWin.isDestroyed() || !this.win || this.win.isDestroyed()) return;
    const rail = this.win.getBounds();
    const area = screen.getDisplayMatching(rail).workArea;
    const width = Math.min(320, area.width);
    const height = Math.max(80, Math.min(this.detailHeight || 140, area.height - 32));
    const left = this.settings.get().aiUsage.edge === 'left';
    const x = Math.max(area.x, Math.min(left ? rail.x + rail.width + 4 : rail.x - width - 4, area.x + area.width - width));
    const y = Math.max(area.y, Math.min(rail.y, area.y + area.height - height));
    this.detailWin.setBounds({ x, y, width, height });
  }

  setExpanded(value) {
    clearTimeout(this.closeTimer);
    if (!value.open) {
      if (!this.expanded && !value.immediate) return;
      const close = () => {
        if (!value.immediate && (this.hovered.has('detail') || (value.outside && this.hovered.has('rail')))) return;
        this.expanded = false;
        this.hovered.delete('detail');
        this.detailWin?.hide();
        this.detailWin?.webContents.send('ai:selection', null);
        if (!this.railCollapsed && !this.hovered.size && !this.collapseTimer) this.setHovered(this.win?.webContents, false);
      };
      if (value.immediate) close(); else this.closeTimer = setTimeout(close, 120);
      return;
    }
    if (this.settings.get().aiUsage.mode !== 'lateral' || !this.win?.isVisible() || this.capturing) return;
    clearTimeout(this.collapseTimer);
    this.collapseTimer = null;
    if (this.railCollapsed) { this.railCollapsed = false; this.place(); }
    this.expanded = true;
    if (value.provider) {
      this.detailProvider = value.provider;
    }
    this.createDetails();
    this.placeDetails();
    if (this.detailReady) this.detailWin.webContents.send('ai:selection', this.detailProvider);
    if (this.detailReady && this.detailHeight > 0 && !this.detailWin.isVisible()) this.detailWin.showInactive();
    if (value.focus) {
      if (this.detailReady && this.detailHeight > 0) this.detailWin.focus();
      else this.detailWin.once('show', () => this.detailWin?.focus());
    }
  }

  setContentProtection(value) {
    for (const win of [this.win, this.detailWin]) if (win && !win.isDestroyed()) win.setContentProtection(value);
  }

  setCapturing(active) {
    this.capturing = !!active;
    if (this.win && !this.win.isDestroyed()) this.win.setIgnoreMouseEvents(this.capturing || this.settings.get().aiUsage.mode === 'lateral' && this.railCollapsed, { forward: true });
    if (this.detailWin && !this.detailWin.isDestroyed()) this.detailWin.setIgnoreMouseEvents(this.capturing);
  }

  stop() {
    clearTimeout(this.saveTimer);
    clearTimeout(this.closeTimer);
    clearTimeout(this.collapseTimer);
    this.pointerWatching = false;
    clearTimeout(this.hoverTimer);
    this.hoverTimer = null;
    if (this.pendingBounds) this.settings.update({ [this.pendingKey]: this.pendingBounds });
    this.pendingBounds = null;
    for (const event of ['display-added', 'display-removed', 'display-metrics-changed']) screen.removeListener(event, this.onDisplays);
  }
}

module.exports = { AiPanel };
