const { test } = require('node:test');
const assert = require('node:assert/strict');
const { normalize, AiUsage } = require('../src/main/ai-usage');
const { sanitize } = require('../src/main/settings-validation');

test('Codex separa 5 horas, semanal e limites específicos sem somar os consumos', () => {
  const limits = normalize('codex', { accountId: 'privado', rateLimitsByLimitId: { codex: { primary: { usedPercent: 36, windowDurationMins: 300, resetsAt: 1800000000 }, secondary: { usedPercent: 62, windowDurationMins: 10080, resetsAt: 1800500000 } }, reviews: { limitName: 'Revisões', primary: { usedPercent: 18, windowDurationMins: 10080, resetsAt: 1800500000 } } } });
  assert.deepEqual(limits.map(limit => [limit.kind, limit.usedPercent, limit.group]), [['session', 36, ''], ['weekly', 62, ''], ['other', 18, 'Revisões']]);
  assert.equal(limits[0].resetsAt, 1800000000000);
  assert.ok(!JSON.stringify(limits).includes('privado'));
});

test('Uma conta com apenas limite semanal não recebe uma cota de 5 horas inventada', () => {
  const limits = normalize('codex', { rateLimits: { primary: { usedPercent: 55, windowDurationMins: 10080, resetsAt: 1800000000 } } });
  assert.equal(limits.length, 1);
  assert.equal(limits[0].kind, 'weekly');
});

test('Claude mantém Fable separado do uso geral e preserva consumo zero real', () => {
  const limits = normalize('claude', { five_hour: { utilization: 78, resets_at: '2027-01-15T12:00:00Z' }, seven_day: { utilization: 54, resets_at: '2027-01-18T12:00:00Z' }, seven_day_fable: { utilization: 87, resets_at: '2027-01-18T12:00:00Z' }, seven_day_sonnet: { utilization: 0 }, seven_day_opus: null });
  assert.deepEqual(limits.map(limit => [limit.kind, limit.group, limit.usedPercent]), [['session', '', 78], ['weekly', '', 54], ['other', 'Fable', 87], ['other', 'Sonnet', 0]]);
  assert.equal(limits[3].resetsAt, null);
});

test('Valores ausentes, texto e percentuais inválidos não viram consumo zero', () => {
  for (const value of [undefined, null, '', '12', true, NaN, Infinity, -1, 101]) assert.deepEqual(normalize('claude', { five_hour: { utilization: value } }), []);
});

test('Cotas de modelo do Antigravity não recebem duração presumida', () => {
  const limits = normalize('antigravity', { userStatus: { cascadeModelConfigData: { clientModelConfigs: [{ label: 'Gemini Pro', modelId: 'gemini', quotaInfo: { remainingFraction: .24, resetTime: '2027-01-15T12:00:00Z' } }, { label: 'Claude', quotaInfo: { remainingFraction: 0 } }, { label: 'Ausente', quotaInfo: {} }] } } });
  assert.deepEqual(limits.map(limit => [limit.kind, limit.group, limit.usedPercent]), [['other', 'Gemini Pro', 76], ['other', 'Claude', 100]]);
  assert.equal(limits[0].label, 'Cota do modelo');
});

test('Antigravity separa Gemini de Claude e GPT e prioriza as janelas de 5 horas e semanal', () => {
  const limits = normalize('antigravity', { email: 'privado', groups: [{ name: 'Claude and GPT models', buckets: [{ id: '3p-weekly', window: 'weekly', remaining_fraction: 1, reset_time: '1970-01-01T00:00:00Z' }, { id: '3p-5h', window: '5h', remaining_fraction: 0 }] }, { name: 'Gemini Models', buckets: [{ id: 'gemini-weekly', window: 'weekly', remaining_fraction: .6694430112838745, reset_time: '2027-01-18T12:00:00Z' }, { id: 'gemini-5h', window: '5h', remaining_fraction: 1, reset_time: '2027-01-15T12:00:00Z' }] }] });
  assert.deepEqual(limits.map(limit => [limit.kind, limit.label, limit.usedPercent, limit.group]), [['other', 'Semanal', 0, 'Claude and GPT models'], ['other', '5 horas', 100, 'Claude and GPT models'], ['weekly', 'Semanal', 33.1, 'Gemini Models'], ['session', '5 horas', 0, 'Gemini Models']]);
  assert.equal(limits[0].resetsAt, null);
  assert.ok(!JSON.stringify(limits).includes('privado'));
});

test('Antigravity ignora cotas inválidas ou desativadas e mantém duração desconhecida separada', () => {
  const invalid = [null, undefined, '', '0.5', true, -1, 1.1, Infinity, NaN];
  const buckets = invalid.map((value, index) => ({ id: `inválido-${index}`, window: '5h', remaining_fraction: value }));
  buckets.push(null, { id: 'desativado', window: 'weekly', remaining_fraction: .4, disabled: true }, { id: 'válido', window: 'weekly', remaining_fraction: .4 }, { id: 'futuro', window: 'unknown', remaining_fraction: .9 });
  const limits = normalize('antigravity', { groups: [null, { buckets: null }, { name: 'Outro grupo', buckets }] });
  assert.deepEqual(limits.map(limit => [limit.kind, limit.label, limit.usedPercent]), [['other', 'Semanal', 60], ['other', 'Cota do grupo', 10]]);
});

test('Outros grupos do Antigravity continuam separados quando Gemini está ausente ou sem cota válida', () => {
  const extra = { name: 'Claude and GPT models', buckets: [{ id: '3p-weekly', window: 'weekly', remaining_fraction: .6 }, { id: '3p-5h', window: '5h', remaining_fraction: .2 }] };
  for (const gemini of [null, { name: 'Gemini Models', buckets: [{ id: 'gemini-weekly', window: 'weekly', remaining_fraction: .4, disabled: true }, { id: 'gemini-5h', window: '5h', remaining_fraction: null }] }]) {
    const limits = normalize('antigravity', { groups: [gemini, extra] });
    assert.deepEqual(limits.map(limit => [limit.kind, limit.label, limit.group, limit.usedPercent]), [['other', 'Semanal', 'Claude and GPT models', 40], ['other', '5 horas', 'Claude and GPT models', 80]]);
  }
});

test('Ligar IA e trocar modo não altera posição, formato e módulos do monitoramento', () => {
  const patch = sanitize({ aiUsage: { enabled: true, mode: 'separate', providers: { codex: true, claude: false, outro: true }, token: 'segredo' }, aiUsageBounds: { x: -1800, y: 22, width: 330, height: 520 } });
  assert.deepEqual(patch, { aiUsage: { enabled: true, mode: 'separate', providers: { codex: true, claude: false } }, aiUsageBounds: { x: -1800, y: 22, width: 330, height: 520 } });
  assert.deepEqual(sanitize({ aiUsage: { enabled: 'sim', mode: 'executar', providers: { claude: 1 } } }), { aiUsage: { providers: {} } });
  assert.deepEqual(sanitize({ aiUsage: { barLayout: 'side' } }), { aiUsage: { barLayout: 'side' } });
  assert.deepEqual(sanitize({ aiUsage: { barLayout: 'stacked' } }), { aiUsage: { barLayout: 'stacked' } });
  assert.deepEqual(sanitize({ aiUsage: { barLayout: 'qualquer' } }), { aiUsage: {} });
  assert.deepEqual(sanitize({ aiUsage: { mode: 'lateral', edge: 'left' }, aiLateralBounds: { x: -1920, y: 80, width: 64, height: 250 } }), { aiUsage: { mode: 'lateral', edge: 'left' }, aiLateralBounds: { x: -1920, y: 80, width: 64, height: 250 } });
  assert.deepEqual(sanitize({ aiUsage: { edge: 'qualquer' } }), { aiUsage: {} });
});

test('Consultas simultâneas são agrupadas e falhas preservam a última leitura identificada como antiga', async t => {
  let now = 1800000000000;
  let calls = 0;
  let fail = false;
  const settings = { aiUsage: { enabled: true, providers: { codex: false, claude: true, antigravity: false } } };
  const reader = new AiUsage(() => settings, { readClaude: async () => { calls++; if (fail) throw new Error('mensagem com dado privado'); return { five_hour: { utilization: 10, resets_at: '2027-01-20T12:00:00Z' } }; } }, () => now);
  t.after(() => reader.stop());
  const first = reader.refresh();
  assert.equal(reader.refresh(), first);
  await first;
  assert.equal(calls, 1);
  assert.equal(reader.last.providers[0].status, 'ready');
  await reader.refresh();
  assert.equal(calls, 1);
  fail = true;
  now += 40000;
  await reader.refresh();
  assert.equal(reader.last.providers[0].status, 'stale');
  assert.equal(reader.last.providers[0].limits[0].usedPercent, 10);
  assert.ok(!JSON.stringify(reader.last).includes('privado'));
  now += 21 * 60000;
  await reader.refresh();
  assert.equal(reader.last.providers[0].status, 'unavailable');
  assert.deepEqual(reader.last.providers[0].limits, []);
});

test('Desligar durante uma consulta impede que o resultado reapareça no painel', async () => {
  let finish;
  const settings = { aiUsage: { enabled: true, providers: { codex: false, claude: true, antigravity: false } } };
  const reader = new AiUsage(() => settings, { readClaude: () => new Promise(resolve => { finish = resolve; }) });
  const pending = reader.refresh();
  settings.aiUsage.enabled = false;
  reader.configure();
  finish({ five_hour: { utilization: 30 } });
  await pending;
  assert.deepEqual(reader.last.providers, []);
  reader.stop();
});

test('Um provedor habilitado durante consulta pendente é consultado sem sumir da lista', async t => {
  let finish;
  let claudeCalls = 0;
  const settings = { aiUsage: { enabled: true, providers: { codex: true, claude: false, antigravity: false } } };
  const first = new Promise(resolve => { finish = resolve; });
  const reader = new AiUsage(() => settings, { readCodex: () => first, readClaude: async () => { claudeCalls++; return { five_hour: { utilization: 20 } }; } });
  t.after(() => reader.stop());
  reader.configure();
  const pending = reader.refresh();
  settings.aiUsage.providers.claude = true;
  reader.configure();
  const updates = [];
  reader.on('update', value => updates.push(value.providers.map(provider => provider.id)));
  finish({ rateLimits: { primary: { usedPercent: 30, windowDurationMins: 10080 } } });
  await pending;
  assert.equal(claudeCalls, 1);
  assert.ok(updates.every(ids => ids.includes('claude')));
  assert.deepEqual(reader.last.providers.map(provider => provider.status), ['ready', 'ready']);
});

test('Consultas automáticas pausam com a tela bloqueada e voltam com uma leitura nova', async t => {
  const settings = { aiUsage: { enabled: true, providers: { codex: false, claude: true, antigravity: false } } };
  let calls = 0;
  let now = 1_000_000;
  const reader = new AiUsage(() => settings, { readClaude: async () => { calls++; return { five_hour: { utilization: 10 } }; } }, () => now);
  t.after(() => reader.stop());
  await reader.refresh();
  assert.equal(calls, 1);
  await reader.setPaused('lock', true);
  await reader.setPaused('hidden', true);
  now += 300000;
  await reader.refresh();
  assert.equal(calls, 1, 'Com a tela bloqueada, o ciclo automático não pode consultar');
  await reader.refresh(true);
  assert.equal(calls, 2, 'Atualizar manualmente continua funcionando');
  now += 300000;
  await reader.setPaused('lock', false);
  assert.equal(calls, 2, 'Ainda há outro motivo de pausa');
  await reader.setPaused('hidden', false);
  assert.equal(calls, 3, 'Ao voltar, a consulta precisa acontecer na hora');
  await reader.setPaused('lock', true);
  await reader.setPaused('lock', false);
  assert.equal(calls, 3, 'Voltar logo depois respeita a pausa mínima de 30 segundos');
});

test('Sessão vencida do Claude tem estado próprio', async t => {
  const settings = { aiUsage: { enabled: true, providers: { codex: false, claude: true, antigravity: false } } };
  const reader = new AiUsage(() => settings, { readClaude: async () => { throw new Error('expired'); } });
  t.after(() => reader.stop());
  await reader.refresh();
  assert.equal(reader.last.providers[0].status, 'expired');
});

test('Previsão de fim da cota só aparece quando acaba antes da renovação', () => {
  const vm = require('node:vm');
  const fs = require('node:fs');
  const path = require('node:path');
  const root = {};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/renderer/shared/ai-usage.js'), 'utf8'), { window: root });
  const { forecast } = root.HudAiUsage;
  const hour = 3600000;
  const now = 1_800_000_000_000;
  const session = { kind: 'session', resetsAt: now + 3 * hour };
  assert.equal(forecast(session, 80, now), now + 0.5 * hour, '80% em 2 horas acaba em meia hora');
  assert.equal(forecast(session, 30, now), null, 'No ritmo de 30% em 2 horas, a cota chega à renovação');
  assert.equal(forecast({ kind: 'session', resetsAt: now + 4.9 * hour }, 50, now), null, 'Cedo demais na janela para projetar');
  assert.equal(forecast({ kind: 'other', resetsAt: now + hour }, 90, now), null, 'Limite sem duração conhecida não recebe previsão');
  assert.equal(forecast(session, 100, now), null);
  assert.equal(forecast(session, null, now), null);
  assert.equal(forecast({ kind: 'weekly', resetsAt: now + 2 * 24 * hour }, 90, now) < now + 2 * 24 * hour, true);
});
