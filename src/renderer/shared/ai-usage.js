(function (root) {
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const t = text => root.HudI18n?.t(text) || text;
  const visible = data => (data?.providers || []).filter(provider => ['ready', 'stale'].includes(provider.status) && provider.limits?.length);

  function resetDuration(until, now) {
    if (!until || until <= now) return '';
    const minutes = Math.max(0, Math.ceil((until - now) / 60000));
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    return hours >= 24 ? `${Math.floor(hours / 24)}d ${hours % 24}h` : `${hours}h ${minutes % 60}min`;
  }

  function remaining(until, now) {
    const duration = resetDuration(until, now);
    return duration ? `${t('Renova em')} ${duration}` : t(until ? 'Aguardando nova leitura…' : 'Renovação não informada');
  }

  const WINDOW_MS = { session: 5 * 3600000, weekly: 7 * 86400000 };

  // Projeção linear do consumo desde o início da janela. Só aparece quando, no ritmo atual,
  // a cota acaba antes da renovação, e espera 10% da janela para não reagir a picos iniciais.
  function forecast(limit, used, now) {
    const duration = WINDOW_MS[limit.kind];
    if (!duration || used === null || used < 5 || used >= 100 || !limit.resetsAt || limit.resetsAt <= now) return null;
    const elapsed = now - (limit.resetsAt - duration);
    if (elapsed < duration * 0.1 || elapsed > duration) return null;
    const endsAt = now + (100 - used) * elapsed / used;
    return endsAt < limit.resetsAt ? endsAt : null;
  }

  function forecastText(endsAt, now) {
    if (!endsAt) return '';
    const locale = root.HudI18n?.locale?.() || 'pt-BR';
    const date = new Date(endsAt);
    const hour = date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
    if (date.toDateString() === new Date(now).toDateString()) return t('Neste ritmo, acaba às {hora}').replace('{hora}', hour);
    const day = date.toLocaleDateString(locale, { weekday: 'short' });
    return t('Neste ritmo, acaba {dia} às {hora}').replace('{dia}', day).replace('{hora}', hour);
  }

  function providerLogo(provider) {
    if (!['codex', 'claude', 'antigravity'].includes(provider.id)) return '';
    return `<img src="../shared/provider-icons/${provider.id}.png" alt="" width="20" height="20">`;
  }

  function staleMessage(provider) {
    if (provider.status !== 'stale') return '';
    if (!Number.isFinite(provider.updatedAt) || provider.updatedAt <= 0) return t('Última leitura salva · tentando atualizar');
    const time = new Date(provider.updatedAt).toLocaleTimeString(root.HudI18n.locale(), { hour: '2-digit', minute: '2-digit' });
    return t('Última leitura às {hora} · tentando atualizar').replace('{hora}', time);
  }

  function detailReading(limit, value, measure) {
    if (value === null) return `${escape(t(limit.label))} <strong>—</strong>`;
    const weekly = limit.kind === 'weekly';
    let phrase = weekly ? 'Você usou {valor} da semana' : 'Você usou {valor} das 5 horas';
    if (measure === 'remaining') {
      phrase = weekly ? 'Restam {valor} da semana' : 'Restam {valor} das 5 horas';
      if (value === 1) phrase = weekly ? 'Resta {valor} da semana' : 'Resta {valor} das 5 horas';
    }
    return escape(t(phrase)).replace('{valor}', `<strong>${value.toLocaleString(root.HudI18n.locale())}%</strong>`);
  }

  function mount(element, options = {}) {
    let snapshot = { providers: [] };
    let signature = '';
    let config = { style: 'full', measure: 'used', barLayout: 'stacked', ...options.config };
    let changingMeasure = false;
    const expanded = new Set();
    const meter = (provider, limit, now, primary = false, grouped = false) => {
      const expired = limit.resetsAt && limit.resetsAt <= now;
      const used = typeof limit.usedPercent === 'number' && Number.isFinite(limit.usedPercent) && limit.usedPercent >= 0 && limit.usedPercent <= 100 ? limit.usedPercent : null;
      const value = expired || used === null ? null : config.measure === 'remaining' ? Math.round((100 - used) * 10) / 10 : used;
      const level = value === null ? 'normal' : used > 90 ? 'critical' : used > 80 ? 'warning' : 'normal';
      const alert = level === 'critical' ? t('Mais de 90% consumido') : level === 'warning' ? t('Mais de 80% consumido') : '';
      const title = [limit.group, t(limit.label)].filter(Boolean).join(' · ');
      const displayTitle = grouped ? t(limit.label) : title;
      const measure = t(config.measure === 'remaining' ? 'Disponível' : 'Consumido');
      const caption = value === null ? '—' : `${value}%`;
      const ending = expired ? '' : forecastText(forecast(limit, used, now), now);
      const description = [`${provider.name} · ${title} · ${caption} ${measure}`, alert, ending].filter(Boolean).join(' · ');
      const tone = provider.id === 'codex' ? 'codex' : provider.id === 'claude' ? 'claude' : provider.id === 'antigravity' ? /claude|anthropic/i.test(limit.group) ? 'claude' : /gpt|openai/i.test(limit.group) ? 'codex' : 'gemini' : '';
      if (primary && config.style === 'mini') {
        const reading = value === null ? '—' : `${value}<small>%</small>`;
        return `<div class="ai-ring-limit" data-ai-tone="${tone}" data-ai-level="${level}" title="${escape(`${description} · ${remaining(limit.resetsAt, now)}`)}">
          <div class="ai-ring">
            <svg viewBox="0 0 44 44" role="img" aria-label="${escape(description)}">
              <circle class="ai-ring-track" cx="22" cy="22" r="20"/>
              <circle class="ai-ring-value" cx="22" cy="22" r="20" pathLength="100" stroke-dasharray="${value ?? 0} 100" transform="rotate(-90 22 22)"/>
            </svg>
            <span class="ai-ring-percent num${caption.length >= 4 ? ' ai-ring-percent-wide' : ''}" aria-hidden="true">${reading}</span>
          </div>
          <span class="ai-ring-period">${escape(t(limit.kind === 'session' ? '5h' : limit.label))}</span>
        </div>`;
      }
      const reset = remaining(limit.resetsAt, now);
      const inDetail = options.detail && primary;
      const reading = inDetail
        ? `<div class="ai-detail-reading">${detailReading(limit, value, config.measure)}</div>`
        : `<div class="ai-limit-label"><span>${escape(displayTitle)}</span><span class="ai-value num">${caption}</span></div>`;
      const duration = inDetail && resetDuration(limit.resetsAt, now);
      const renewal = duration ? `${escape(t('Renova em'))} <b>${escape(duration)}</b>` : escape(reset);
      const tooltip = options.detail ? '' : ` title="${escape([reset, alert, ending].filter(Boolean).join(' · '))}"`;
      return `<div class="ai-limit" data-ai-tone="${tone}" data-ai-level="${level}"${tooltip}>
        ${reading}
        <div class="ai-track" role="progressbar" aria-label="${escape(description)}" aria-valuemin="0" aria-valuemax="100"${value === null ? '' : ` aria-valuenow="${value}"`}><i style="width:${value ?? 0}%"></i></div>
        <div class="ai-reset">${inDetail ? root.HudIcons.ui.clock : ''}<span>${renewal}</span></div>
        ${ending ? `<div class="ai-forecast">${escape(ending)}</div>` : ''}
      </div>`;
    };
    function render(data = snapshot, force = false) {
      snapshot = data || { providers: [] };
      const now = Date.now();
      const next = JSON.stringify([config, snapshot, Math.floor(now / 60000), root.HudI18n?.lang?.()]);
      if (!force && signature === next) return;
      signature = next;
      const focusedMeasure = element.querySelector('[data-ai-measure]') === root.document.activeElement;
      const focusedSettings = element.querySelector('[data-ai-settings]') === root.document.activeElement;
      const providers = visible(snapshot);
      element.hidden = !providers.length;
      element.classList.remove('ai-style-full', 'ai-style-compact', 'ai-style-mini');
      element.classList.add(`ai-style-${config.style}`);
      element.classList.toggle('ai-bars-side', config.barLayout === 'side');
      const heading = options.detail && providers.length ? providerLogo(providers[0]) + escape(providers[0].name) : escape(t('Uso das IAs'));
      element.innerHTML = providers.length ? `<div class="ai-title"><span>${heading}</span><div class="ai-title-actions"><button type="button" class="ai-measure-toggle" data-ai-measure aria-pressed="${config.measure === 'remaining'}" aria-label="${escape(t(config.measure === 'remaining' ? 'Alternar para Consumido' : 'Alternar para Disponível'))}" title="${escape(t('Clique para alternar entre Consumido e Disponível'))}">${escape(t(config.measure === 'remaining' ? 'Disponível' : 'Consumido'))}</button>${options.onSettings ? `<button type="button" class="ai-settings" id="ai-settings" data-ai-settings aria-label="${escape(t('Configurações'))}" title="${escape(t('Configurações'))}">${root.HudIcons.ui.gear}</button>` : ''}</div></div>${providers.map((provider, index) => {
        const primary = provider.limits.filter(limit => ['session', 'weekly'].includes(limit.kind)).sort((a, b) => Number(a.kind !== 'session') - Number(b.kind !== 'session'));
        const group = primary.length && primary.every(limit => limit.group === primary[0].group) ? primary[0].group : '';
        const extra = provider.limits.some(limit => !['session', 'weekly'].includes(limit.kind));
        const open = expanded.has(provider.id);
        const detailsId = `${options.id || 'ai'}-details-${index}`;
        const groupLabel = group ? `<small class="ai-provider-group">${escape(group)}</small>` : '';
        const message = staleMessage(provider);
        const status = message ? `<div class="ai-status ai-stale">${options.detail ? root.HudIcons.ui.clock : ''}${escape(message)}</div>` : '';
        const badge = options.rail && message ? `<span class="ai-stale-badge">${root.HudIcons.ui.clock}</span>` : '';
        const name = options.rail ? providerLogo(provider) + badge : escape(provider.name);
        const identity = options.detail ? groupLabel : `<div class="ai-provider-name">${name}${groupLabel}</div>`;
        return `<div class="ai-provider" data-ai-provider="${escape(provider.id)}">
          ${identity}${options.detail ? '' : status}
          <div class="ai-main-limits">${primary.map(limit => meter(provider, limit, now, true, !!group)).join('')}</div>
          ${!primary.length ? `<div class="ai-status">${escape(t('Limites gerais não informados. Veja os limites por modelo.'))}</div>` : ''}${extra ? `<button type="button" class="ai-toggle" data-ai-toggle="${escape(provider.id)}" aria-expanded="${open}" aria-controls="${detailsId}">${escape(t(open ? 'Ocultar outros limites' : 'Ver outros limites'))}</button><div id="${detailsId}" class="ai-overview"${open ? '' : ' hidden'}><div class="ai-overview-title">${escape(t('Todos os limites'))}</div>${provider.limits.map(limit => meter(provider, limit, now)).join('')}</div>` : ''}
          ${options.detail ? status : ''}
        </div>`;
      }).join('')}` : '';
      if (focusedMeasure) element.querySelector('[data-ai-measure]')?.focus({ preventScroll: true });
      if (focusedSettings) element.querySelector('[data-ai-settings]')?.focus({ preventScroll: true });
      options.onResize?.();
    }
    async function changeMeasure() {
      if (changingMeasure) return;
      changingMeasure = true;
      try {
        await root.hud.setSettings({ aiUsage: { measure: config.measure === 'remaining' ? 'used' : 'remaining' } });
      } catch {
        const button = element.querySelector('[data-ai-measure]');
        if (button) button.title = t('Não deu pra salvar as configurações');
      } finally { changingMeasure = false; }
    }
    element.addEventListener('click', event => {
      const settings = event.target.closest('[data-ai-settings]');
      if (settings && element.contains(settings)) {
        options.onSettings?.();
        return;
      }
      const measure = event.target.closest('[data-ai-measure]');
      if (measure && element.contains(measure)) {
        // Clique simples alterna. O segundo clique de um duplo clique é ignorado, para que
        // quem já se acostumou com o duplo clique não troque a leitura duas vezes.
        if (event.detail <= 1) changeMeasure();
        return;
      }
      const button = event.target.closest('[data-ai-toggle]');
      if (!button || !element.contains(button)) return;
      const id = button.dataset.aiToggle;
      if (expanded.has(id)) expanded.delete(id); else expanded.add(id);
      button.setAttribute('aria-expanded', String(expanded.has(id)));
      button.textContent = t(expanded.has(id) ? 'Ocultar outros limites' : 'Ver outros limites');
      element.querySelector(`#${button.getAttribute('aria-controls')}`).hidden = !expanded.has(id);
      options.onResize?.();
    });
    return { render, refresh: () => render(snapshot), snapshot: () => snapshot, configure: next => { config = { ...config, ...next }; render(snapshot, true); } };
  }
  root.HudAiUsage = { mount, remaining, visible, forecast };
})(window);
