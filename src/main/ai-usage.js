const { EventEmitter } = require('events');
const readers = require('./ai-providers');

const PROVIDERS = { codex: 'Codex', claude: 'Claude', antigravity: 'Antigravity' };
const percent = value => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100 ? Math.round(value * 10) / 10 : null;
const timestamp = value => {
  const number = typeof value === 'number' ? value * (value < 1e12 ? 1000 : 1) : Date.parse(value);
  return Number.isFinite(number) && number > 0 ? number : null;
};
const label = value => typeof value === 'string' ? value.replace(/[\u0000-\u001f]/g, '').slice(0, 120) : '';

function normalize(id, data) {
  const limits = [];
  const add = (key, name, kind, used, reset, group = '') => {
    const consumed = percent(used);
    if (consumed === null || limits.some(limit => limit.id === key) || limits.length >= 40) return;
    limits.push({ id: key, label: label(name), kind, usedPercent: consumed, resetsAt: timestamp(reset), group: label(group) });
  };
  if (id === 'codex') {
    const buckets = data?.rateLimitsByLimitId && Object.keys(data.rateLimitsByLimitId).length ? data.rateLimitsByLimitId : (data?.rateLimits ? { codex: data.rateLimits } : {});
    for (const [key, bucket] of Object.entries(buckets)) {
      for (const field of ['primary', 'secondary']) {
        const window = bucket?.[field];
        if (!window) continue;
        const kind = key === 'codex' && window.windowDurationMins === 300 ? 'session' : key === 'codex' && window.windowDurationMins === 10080 ? 'weekly' : 'other';
        const duration = window.windowDurationMins === 300 ? '5 horas' : window.windowDurationMins === 10080 ? 'Semanal' : Number.isFinite(window.windowDurationMins) ? `${window.windowDurationMins} min` : 'Limite';
        const group = key === 'codex' ? '' : bucket.limitName || key;
        add(`${key}:${field}`, duration, kind, window.usedPercent, window.resetsAt, group);
      }
    }
  } else if (id === 'claude') {
    for (const [key, window] of Object.entries(data || {})) {
      if (!window || typeof window !== 'object') continue;
      const kind = key === 'five_hour' ? 'session' : key === 'seven_day' ? 'weekly' : 'other';
      const group = kind === 'other' ? key.replace(/^(seven_day|five_hour)_?/, '').replace(/_/g, ' ').replace(/\b\w/g, char => char.toUpperCase()) : '';
      add(key, key.startsWith('five_hour') ? '5 horas' : key.startsWith('seven_day') ? 'Semanal' : 'Limite', kind, window.utilization ?? window.used_percentage, window.resets_at, group);
    }
  } else if (id === 'antigravity') {
    if (Array.isArray(data?.groups)) {
      const usable = bucket => bucket && !bucket.disabled && typeof bucket.remaining_fraction === 'number' && bucket.remaining_fraction >= 0 && bucket.remaining_fraction <= 1;
      const groups = data.groups.filter(group => group && Array.isArray(group.buckets));
      const primary = groups.find(group => group.buckets.some(bucket => usable(bucket) && /^gemini-(5h|weekly)$/.test(bucket.id)));
      for (const [index, group] of groups.entries()) {
        const name = group.name || `Grupo ${index + 1}`;
        for (const bucket of group.buckets) {
          if (!usable(bucket)) continue;
          const period = bucket.window === '5h' ? 'session' : bucket.window === 'weekly' ? 'weekly' : 'other';
          add(`group:${index}:${bucket.id}`, period === 'session' ? '5 horas' : period === 'weekly' ? 'Semanal' : 'Cota do grupo', group === primary ? period : 'other', (1 - bucket.remaining_fraction) * 100, bucket.reset_time, name);
        }
      }
      return limits;
    }
    const status = data?.userStatus || data;
    const models = status?.cascadeModelConfigData?.clientModelConfigs || status?.clientModelConfigs || [];
    for (const [index, model] of models.entries()) {
      const quota = model.quotaInfo;
      if (!quota) continue;
      const name = model.label || model.modelName || model.modelId || `Modelo ${index + 1}`;
      const fraction = quota.remainingFraction;
      add(`model:${model.modelId || index}`, 'Cota do modelo', 'other', typeof fraction === 'number' && fraction >= 0 && fraction <= 1 ? (1 - fraction) * 100 : null, quota.resetTime, name);
    }
    for (const [key, window] of Object.entries(status?.rateLimits || status?.quota || {})) {
      const kind = ['fiveHour', 'five_hour'].includes(key) ? 'session' : ['weekly', 'seven_day'].includes(key) ? 'weekly' : 'other';
      add(key, kind === 'session' ? '5 horas' : kind === 'weekly' ? 'Semanal' : key, kind, window?.usedPercent ?? window?.used_percentage, window?.resetsAt ?? window?.resets_at);
    }
  }
  return limits;
}

class AiUsage extends EventEmitter {
  constructor(getSettings, providers = readers, now = Date.now) {
    super();
    this.getSettings = getSettings;
    this.readers = providers;
    this.now = now;
    this.last = { providers: [] };
    this.timer = null;
    this.pending = null;
    this.lastAttempt = 0;
    this.stopped = false;
    this.configKey = '';
    this.queued = false;
    this.paused = new Set();
  }

  // Pausa as consultas automáticas enquanto ninguém pode ver o resultado: tela bloqueada,
  // PC em suspensão ou widget escondido. Ao voltar, faz uma consulta se a última já passou
  // do intervalo mínimo, sem esperar o próximo ciclo de 2 minutos.
  setPaused(reason, active) {
    const before = this.paused.size;
    if (active) this.paused.add(reason); else this.paused.delete(reason);
    if (before && !this.paused.size) return this.refresh();
    return Promise.resolve(this.last);
  }

  configure() {
    clearInterval(this.timer);
    this.timer = null;
    this.stopped = !this.getSettings().aiUsage?.enabled;
    const selected = this.getSettings().aiUsage.providers || {};
    const key = JSON.stringify([!this.stopped, Object.keys(PROVIDERS).filter(id => selected[id] !== false)]);
    if (this.pending && key !== this.configKey) this.queued = true;
    this.configKey = key;
    if (this.stopped) { this.queued = false; this.last = { providers: [] }; this.emit('update', this.last); return; }
    this.last = { providers: Object.keys(PROVIDERS).filter(id => selected[id] !== false).map(id => this.last.providers.find(provider => provider.id === id) || { id, name: PROVIDERS[id], status: 'loading', limits: [], updatedAt: null }) };
    this.emit('update', this.last);
    this.refresh(true);
    this.timer = setInterval(() => this.refresh(), 120000);
    this.timer.unref?.();
  }

  refresh(force = false) {
    if (this.stopped || !this.getSettings().aiUsage?.enabled) return Promise.resolve(this.last);
    if (this.pending) return this.pending;
    if (!force && this.paused.size) return Promise.resolve(this.last);
    if (!force && this.lastAttempt && this.now() - this.lastAttempt < 30000) return Promise.resolve(this.last);
    this.lastAttempt = this.now();
    this.pending = (async () => {
      do {
        this.queued = false;
        const enabled = this.getSettings().aiUsage.providers || {};
        const ids = Object.keys(PROVIDERS).filter(id => enabled[id] !== false);
        const providers = await Promise.all(ids.map(async id => {
          const before = this.last.providers.find(provider => provider.id === id);
          try {
            const raw = await this.readers[`read${PROVIDERS[id]}`]();
            const limits = normalize(id, raw);
            return { id, name: PROVIDERS[id], status: limits.length ? 'ready' : 'empty', limits, updatedAt: this.now() };
          } catch (error) {
            const fresh = before?.updatedAt && this.now() - before.updatedAt < 20 * 60000;
            return { id, name: PROVIDERS[id], status: fresh && before.limits.length ? 'stale' : ['signin', 'expired', 'install', 'open', 'unsupported', 'throttled', 'timeout'].includes(error.message) ? error.message : 'unavailable', limits: fresh ? before.limits : [], updatedAt: before?.updatedAt || null };
          }
        }));
        if (!this.stopped) {
          const current = this.getSettings().aiUsage?.providers || {};
          this.last = { providers: Object.keys(PROVIDERS).filter(id => current[id] !== false).map(id => providers.find(provider => provider.id === id) || this.last.providers.find(provider => provider.id === id)).filter(Boolean) };
          this.emit('update', this.last);
        }
      } while (this.queued && !this.stopped);
      return this.last;
    })().finally(() => { this.pending = null; });
    return this.pending;
  }

  stop() {
    this.stopped = true;
    clearInterval(this.timer);
    this.timer = null;
  }
}

module.exports = { AiUsage, normalize };
