// Like probe.mjs but evaluates JS with awaitPromise (async expressions). Usage: CAM=... JS='async expr' node tools/alt-airport/probe2.mjs
process.env.DIST ??= 'packages/saltline/dist';
const { sleep, withPage } = await import('../chrome.mjs');
process.env.PAGE = `index.html?walk=1&q=medium&noaudio=1&cam=${process.env.CAM || '-1420,1.7,1320,-1560,2,1500'}`;
await withPage([], { uncapped: false }, async ({ ev, send }) => {
  for (let i = 0; i < 480; i++) { try { if (await ev('window.__ready === true')) break; } catch (e) {} await sleep(250); }
  await sleep(2000);
  const r = await send('Runtime.evaluate', { expression: process.env.JS, returnByValue: true, awaitPromise: true });
  console.log(JSON.stringify(r.exceptionDetails ? r.exceptionDetails.exception?.description : r.result.value));
});
