import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

const WORK_DIR = path.resolve("work");
const CHROME_PATH = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const TOTAL_FRAMES = 1833;
const FPS = 30;
const WIDTH = 1080;
const HEIGHT = 1920;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
  ".woff2": "font/woff2",
};

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanPath = decodeURIComponent((req.url || "/").split("?")[0]);
      const fullPath = path.join(WORK_DIR, cleanPath);
      if (!fullPath.startsWith(WORK_DIR) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      const ext = path.extname(fullPath).toLowerCase();
      res.writeHead(200, {
        "Content-Type": MIME[ext] || "application/octet-stream",
        "Cache-Control": "public, max-age=3600",
      });
      fs.createReadStream(fullPath).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => {
      resolve({ server, port: server.address().port });
    });
  });
}

class CDPSession {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.id = 0;
    this.pending = new Map();
  }
  connect() {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(this.wsUrl);
      this.ws.addEventListener("open", () => resolve());
      this.ws.addEventListener("error", (e) => reject(e));
      this.ws.addEventListener("message", (ev) => {
        const msg = JSON.parse(ev.data.toString());
        if (msg.id && this.pending.has(msg.id)) {
          const { res, rej } = this.pending.get(msg.id);
          this.pending.delete(msg.id);
          if (msg.error) rej(new Error(JSON.stringify(msg.error)));
          else res(msg.result);
        }
      });
    });
  }
  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++this.id;
      this.pending.set(id, { res: resolve, rej: reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  close() {
    try { this.ws.close(); } catch {}
  }
}

async function waitForChrome(port, chromeProc, timeoutMs = 20000) {
  let exited = false;
  chromeProc.on("exit", () => { exited = true; });
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    if (exited) throw new Error("Chrome exited immediately");
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (r.ok) return await r.json();
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Chrome DevTools on port ${port} did not start in time`);
}

async function launchDedicatedWorker(workerId, debugPort, pageUrl) {
  const profileDir = path.join(WORK_DIR, `chrome_profile_w${workerId}`);
  fs.mkdirSync(profileDir, { recursive: true });
  const chrome = spawn(
    CHROME_PATH,
    [
      "--headless=new",
      "--no-sandbox",
      "--disable-dev-shm-usage",
      `--remote-debugging-port=${debugPort}`,
      `--user-data-dir=${profileDir}`,
      `--window-size=${WIDTH},${HEIGHT}`,
      "--hide-scrollbars",
      "--autoplay-policy=no-user-gesture-required",
      "--font-render-hinting=none",
      "--force-color-profile=srgb",
      "about:blank",
    ],
    { stdio: "ignore" }
  );
  await waitForChrome(debugPort, chrome);

  // Attach directly to the single foreground page target
  let target = null;
  for (let i = 0; i < 40; i++) {
    const list = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
    target = list.find((t) => t.type === "page");
    if (target) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  if (!target) throw new Error(`Worker ${workerId}: no page target found`);

  const cdp = new CDPSession(target.webSocketDebuggerUrl);
  await cdp.connect();
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: WIDTH,
    height: HEIGHT,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await cdp.send("Page.navigate", { url: pageUrl });

  // Poll cleanly from Node until __SCENE_READY__ is true (immune to navigation context swaps)
  for (let i = 0; i < 200; i++) {
    try {
      const r = await cdp.send("Runtime.evaluate", {
        expression: "Boolean(window.__SCENE_READY__)",
        returnByValue: true,
      });
      if (r?.result?.value === true) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  return { chrome, cdp };
}

async function captureFrame(cdp, frameIdx, format = "png") {
  await cdp.send("Runtime.evaluate", {
    expression: `window.renderFrame(${frameIdx})`,
    awaitPromise: true,
  });
  const shot = await cdp.send("Page.captureScreenshot", {
    format,
    ...(format === "jpeg" ? { quality: 97 } : {}),
    fromSurface: true,
  });
  return Buffer.from(shot.data, "base64");
}

function runFFmpeg(args) {
  return new Promise((resolve, reject) => {
    const p = spawn("ffmpeg", args, { stdio: ["ignore", "pipe", "pipe"] });
    let err = "";
    p.stderr.on("data", (d) => (err += d.toString()));
    p.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}: ${err.slice(-600)}`))));
  });
}

async function main() {
  const args = process.argv.slice(2);
  const previewArg = args.find((a) => a.startsWith("--preview="));
  const workersArg = args.find((a) => a.startsWith("--workers="));
  const outArg = args.find((a) => a.startsWith("--out="));
  const workers = workersArg ? parseInt(workersArg.split("=")[1], 10) : 4;
  const outFile = outArg ? outArg.split("=")[1] : "final.mp4";

  const { server, port } = await startStaticServer();
  const pageUrl = `http://127.0.0.1:${port}/render/scene.html`;
  const basePort = 20100 + Math.floor(Math.random() * 400);
  const spawnedChromes = [];

  try {
    if (previewArg) {
      const frames = previewArg.split("=")[1].split(",").map((s) => parseInt(s.trim(), 10));
      const outDir = path.join(WORK_DIR, "preview_stills");
      fs.mkdirSync(outDir, { recursive: true });
      const { chrome, cdp } = await launchDedicatedWorker(0, basePort, pageUrl);
      spawnedChromes.push(chrome);
      for (const f of frames) {
        const buf = await captureFrame(cdp, f, "png");
        fs.writeFileSync(path.join(outDir, `still_${String(f).padStart(4, "0")}.png`), buf);
        console.log(`  [Still] frame ${f} (${(f / FPS).toFixed(2)}s)`);
      }
      cdp.close();
      return;
    }

    const segDir = path.join(WORK_DIR, "render_segs");
    fs.mkdirSync(segDir, { recursive: true });
    const chunkSize = Math.ceil(TOTAL_FRAMES / workers);
    const tStart = Date.now();
    const segPaths = [];
    const jobs = [];

    console.log(`[Render] Launching ${workers} independent Chrome workers on port ${port}...`);

    for (let w = 0; w < workers; w++) {
      const f0 = w * chunkSize;
      const f1 = Math.min(TOTAL_FRAMES, (w + 1) * chunkSize);
      if (f0 >= f1) continue;
      const segPath = path.join(segDir, `seg_${w}.mp4`);
      segPaths.push(segPath);

      jobs.push(
        (async () => {
          const { chrome, cdp } = await launchDedicatedWorker(w, basePort + w, pageUrl);
          spawnedChromes.push(chrome);
          console.log(`  [Worker ${w}] Ready! Rendering frames ${f0}..${f1 - 1}`);

          const ff = spawn("ffmpeg", [
            "-y",
            "-f", "image2pipe",
            "-vcodec", "png",
            "-r", String(FPS),
            "-i", "pipe:0",
            "-c:v", "libx264",
            "-preset", "fast",
            "-crf", "15",
            "-profile:v", "high",
            "-pix_fmt", "yuv420p",
            "-colorspace", "bt709",
            "-color_primaries", "bt709",
            "-color_trc", "bt709",
            "-r", String(FPS),
            segPath,
          ], { stdio: ["pipe", "ignore", "pipe"] });

          let ffErr = "";
          ff.stderr.on("data", (d) => (ffErr += d.toString()));

          for (let f = f0; f < f1; f++) {
            const buf = await captureFrame(cdp, f, "png");
            if (!ff.stdin.write(buf)) {
              await new Promise((r) => ff.stdin.once("drain", r));
            }
            if ((f - f0 + 1) % 60 === 0 || f === f1 - 1) {
              const elapsed = ((Date.now() - tStart) / 1000).toFixed(1);
              console.log(`  [Worker ${w}] ${f - f0 + 1}/${f1 - f0} (frame ${f}) @ ${elapsed}s`);
            }
          }
          ff.stdin.end();
          await new Promise((resolve, reject) => {
            ff.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`seg ${w} ffmpeg failed: ${ffErr.slice(-400)}`))));
          });
          cdp.close();
          try { chrome.kill(); } catch {}
        })()
      );
    }

    await Promise.all(jobs);

    const listFile = path.join(segDir, "concat.txt");
    fs.writeFileSync(listFile, segPaths.map((p) => `file '${p.replace(/\\/g, "/")}'`).join("\n"));

    const audioPath = path.join(WORK_DIR, "audio", "master_mix.wav");
    console.log(`[Render] Muxing ${segPaths.length} segments + ${audioPath} -> ${outFile}`);
    await runFFmpeg([
      "-y",
      "-f", "concat", "-safe", "0", "-i", listFile,
      "-i", audioPath,
      "-map", "0:v:0", "-map", "1:a:0",
      "-c:v", "copy",
      "-c:a", "aac", "-b:a", "256k", "-ar", "48000",
      "-movflags", "+faststart",
      "-shortest",
      outFile,
    ]);
    const elapsed = ((Date.now() - tStart) / 1000).toFixed(1);
    console.log(`[Render] SUCCESS! Built ${outFile} in ${elapsed}s`);
  } finally {
    for (const c of spawnedChromes) {
      try { c.kill(); } catch {}
    }
    server.close();
  }
}

main().catch((err) => {
  console.error("[Render] FATAL:", err);
  process.exit(1);
});
