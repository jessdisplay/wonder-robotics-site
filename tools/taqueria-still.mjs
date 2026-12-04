// node tools/taqueria-still.mjs <port> <url> <out.png>: open tools/taqueria-still.html in a Chrome for Testing started
// with --remote-debugging-port=<port>, and save the canvas it draws. Chrome for Testing only, never the Chrome in
// /Applications.
import fs from "node:fs";
const [port, url, out] = process.argv.slice(2);
const ver = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
const ws = new WebSocket(ver.webSocketDebuggerUrl);
await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
let id = 0; const wait = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && wait.has(d.id)) { const [ok, no] = wait.get(d.id); wait.delete(d.id); d.error ? no(new Error(JSON.stringify(d.error))) : ok(d.result); } };
const send = (method, params = {}, sessionId) => new Promise((ok, no) => { const n = ++id; wait.set(n, [ok, no]); ws.send(JSON.stringify({ id: n, method, params, sessionId })); });
const { targetId } = await send("Target.createTarget", { url: "about:blank" });
const { sessionId: s } = await send("Target.attachToTarget", { targetId, flatten: true });
await send("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1080, deviceScaleFactor: 2, mobile: false }, s);
await send("Network.setCacheDisabled", { cacheDisabled: true }, s);
await send("Page.navigate", { url }, s);
let png = null;
for (let i = 0; i < 240 && !png; i++) {
  await new Promise((r) => setTimeout(r, 500));
  const r = await send("Runtime.evaluate", { expression: "window.__png || null", returnByValue: true }, s);
  png = r.result.value;
}
await send("Target.closeTarget", { targetId });
ws.close();
if (!png || png.startsWith("ERR")) { console.error("no still:", png); process.exit(1); }
fs.writeFileSync(out, Buffer.from(png.split(",")[1], "base64"));
console.log("wrote", out);
