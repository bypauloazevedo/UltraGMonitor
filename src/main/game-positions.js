const path = require('node:path');

const DELAY = 2000;
const LIMIT = 100;
const keyOf = value => typeof value === 'string' && value.trim() ? path.win32.normalize(value.trim()).toLowerCase() : '';
const fileOf = value => path.win32.basename(keyOf(value));
const nameOf = value => path.win32.basename(value || '').replace(/\.exe$/i, '');

class GamePositions {
  constructor({ getSettings, saveSettings, onChange = () => {}, supported = process.platform === 'win32' }) {
    this.getSettings = getSettings;
    this.saveSettings = saveSettings;
    this.onChange = onChange;
    this.supported = supported;
    this.active = null;
    this.pending = null;
    this.observed = undefined;
    this.lastSeen = 0;
    this.enabled = this.getSettings().rememberGamePositions === true;
    this.freePosition = undefined;
  }

  profiles() { return this.getSettings().gamePositions || []; }

  allowed() {
    const settings = this.getSettings();
    return this.supported && settings.rememberGamePositions === true && settings.monitoring !== false && settings.layout !== 'dock';
  }

  find(executable) {
    const key = keyOf(executable);
    if (!key) return null;
    const profiles = this.profiles();
    const exact = profiles.find(profile => keyOf(profile.executable) === key);
    if (exact) return exact;
    const matches = profiles.filter(profile => fileOf(profile.executable) === fileOf(key));
    return matches.length === 1 && (!path.win32.isAbsolute(key) || !path.win32.isAbsolute(matches[0].executable)) ? matches[0] : null;
  }

  position() {
    return this.active ? this.find(this.active.executable)?.position || this.getSettings().position : this.freePosition !== undefined ? this.freePosition : this.getSettings().position;
  }

  status(now = Date.now()) {
    return {
      supported: this.supported,
      enabled: this.getSettings().rememberGamePositions === true,
      available: this.lastSeen > 0 && now - this.lastSeen < 8000,
      dock: this.getSettings().layout === 'dock',
      active: this.active ? { name: this.find(this.active.executable)?.name || this.active.name, saved: !!this.find(this.active.executable)?.position } : null,
      profiles: this.profiles().map(profile => ({ executable: profile.executable, name: profile.name, saved: !!profile.position })),
    };
  }

  refresh() {
    this.pending = null;
    const enabled = this.getSettings().rememberGamePositions === true;
    const turnedOff = this.enabled && !enabled;
    if (turnedOff) this.freePosition = this.position();
    else if (!this.enabled && enabled) this.freePosition = undefined;
    this.enabled = enabled;
    if (!this.allowed() || this.active && !this.find(this.active.executable) && this.active.registered) {
      const moved = !!this.active;
      this.active = null;
      this.observed = undefined;
      if (!this.allowed()) this.lastSeen = 0;
      this.onChange({ reposition: moved && !turnedOff });
    } else this.onChange({ reposition: !!this.active });
  }

  candidate(foreground) {
    if (!foreground || foreground.visible !== true || foreground.minimized || foreground.shell || !Number.isInteger(foreground.pid) || foreground.pid <= 0) return null;
    const executable = foreground.path || foreground.executable || '';
    if (!/\.exe$/i.test(executable)) return null;
    const profile = this.find(executable);
    if (!profile) return null;
    return { executable: profile.executable, name: profile.name, pid: foreground.pid, monitor: foreground.monitor ?? null, registered: true };
  }

  visibleGame(foreground) {
    const current = foreground.own ? foreground.previous : foreground;
    const fronts = Array.isArray(foreground.fronts) ? foreground.fronts : [current];
    const front = this.candidate(current);
    if (!Array.isArray(foreground.games)) return front;
    const visible = foreground.games.map(window => this.candidate(window)).filter(game => {
      if (!game || game.monitor == null) return false;
      const owner = fronts.find(window => window?.monitor === game.monitor && window.visible && !window.minimized && !window.shell);
      return !owner || owner.pid === game.pid;
    });
    const match = target => target && visible.find(item => item.pid === target.pid && keyOf(item.executable) === keyOf(target.executable));
    return front || match(this.active) || match(this.observed) || visible[0] || null;
  }

  update(foreground, fps, { paused = false, now = Date.now() } = {}) {
    if (!this.allowed()) { if (this.active || this.pending) this.refresh(); return; }
    if (!foreground || typeof foreground.own !== 'boolean') { this.pending = null; this.observed = undefined; return; }
    const wasAvailable = this.lastSeen > 0 && now - this.lastSeen < 8000;
    this.lastSeen = now;
    if (!wasAvailable) this.onChange({ reposition: false });
    const candidate = this.visibleGame(foreground);
    this.observed = candidate;
    if (paused) { this.pending = null; return; }
    const key = keyOf(candidate?.executable);
    if (key === keyOf(this.active?.executable)) { this.pending = null; if (candidate) this.active = candidate; return; }
    if (!this.pending || this.pending.key !== key) this.pending = { key, since: now };
    if (now - this.pending.since < DELAY) return;
    this.active = candidate;
    this.pending = null;
    this.onChange({ reposition: true });
  }

  savePosition(position) {
    if (this.allowed() && this.observed === undefined) return;
    const target = this.allowed() ? this.observed : null;
    if (!target) {
      this.saveSettings({ position });
      if (!this.enabled) this.freePosition = position;
      this.active = null;
      this.pending = null;
      this.onChange({ reposition: false });
      return;
    }
    const profiles = this.profiles();
    const profile = this.find(target.executable);
    if (!profile) return;
    const next = { ...profile, position };
    this.saveSettings({ gamePositions: profiles.map(item => item === profile ? next : item) });
    this.active = { ...target, registered: true };
    this.observed = this.active;
    this.pending = null;
    this.onChange({ reposition: false });
  }

  add(executable) {
    if (!this.supported || typeof executable !== 'string' || !path.win32.isAbsolute(executable) || !/\.exe$/i.test(executable)) return false;
    const profiles = this.profiles();
    const profile = this.find(executable);
    if (profile && keyOf(profile.executable) === keyOf(executable)) return true;
    if (!profile && profiles.length >= LIMIT) return false;
    const next = { executable, name: profile?.name || nameOf(executable), position: profile?.position || null };
    this.saveSettings({ gamePositions: profile ? profiles.map(item => item === profile ? next : item) : [...profiles, next] });
    this.refresh();
    return true;
  }

  remove(executable) {
    const key = keyOf(executable);
    this.saveSettings({ gamePositions: this.profiles().filter(profile => keyOf(profile.executable) !== key) });
    this.refresh();
  }
}

module.exports = { GamePositions, keyOf, LIMIT };
