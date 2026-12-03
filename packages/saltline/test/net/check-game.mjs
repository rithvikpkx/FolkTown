// Opens a Saltline build in headless Chrome, starts the game, holds W for two seconds and reports
// how far the player walked. Run through tools/hifi/ft-lock.sh:
//   DIST=packages/saltline/dist PAGE='index.html?core=shared' \
//     node packages/saltline/test/net/check-game.mjs
// Exits 1 on a console error, a fatal, or a player that did not move.
import { sleep, withPage } from '../../../../tools/chrome.mjs';

process.env.PAGE ??= 'index.html';
const HOLD_MS = 2000;

const key = (send, type) =>
  send('Input.dispatchKeyEvent', {
    type,
    code: 'KeyW',
    key: 'w',
    windowsVirtualKeyCode: 87,
    nativeVirtualKeyCode: 87,
  });

await withPage([], { uncapped: false }, async ({ send, ev, logs }) => {
  for (let i = 0; i < 120 && !(await ev('window.__ready === true')); i++) await sleep(250);
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await ev(`(() => {
    const log = (window.__diag = []);
    const t0 = performance.now();
    const at = () => Math.round(performance.now() - t0);
    window.__G.events.on('game:state', (e) => log.push([at(), 'state', e.state, e.prev]));
    window.__G.events.on('input:lock', (e) => log.push([at(), 'lock', e.locked]));
    document.addEventListener('visibilitychange', () => log.push([at(), 'vis', document.visibilityState]));
    window.addEventListener('blur', () => log.push([at(), 'blur']));
    return 1;
  })()`);
  await ev('window.__G.game.start({ skipIntro: true }), 1');
  await sleep(2500);
  const idle0 = await ev('window.__frames');
  await sleep(1000);
  const idleFps = (await ev('window.__frames')) - idle0;
  const pos = 'JSON.stringify(window.__G.player.pos)';
  const a = JSON.parse(await ev(pos));
  const f0 = await ev('window.__frames');
  await key(send, 'keyDown');
  await sleep(HOLD_MS);
  await key(send, 'keyUp');
  const b = JSON.parse(await ev(pos));
  const f1 = await ev('window.__frames');
  await sleep(600);
  const c = JSON.parse(await ev(pos));
  const walked = Math.hypot(b.x - a.x, b.z - a.z);
  const coast = Math.hypot(c.x - b.x, c.z - b.z);
  const info = JSON.parse(
    await ev(`JSON.stringify({
      state: window.__G.game.state,
      visibility: document.visibilityState,
      focus: document.hasFocus(),
      diag: window.__diag,
      netMove: typeof window.__G.netMove,
      net: typeof window.__G.net,
      alive: window.__G.player.alive,
      fatal: window.__fatal,
      errors: window.__errors,
      stats: window.__stats && window.__stats(),
    })`),
  );
  const report = {
    page: process.env.PAGE,
    walked: +walked.toFixed(2),
    speed: +(walked / (HOLD_MS / 1000)).toFixed(2),
    coast: +coast.toFixed(2),
    dy: +(b.y - a.y).toFixed(2),
    fpsDuringHold: +(((f1 - f0) * 1000) / HOLD_MS).toFixed(1),
    idleFps,
    ...info,
    consoleErrors: logs,
  };
  console.log(JSON.stringify(report, null, 1));
  const bad = logs.length || info.fatal || info.errors.length || walked < 1;
  process.exitCode = bad ? 1 : 0;
});
