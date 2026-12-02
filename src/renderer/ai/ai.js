const detail = new URLSearchParams(location.search).has('detail');
const usage = window.HudAiUsage.mount(document.getElementById('ai-panel'), { id: 'separate-ai', detail, onResize: reportContent, onSettings: () => window.hud.openSettings('ias') });
const rail = document.getElementById('ai-rail-content');
const railUsage = window.HudAiUsage.mount(rail, { id: 'rail-ai', rail: true, config: { style: 'mini' }, onResize: decorateRail });
document.body.dataset.aiDetail = String(detail);
document.body.dataset.aiCollapsed = 'true';
document.getElementById('ai-rail-settings').innerHTML = window.HudIcons.ui.gear;
let settings;
let data = { providers: [] };
let selected = null;
let restoringRailFocus = false;
let measurementPending = false;
function decorateRail() {
  for (const row of rail.querySelectorAll('.ai-provider')) {
    const provider = data.providers.find(item => item.id === row.dataset.aiProvider);
    row.setAttribute('role', 'button');
    row.tabIndex = 0;
    const message = row.querySelector('.ai-stale')?.textContent;
    row.setAttribute('aria-label', [provider?.name, window.HudI18n.t('Abrir limites'), message].filter(Boolean).join(' · '));
    row.removeAttribute('title');
    row.querySelectorAll('[title]').forEach(element => element.removeAttribute('title'));
  }
  reportContent();
}
function reportContent() {
  if (measurementPending) return;
  measurementPending = true;
  const schedule = detail ? queueMicrotask : requestAnimationFrame;
  schedule(() => {
    measurementPending = false;
    const panel = document.getElementById('ai-panel');
    const style = getComputedStyle(panel);
    const content = [...panel.children].filter(child => child.getClientRects().length).reduce((sum, child) => sum + child.getBoundingClientRect().height, 0) + parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
    const lateral = !detail && settings?.aiUsage.mode === 'lateral';
    const height = lateral ? rail.querySelector('.ai-provider') ? document.getElementById('ai-rail').scrollHeight + 2 : 0 : panel.querySelector('.ai-provider') ? content + 2 : 0;
    window.hud.resize(innerWidth, height);
  });
}
function applySettings(next) {
  settings = next;
  window.HudI18n.setLang(next.language);
  window.HudTheme.apply(next.accent);
  document.body.dataset.aiStyle = next.aiUsage?.style || 'full';
  document.body.dataset.aiView = !detail && next.aiUsage.mode === 'lateral' ? 'rail' : 'panel';
  document.body.dataset.aiEdge = next.aiUsage.edge || 'right';
  document.getElementById('ai-rail').hidden = detail || next.aiUsage.mode !== 'lateral';
  document.getElementById('ai-rail-settings').setAttribute('aria-label', window.HudI18n.t('Configurações'));
  document.querySelector('.ai-rail-grip').title = window.HudI18n.t('Arraste para mover');
  usage.configure(detail ? { ...next.aiUsage, style: 'full' } : next.aiUsage);
  railUsage.configure({ ...next.aiUsage, style: 'mini' });
  show(data);
}
function show(next) {
  data = next;
  usage.render(detail ? { ...data, providers: data.providers.filter(provider => provider.id === selected) } : data);
  const focused = rail.contains(document.activeElement) ? document.activeElement.dataset.aiProvider : null;
  restoringRailFocus = true;
  railUsage.render(!detail && settings?.aiUsage.mode === 'lateral' ? data : { providers: [] });
  if (focused) rail.querySelector(`[data-ai-provider="${focused}"]`)?.focus({ preventScroll: true });
  restoringRailFocus = false;
}
function openProvider(row, focus = false) {
  window.hud.setAiExpanded({ open: true, provider: row.dataset.aiProvider, focus });
}
document.getElementById('ai-rail').addEventListener('pointerover', event => {
  const row = event.target.closest('[data-ai-provider]');
  if (!row) window.hud.setAiExpanded({ open: false });
  else if (!row.contains(event.relatedTarget)) openProvider(row);
});
rail.addEventListener('focusin', event => {
  if (!restoringRailFocus && event.target.matches('[data-ai-provider]')) openProvider(event.target);
});
rail.addEventListener('click', event => {
  const row = event.target.closest('[data-ai-provider]');
  if (row) openProvider(row, true);
});
rail.addEventListener('keydown', event => {
  if (['Enter', ' '].includes(event.key) && event.target.matches('[data-ai-provider]')) { event.preventDefault(); openProvider(event.target, true); }
});
document.getElementById('ai-rail-settings').addEventListener('click', () => window.hud.openSettings('ias'));
document.body.addEventListener('pointerenter', () => window.hud.setAiHover(true));
document.body.addEventListener('pointerleave', () => window.hud.setAiHover(false));
window.addEventListener('blur', () => { if (detail) window.hud.setAiExpanded({ open: false }); });
window.addEventListener('focus', () => { if (detail) document.querySelector('[data-ai-measure]')?.focus({ preventScroll: true }); });
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') window.hud.setAiExpanded({ open: false, immediate: true });
});
window.hud.onAiSelection(value => {
  selected = value;
  show(data);
});
window.hud.onAiRailState(collapsed => { document.body.dataset.aiCollapsed = String(collapsed); });
Promise.all([window.hud.getSettings(), window.hud.lastAiUsage()]).then(([next, data]) => { applySettings(next); show(data); });
window.hud.onSettings(applySettings);
window.hud.onAiUsage(show);
setInterval(() => { if (!document.hidden && settings) { usage.refresh(); railUsage.refresh(); } }, 30000);
new ResizeObserver(reportContent).observe(document.getElementById('ai-panel'));
new ResizeObserver(reportContent).observe(rail);
