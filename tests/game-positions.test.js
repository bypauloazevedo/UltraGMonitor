const { test } = require('node:test');
const assert = require('node:assert/strict');
const { GamePositions } = require('../src/main/game-positions');
const { sanitize } = require('../src/main/settings-validation');

const normal = { displayId: 1, anchorX: 'right', anchorY: 'top', offsetX: 32, offsetY: 32 };
const corner = { displayId: 2, anchorX: 'left', anchorY: 'bottom', offsetX: 80, offsetY: 100 };
const game = (path = 'C:\\Jogos\\Tibia\\client.exe', pid = 40, extra = {}) => ({ own: false, pid, path, visible: true, minimized: false, shell: false, monitor: 'jogo', ...extra });
const fps = { enabled: true, pid: 40, value: 140, app: 'client' };
const profile = (executable, position = corner) => ({ executable, name: 'Tibia', position });

function fixture(patch = {}) {
  let settings = { rememberGamePositions: true, monitoring: true, layout: 'compact', position: normal, gamePositions: [profile(game().path, null)], ...patch };
  const changes = [];
  const options = { supported: true, getSettings: () => settings, saveSettings: patch => { settings = { ...settings, ...sanitize(patch) }; }, onChange: event => changes.push(event) };
  const controller = new GamePositions(options);
  return { controller, changes, options, settings: () => settings, patch: patch => { settings = { ...settings, ...patch }; controller.refresh(); } };
}

function focus(controller, foreground = game(), readings = fps, now = 1000) {
  controller.update(foreground, readings, { now });
  controller.update(foreground, readings, { now: now + 2000 });
}

test('Posição por jogo é opcional e preserva o desktop quando desligada', () => {
  for (const patch of [{ rememberGamePositions: false }, { monitoring: false }, { layout: 'dock' }]) {
    const { controller } = fixture(patch);
    focus(controller);
    assert.equal(controller.active, null);
    assert.deepEqual(controller.position(), normal);
  }
  const { options } = fixture();
  const linux = new GamePositions({ ...options, supported: false });
  focus(linux);
  assert.equal(linux.active, null);
});

test('Só troca após dois segundos no mesmo jogo e ignora passagens rápidas', () => {
  const { controller, changes } = fixture({ gamePositions: [profile(game().path)] });
  controller.update(game(), fps, { now: 1000 });
  controller.update(game(), fps, { now: 2999 });
  assert.deepEqual(controller.position(), normal);
  controller.update(game(), fps, { now: 3000 });
  assert.deepEqual(controller.position(), corner);
  controller.update(game('C:\\Apps\\editor.exe', 50), fps, { now: 4000 });
  controller.update(game(), fps, { now: 5000 });
  assert.deepEqual(controller.position(), corner);
  assert.equal(changes.filter(event => event.reposition).length, 1);
});

test('FPS e detecção automática não cadastram nenhum programa como jogo', () => {
  const { controller } = fixture({ gamePositions: [] });
  focus(controller, game('C:\\Apps\\editor.exe', 50));
  assert.equal(controller.active, null);
  focus(controller, game(), { enabled: true, pid: 40, value: null });
  assert.equal(controller.active, null);
  focus(controller, game(), fps, 6000);
  assert.equal(controller.active, null);
  controller.add(game().path);
  focus(controller, game(), fps, 10000);
  assert.equal(controller.active.name, 'client');
});

test('Arrastar no jogo salva só o perfil, persiste entre sessões e retorna ao desktop', () => {
  const f = fixture();
  focus(f.controller);
  f.controller.savePosition(corner);
  assert.deepEqual(f.settings().position, normal);
  assert.deepEqual(f.settings().gamePositions[0].position, corner);
  const restarted = new GamePositions(f.options);
  focus(restarted);
  assert.deepEqual(restarted.position(), corner);
  focus(restarted, game('C:\\Apps\\editor.exe', 50), fps, 5000);
  assert.equal(restarted.active, null);
  assert.deepEqual(restarted.position(), normal);
  const movedDesktop = { ...normal, offsetX: 120 };
  restarted.savePosition(movedDesktop);
  assert.deepEqual(f.settings().position, movedDesktop);
  assert.deepEqual(f.settings().gamePositions[0].position, corner);
});

test('Clicar no próprio widget mantém o jogo; minimizar esse jogo restaura o desktop', () => {
  const { controller } = fixture({ gamePositions: [profile(game().path)] });
  focus(controller);
  const own = { own: true, pid: 10, previous: game() };
  focus(controller, own, { enabled: true, pid: 40, value: null }, 4000);
  assert.deepEqual(controller.position(), corner);
  focus(controller, { ...own, previous: game(undefined, 40, { minimized: true }) }, fps, 8000);
  assert.deepEqual(controller.position(), normal);
});

test('Captura, escolha do executável e arraste suspendem a troca sem roubar a posição', () => {
  const { controller } = fixture({ gamePositions: [profile(game().path)] });
  focus(controller);
  const desktop = game('C:\\Apps\\editor.exe', 50);
  controller.update(desktop, fps, { now: 4000 });
  controller.update(desktop, fps, { paused: true, now: 7000 });
  assert.deepEqual(controller.position(), corner);
  controller.update(desktop, fps, { now: 8000 });
  controller.update(desktop, fps, { now: 9999 });
  assert.deepEqual(controller.position(), corner);
  controller.update(desktop, fps, { now: 10000 });
  assert.deepEqual(controller.position(), normal);
});

test('Cadastro manual funciona sem FPS e separa jogos com executáveis de mesmo nome', () => {
  const { controller, settings } = fixture();
  assert.equal(controller.add(game().path), true);
  assert.equal(controller.add('D:\\Outro Jogo\\client.exe'), true);
  assert.equal(controller.add('script.bat'), false);
  assert.equal(controller.add('client.exe'), false);
  focus(controller, game(), { enabled: false });
  controller.savePosition(corner);
  focus(controller, game('D:\\Outro Jogo\\client.exe', 60), { enabled: false }, 5000);
  assert.deepEqual(controller.position(), normal);
  const second = { ...corner, offsetX: 300 };
  controller.savePosition(second);
  assert.deepEqual(settings().gamePositions.map(item => item.position), [corner, second]);
  focus(controller, game('C:\\Jogos\\Tibia\\CLIENT.EXE'), { enabled: false }, 9000);
  assert.deepEqual(controller.position(), corner);
});

test('Remover ou entrar no Dock recupera o desktop; desligar a opção mantém o widget onde estava', () => {
  const f = fixture({ gamePositions: [profile(game().path), profile('D:\\Rocket\\RocketLeague.exe')] });
  focus(f.controller);
  f.controller.remove(game().path);
  assert.deepEqual(f.controller.position(), normal);
  assert.equal(f.settings().gamePositions.length, 1);
  f.controller.add(game().path);
  focus(f.controller, game(), fps, 5000);
  f.controller.savePosition(corner);
  f.patch({ rememberGamePositions: false });
  assert.deepEqual(f.controller.position(), corner);
  f.patch({ rememberGamePositions: true });
  focus(f.controller, game(), fps, 9000);
  f.patch({ layout: 'dock' });
  assert.deepEqual(f.controller.position(), normal);
  assert.equal(f.settings().gamePositions.length, 2);
});

test('Sensor antigo sem informação de foco não move o widget e não confirma um jogo pendente', () => {
  const { controller } = fixture({ gamePositions: [profile(game().path)] });
  controller.update(game(), fps, { now: 1000 });
  controller.update(undefined, fps, { now: 5000 });
  controller.update(game(), fps, { now: 6000 });
  assert.deepEqual(controller.position(), normal);
  controller.update(game(), fps, { now: 8000 });
  assert.deepEqual(controller.position(), corner);
});

test('Arrastar antes da troca automática salva no jogo observado e não sobrescreve o desktop', () => {
  const f = fixture();
  f.controller.update(game(), fps, { now: 1000 });
  assert.equal(f.controller.active, null);
  f.controller.update({ own: true, pid: 10, previous: game() }, { enabled: false }, { paused: true, now: 1500 });
  f.controller.savePosition(corner);
  assert.deepEqual(f.settings().position, normal);
  assert.deepEqual(f.settings().gamePositions[0].position, corner);
  assert.deepEqual(f.controller.position(), corner);
  f.controller.update(game(undefined, 40, { minimized: true }), fps, { now: 3000 });
  const desktop = { ...normal, offsetY: 240 };
  f.controller.savePosition(desktop);
  assert.deepEqual(f.settings().position, desktop);
  assert.deepEqual(f.settings().gamePositions[0].position, corner);
  assert.deepEqual(f.controller.position(), desktop);
  focus(f.controller, game(), fps, 5000);
  assert.deepEqual(f.controller.position(), corner);
  focus(f.controller, game('C:\\Windows\\explorer.exe', 60, { shell: true }), fps, 9000);
  assert.deepEqual(f.controller.position(), desktop);
});

test('Sem informação do jogo em foco, um arraste não substitui a referência do desktop', () => {
  const f = fixture({ gamePositions: [] });
  f.controller.savePosition(corner);
  assert.deepEqual(f.settings().position, normal);
  assert.deepEqual(f.settings().gamePositions, []);
});

const windows = (games, foreground = game('C:\\Apps\\editor.exe', 70, { monitor: 'outro' })) => ({ ...foreground, games });

test('Ao iniciar com o jogo já aberto, começa no desktop e recupera o jogo mesmo com outro app em foco', () => {
  const f = fixture({ gamePositions: [profile(game().path)] });
  assert.deepEqual(f.controller.position(), normal);
  const packet = windows([game()]);
  f.controller.update(packet, { enabled: false }, { now: 1000 });
  f.controller.update(packet, { enabled: false }, { now: 2999 });
  assert.deepEqual(f.controller.position(), normal);
  f.controller.update(packet, { enabled: false }, { now: 3000 });
  assert.deepEqual(f.controller.position(), corner);
});

test('Usar outro monitor não tira o widget do jogo enquanto a janela continuar aberta', () => {
  const f = fixture({ gamePositions: [profile(game().path)] });
  focus(f.controller, windows([game()], game()));
  const editor = windows([game()]);
  for (const now of [4000, 6000, 9000, 12000]) f.controller.update(editor, { enabled: false }, { now });
  assert.deepEqual(f.controller.position(), corner);
  assert.equal(f.changes.filter(event => event.reposition).length, 1);
});

test('Obsidian na tela do jogo recupera o desktop sem alterar a posição salva do jogo', () => {
  const f = fixture({ gamePositions: [profile(game().path)] });
  focus(f.controller, windows([game()], game()));
  const obsidian = game('C:\\Apps\\Obsidian.exe', 70);
  focus(f.controller, windows([game()], obsidian), { enabled: true, pid: 70, value: 622, app: 'Obsidian' }, 5000);
  assert.equal(f.controller.active, null);
  assert.deepEqual(f.controller.position(), normal);
  assert.deepEqual(f.settings().gamePositions, [profile(game().path)]);
  focus(f.controller, windows([game()], game()), { enabled: false }, 9000);
  assert.deepEqual(f.controller.position(), corner);
});

test('Obsidian na outra tela mantém o perfil do jogo; movê-lo para a tela do jogo recupera o desktop', () => {
  const f = fixture({ gamePositions: [profile(game().path)] });
  focus(f.controller, windows([game()], game()));
  const obsidian = game('C:\\Apps\\Obsidian.exe', 70, { monitor: 'outro' });
  focus(f.controller, windows([game()], obsidian), { enabled: false }, 5000);
  assert.deepEqual(f.controller.position(), corner);
  focus(f.controller, windows([game()], { ...obsidian, monitor: 'jogo' }), { enabled: false }, 9000);
  assert.deepEqual(f.controller.position(), normal);
});

test('Ir do Obsidian para outro monitor não esquece o app que continua na frente do jogo', () => {
  const f = fixture({ gamePositions: [profile(game().path)] });
  focus(f.controller, windows([game()], game()));
  const obsidian = game('C:\\Apps\\Obsidian.exe', 70);
  focus(f.controller, { ...windows([game()], obsidian), fronts: [obsidian] }, { enabled: false }, 5000);
  assert.deepEqual(f.controller.position(), normal);
  const chat = game('C:\\Apps\\Chat.exe', 80, { monitor: 'outro' });
  focus(f.controller, { ...windows([game()], chat), fronts: [obsidian, chat] }, { enabled: false }, 9000);
  assert.deepEqual(f.controller.position(), normal);
  const browser = game('C:\\Apps\\Navegador.exe', 90, { monitor: 'outro' });
  focus(f.controller, { ...windows([game()], browser), fronts: [obsidian, browser] }, { enabled: false }, 13000);
  assert.deepEqual(f.controller.position(), normal);
  focus(f.controller, { ...windows([game()], game()), fronts: [game(), browser] }, { enabled: false }, 17000);
  assert.deepEqual(f.controller.position(), corner);
});

test('O sensor libera o monitor quando o app que cobria o jogo é minimizado ou fechado', () => {
  const f = fixture({ gamePositions: [profile(game().path)] });
  const obsidian = game('C:\\Apps\\Obsidian.exe', 70);
  const chat = game('C:\\Apps\\Chat.exe', 80, { monitor: 'outro' });
  focus(f.controller, { ...windows([game()], obsidian), fronts: [obsidian] }, { enabled: false });
  assert.deepEqual(f.controller.position(), normal);
  focus(f.controller, { ...windows([game()], chat), fronts: [obsidian, chat] }, { enabled: false }, 5000);
  assert.deepEqual(f.controller.position(), normal);
  focus(f.controller, { ...windows([game()], chat), fronts: [game(), chat] }, { enabled: false }, 9000);
  assert.deepEqual(f.controller.position(), corner);
});

test('Janelas não cadastradas são ignoradas mesmo com FPS alto e marcação antiga de detecção', () => {
  const f = fixture({ gamePositions: [] });
  const obsidian = game('C:\\Apps\\Obsidian.exe', 70, { detected: true });
  focus(f.controller, windows([obsidian], obsidian), { enabled: true, pid: 70, value: 900, app: 'Obsidian' });
  assert.equal(f.controller.active, null);
  assert.deepEqual(f.controller.position(), normal);
  f.controller.savePosition({ ...normal, offsetX: 100 });
  assert.deepEqual(f.settings().gamePositions, []);
});

test('Janela do jogo em primeiro plano continua válida mesmo quando a enumeração não a lista', () => {
  const f = fixture({ gamePositions: [profile(game().path)] });
  focus(f.controller, windows([], game()), { enabled: false });
  assert.deepEqual(f.controller.position(), corner);
  focus(f.controller, windows([game()]), { enabled: false }, 5000);
  assert.deepEqual(f.controller.position(), corner);
  focus(f.controller, windows([game(undefined, 40, { minimized: true })]), fps, 9000);
  assert.deepEqual(f.controller.position(), normal);
});

test('Minimizar ou fechar o jogo recupera o desktop mesmo se o FPS ainda mostrar esse processo', () => {
  for (const remaining of [[], [game(undefined, 40, { minimized: true })], [game(undefined, 40, { visible: false })]]) {
    const f = fixture({ gamePositions: [profile(game().path)] });
    focus(f.controller, windows([game()], game()));
    focus(f.controller, windows(remaining), fps, 5000);
    assert.deepEqual(f.controller.position(), normal);
    assert.equal(f.controller.active, null);
    assert.deepEqual(f.settings().gamePositions[0].position, corner);
  }
});

test('Duas janelas do mesmo jogo só liberam o desktop quando nenhuma continuar aberta', () => {
  const f = fixture({ gamePositions: [profile(game().path)] });
  focus(f.controller, windows([game(), game(undefined, 40, { minimized: true })]), { enabled: false });
  assert.deepEqual(f.controller.position(), corner);
  focus(f.controller, windows([game(undefined, 40, { minimized: true })]), fps, 5000);
  assert.deepEqual(f.controller.position(), normal);
});

test('Com dois jogos, o foco escolhe o perfil e minimizar um recupera o outro que continua aberto', () => {
  const rocket = game('D:\\Rocket\\RocketLeague.exe', 50);
  const rocketPosition = { ...corner, offsetY: 250 };
  const f = fixture({ gamePositions: [profile(game().path), profile(rocket.path, rocketPosition)] });
  focus(f.controller, windows([game(), rocket], game()), { enabled: false });
  assert.deepEqual(f.controller.position(), corner);
  focus(f.controller, windows([game(), rocket], rocket), { enabled: false }, 5000);
  assert.deepEqual(f.controller.position(), rocketPosition);
  focus(f.controller, windows([game(), { ...rocket, minimized: true }]), { enabled: false }, 9000);
  assert.deepEqual(f.controller.position(), corner);
});

test('Opção desligada não move automaticamente nem apaga a referência do desktop ao sair do jogo', () => {
  const f = fixture({ gamePositions: [profile(game().path)] });
  focus(f.controller, windows([game()], game()));
  f.changes.length = 0;
  f.patch({ rememberGamePositions: false });
  focus(f.controller, windows([]), fps, 5000);
  assert.deepEqual(f.controller.position(), corner);
  assert.deepEqual(f.settings().position, normal);
  assert.equal(f.changes.some(event => event.reposition), false);
  const moved = { ...normal, offsetY: 330 };
  f.controller.savePosition(moved);
  assert.deepEqual(f.controller.position(), moved);
  assert.deepEqual(f.settings().position, moved);
  assert.deepEqual(f.settings().gamePositions[0].position, corner);
});

test('Perfis persistidos rejeitam dados inválidos, deduplicam caminhos e respeitam o limite', () => {
  const data = sanitize({ rememberGamePositions: 'sim', gamePositions: [
    profile(game().path), profile(game().path.toUpperCase()), profile('script.bat'), profile('bad.exe', { offsetX: Infinity }),
    null, profile('D:\\Jogo\\game.exe', null), ...Array.from({ length: 110 }, (_, i) => profile(`D:\\Jogos\\${i}.exe`)),
  ] });
  assert.equal(data.rememberGamePositions, undefined);
  assert.ok(data.gamePositions.length <= 100);
  assert.equal(data.gamePositions.filter(item => item.executable.toLowerCase() === game().path.toLowerCase()).length, 1);
  assert.equal(data.gamePositions.some(item => item.executable === 'bad.exe'), false);
  assert.equal(data.gamePositions.find(item => item.executable === 'D:\\Jogo\\game.exe').position, null);
  const full = fixture({ gamePositions: Array.from({ length: 100 }, (_, i) => profile(`D:\\Jogos\\${i}.exe`)) });
  assert.equal(full.controller.add('D:\\Novo\\game.exe'), false);
});
