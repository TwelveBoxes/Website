// Makes the film (tools/film.html) into an MP4 file, one frame at a time, with no recording in
// real time and no "share this tab" question. It opens the film in Chrome with no window, shows
// each moment exactly (window.film.seek), takes a picture of it, and has Chrome encode the
// pictures as H.264 video. The file is an ordinary MP4 with its length and index, so players can
// skip around in it. It has no sound; music is added afterward.
//
// Needs: the local server running at http://localhost:8123 (the "site" entry in
// .claude/launch.json), Google Chrome, and Node.js 22 or later. Run it from the repository's folder:
//   node tools/make-film-video.mjs short      the 9:16 Short, 1080 x 1920
//   node tools/make-film-video.mjs            the 16:9 film, 1920 x 1080
// An optional second argument is where to save it (the Downloads folder if left out).

import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync, appendFileSync } from "node:fs";
import { tmpdir, homedir } from "node:os";
import { join } from "node:path";

const SHORT = process.argv[2] === "short";
const W = SHORT ? 1080 : 1920, H = SHORT ? 1920 : 1080, FPS = 30;
const OUT = process.argv[3] || join(homedir(), "Downloads", SHORT ? "twelve-boxes-bible-short-1080p.mp4" : "twelve-boxes-bible-1080p.mp4");
const URL_ = "http://localhost:8123/tools/film.html" + (SHORT ? "?short" : "");
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const PORT = 9333;

// ---- Chrome, with no window, that this script can drive ----
const profile = mkdtempSync(join(tmpdir(), "twelve-film-"));
const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  `--window-size=${W},${H}`, "--hide-scrollbars", "--force-device-scale-factor=1", "--mute-audio", "about:blank"], { stdio: "ignore" });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let target = null;
for (let i = 0; i < 50 && !target; i++) {
  await sleep(200);
  try { target = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find(t => t.type === "page"); } catch (e) { /* not up yet */ }
}
if (!target) { chrome.kill(); throw new Error("Chrome did not start."); }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let nextId = 0;
const waiting = new Map();
ws.onmessage = e => {
  const m = JSON.parse(e.data);
  if (m.id && waiting.has(m.id)) { const { r, j } = waiting.get(m.id); waiting.delete(m.id); m.error ? j(new Error(m.error.message)) : r(m.result); }
};
const send = (method, params = {}) => new Promise((r, j) => { const id = ++nextId; waiting.set(id, { r, j }); ws.send(JSON.stringify({ id, method, params })); });
const run = async expr => {
  const res = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
  if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
  return res.result.value;
};

try {
  await send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  await send("Page.navigate", { url: URL_ });
  // Ready when the film has worked out its timeline and the fonts are in.
  for (let i = 0; i < 100; i++) {
    await sleep(200);
    if (await run(`!!(window.film && window.film.duration > 0) && document.fonts.status === "loaded"`).catch(() => false)) break;
  }
  const duration = await run("window.film.duration");
  // TEST_FRAMES makes only the first few frames, to try the script quickly.
  const frames = process.env.TEST_FRAMES ? +process.env.TEST_FRAMES : Math.round(duration * FPS);
  await run(`document.getElementById("bar").style.display = "none"; window.film.pause(); true`);

  // ---- The encoder, inside the page ----
  // H.264, High profile, level 4.2 (enough for 1920 x 1080 at 30 frames a second), a key frame
  // every two seconds. Each picture arrives as a PNG and becomes one frame.
  const setup = await run(`(async () => {
    // Chrome's own software encoder first: with no window there is no graphics card, and the
    // hardware encoder then gave blank frames.
    const config = { codec: "avc1.64002a", width: ${W}, height: ${H}, bitrate: 14e6, framerate: ${FPS}, avc: { format: "avc" }, hardwareAcceleration: "prefer-software" };
    let ok = (await VideoEncoder.isConfigSupported(config)).supported;
    if (!ok) { delete config.hardwareAcceleration; ok = (await VideoEncoder.isConfigSupported(config)).supported; }
    if (!ok) return "no H.264 encoder";
    window.__encMode = config.hardwareAcceleration || "default";
    const chunks = [];
    window.__enc = { chunks, description: null, error: null };
    window.__encoder = new VideoEncoder({
      output: (chunk, meta) => {
        if (meta && meta.decoderConfig && meta.decoderConfig.description) window.__enc.description = new Uint8Array(meta.decoderConfig.description);
        const data = new Uint8Array(chunk.byteLength); chunk.copyTo(data);
        chunks.push({ key: chunk.type === "key", data });
      },
      error: e => { window.__enc.error = String(e); }
    });
    window.__encoder.configure(config);
    window.__add = async (b64, n) => {
      const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
      // The frame is made from the picture's pixels in memory. Made from the picture itself, it
      // reached the encoder black, since Chrome with no window draws without a graphics card.
      window.__ctx = window.__ctx || new OffscreenCanvas(${W}, ${H}).getContext("2d", { willReadFrequently: true });
      window.__ctx.drawImage(bitmap, 0, 0);
      bitmap.close();
      const rgba = window.__ctx.getImageData(0, 0, ${W}, ${H}).data;
      const frame = new VideoFrame(rgba, { format: "RGBA", codedWidth: ${W}, codedHeight: ${H}, timestamp: Math.round(n * 1e6 / ${FPS}), duration: Math.round(1e6 / ${FPS}) });
      window.__encoder.encode(frame, { keyFrame: n % (${FPS} * 2) === 0 });
      frame.close();
      while (window.__encoder.encodeQueueSize > 4) await new Promise(r => setTimeout(r, 5));
      return window.__enc.error;
    };
    return "ok";
  })()`);
  if (setup !== "ok") throw new Error(setup);
  console.log(`Encoder: H.264, ${await run("window.__encMode")}`);

  // ---- Every frame: show the moment, take its picture, encode it ----
  const started = Date.now();
  for (let n = 0; n < frames; n++) {
    await run(`window.film.seek(${(n / FPS).toFixed(5)}); new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))`);
    const shot = await send("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width: W, height: H, scale: 1 } });
    // DEBUG_PNG saves the last frame's picture too, to check what the encoder is given.
    if (process.env.DEBUG_PNG && n === frames - 1) writeFileSync(process.env.DEBUG_PNG, Buffer.from(shot.data, "base64"));
    const err = await run(`window.__add(${JSON.stringify(shot.data)}, ${n})`);
    if (err) throw new Error(err);
    if (n % 60 === 0) process.stdout.write(`frame ${n} of ${frames} (${Math.round((Date.now() - started) / 1000)} s)\n`);
  }

  // ---- The MP4 file, put together in the page ----
  // One video track, every frame the same length, all the frames in one block (mdat), then the
  // index (moov) that says where each frame is and which ones are key frames.
  const size = await run(`(async () => {
    await window.__encoder.flush();
    if (window.__enc.error) return window.__enc.error;
    const { chunks, description } = window.__enc;
    const u32 = v => [v >>> 24 & 255, v >>> 16 & 255, v >>> 8 & 255, v & 255], u16 = v => [v >>> 8 & 255, v & 255];
    const str = s => [...s].map(c => c.charCodeAt(0));
    const cat = parts => { const len = parts.reduce((a, p) => a + p.length, 0), out = new Uint8Array(len); let o = 0; parts.forEach(p => { out.set(p, o); o += p.length; }); return out; };
    const box = (type, ...parts) => { const body = cat(parts.map(p => p instanceof Uint8Array ? p : new Uint8Array(p))); return cat([new Uint8Array([...u32(body.length + 8), ...str(type)]), body]); };
    const full = (type, version, flags, ...parts) => box(type, [version, flags >> 16 & 255, flags >> 8 & 255, flags & 255], ...parts);
    const n = chunks.length, TS = ${FPS} * 1000, DELTA = 1000, dur = n * DELTA, movieDur = Math.round(n * 1000 / ${FPS});
    const matrix = [0x00010000, 0, 0, 0, 0x00010000, 0, 0, 0, 0x40000000].flatMap(u32);
    const ftyp = box("ftyp", str("isom"), u32(512), str("isom"), str("iso2"), str("avc1"), str("mp41"));
    const mdatHead = new Uint8Array([...u32(chunks.reduce((a, c) => a + c.data.length, 0) + 8), ...str("mdat")]);
    const dataStart = ftyp.length + mdatHead.length;
    const avc1 = box("avc1", new Array(6).fill(0), u16(1), new Array(16).fill(0), u16(${W}), u16(${H}),
      u32(0x00480000), u32(0x00480000), u32(0), u16(1), new Array(32).fill(0), u16(0x18), u16(0xffff), box("avcC", description));
    const keys = chunks.map((c, i) => c.key ? i + 1 : 0).filter(Boolean);
    const stbl = box("stbl",
      full("stsd", 0, 0, u32(1), avc1),
      full("stts", 0, 0, u32(1), u32(n), u32(DELTA)),
      full("stss", 0, 0, u32(keys.length), keys.flatMap(u32)),
      full("stsc", 0, 0, u32(1), u32(1), u32(n), u32(1)),
      full("stsz", 0, 0, u32(0), u32(n), chunks.flatMap(c => u32(c.data.length))),
      full("stco", 0, 0, u32(1), u32(dataStart)));
    const minf = box("minf", full("vmhd", 0, 1, u16(0), u16(0), u16(0), u16(0)),
      box("dinf", full("dref", 0, 0, u32(1), full("url ", 0, 1))), stbl);
    const mdia = box("mdia", full("mdhd", 0, 0, u32(0), u32(0), u32(TS), u32(dur), u16(0x55c4), u16(0)),
      full("hdlr", 0, 0, u32(0), str("vide"), u32(0), u32(0), u32(0), str("VideoHandler"), [0]), minf);
    const tkhd = full("tkhd", 0, 3, u32(0), u32(0), u32(1), u32(0), u32(movieDur), u32(0), u32(0), u16(0), u16(0), u16(0), u16(0),
      matrix, u32(${W} * 65536), u32(${H} * 65536));
    const mvhd = full("mvhd", 0, 0, u32(0), u32(0), u32(1000), u32(movieDur), u32(0x00010000), u16(0x0100), u16(0), u32(0), u32(0),
      matrix, new Array(24).fill(0), u32(2));
    const moov = box("moov", mvhd, box("trak", tkhd, mdia));
    window.__mp4 = cat([ftyp, mdatHead, ...chunks.map(c => c.data), moov]);
    return window.__mp4.length;
  })()`);
  if (typeof size !== "number") throw new Error(size);

  // ---- Out of the page and into the file, a piece at a time ----
  writeFileSync(OUT, Buffer.alloc(0));
  const PIECE = 4 * 1024 * 1024;
  for (let o = 0; o < size; o += PIECE) {
    const b64 = await run(`(() => { const p = window.__mp4.subarray(${o}, ${o + PIECE}); let s = ""; for (let i = 0; i < p.length; i += 32768) s += String.fromCharCode(...p.subarray(i, i + 32768)); return btoa(s); })()`);
    appendFileSync(OUT, Buffer.from(b64, "base64"));
  }
  console.log(`Saved ${OUT}: ${frames} frames, ${(frames / FPS).toFixed(1)} s, ${(size / 1048576).toFixed(1)} MB, ${Math.round((Date.now() - started) / 1000)} s to make.`);
} finally {
  ws.close();
  chrome.kill();
  await sleep(500);
  try { rmSync(profile, { recursive: true, force: true }); } catch (e) { /* Chrome may still hold it */ }
}
