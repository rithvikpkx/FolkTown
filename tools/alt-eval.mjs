// Debug helper: load the built game headless and print the value of EXPR (a JS expression, JSON-stringified).
// Usage: EXPR='window.__minimapBuild' tools/hifi/ft-lock.sh node tools/alt-eval.mjs
process.env.DIST = 'packages/saltline/dist';
process.env.PAGE = process.env.PAGE || 'index.html?autostart=1';
const { requireDist, sleep, withPage } = await import('./chrome.mjs');
requireDist();
await withPage([], { uncapped: false }, async ({ ev }) => {
  for (let i = 0; i < 240 && !(await ev('window.__ready === true')); i++) await sleep(500);
  await sleep(2000);
  console.log(await ev(`(() => { try { return JSON.stringify(${process.env.EXPR}); } catch (e) { return 'ERR ' + e.message; } })()`));
});
