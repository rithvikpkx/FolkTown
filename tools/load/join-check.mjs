// Opens a site in headless Chrome, creates a public room through the Play Online panel, and reports what the
// page joined and what a game server's /healthz says meanwhile.
//   PAGE=https://site/ tools/hifi/ft-lock.sh node tools/load/join-check.mjs <game server's /healthz url>
const [healthUrl] = process.argv.slice(2);
const { withPage, sleep } = await import('../chrome.mjs');
const until = async (ev, expr, ms) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try {
      const v = await ev(expr);
      if (v) return v;
    } catch {}
    await sleep(500);
  }
  return null;
};
const NET = `(() => { const n = window.__net; const t = (id) => document.getElementById(id)?.textContent.trim() ?? ''; return { phase: n?.phase ?? 'not loaded', room: n?.room ?? null, players: n?.players ?? 0, closeCode: n?.closeCode ?? 0, panel: document.getElementById('net-lobby')?.dataset.state ?? '', text: t('net-state') || t('net-name-msg') || t('net-code-msg') }; })()`;
await withPage([], { uncapped: false }, async ({ send, ev, logs }) => {
  const t0 = Date.now();
  const ready = await until(ev, 'window.__ready === true', 420_000);
  console.log(`ready: ${!!ready} after ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  if (!ready) return;
  console.log('before:', JSON.stringify(await (await fetch(healthUrl)).json()));
  if (!(await until(ev, `!!document.querySelector('.menu #net-open')`, 20_000)))
    return console.log('no Online button');
  await ev(`document.querySelector('.menu #net-open').click(), 1`);
  await until(
    ev,
    `(() => { const p = document.getElementById('net-lobby'); return !!p && !p.hidden; })()`,
    10_000,
  );
  await ev(
    `(() => { const i = document.getElementById('net-name'); i.focus(); i.select(); return 1; })()`,
  );
  await send('Input.insertText', { text: 'PoolCheck' });
  await ev(
    `(() => { document.getElementById('net-public').click(); document.querySelector('#net-cmode [data-mode="tdm"]').click(); document.getElementById('net-create').click(); return 1; })()`,
  );
  await until(
    ev,
    `(() => { const p = window.__net?.phase; return p === 'joined' || p === 'closed' || document.getElementById('net-lobby')?.dataset.state === 'error'; })()`,
    60_000,
  );
  console.log('page:', JSON.stringify(await ev(NET)));
  await sleep(4000);
  console.log('during:', JSON.stringify(await (await fetch(healthUrl)).json()));
  console.log('page after 4 s:', JSON.stringify(await ev(NET)));
  console.log('console errors:', logs.length ? logs.slice(0, 5).join(' | ').slice(0, 600) : 'none');
});
await sleep(3000);
console.log('after:', JSON.stringify(await (await fetch(healthUrl)).json()));
