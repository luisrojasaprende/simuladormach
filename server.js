// Servidor de la demo "Olivia · Bci" (HeyGen LiveAvatar) — listo para la nube.
// - La API key de LiveAvatar vive solo en el servidor (variables de entorno o config.json en local).
// - Acceso protegido con usuario y clave (DEMO_USER / DEMO_PASSWORD).
// - Límite de sesiones por hora para cuidar los créditos.
// Requiere Node 18+. Sin dependencias.
import http from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const API = "https://api.liveavatar.com";
const PORT = process.env.PORT || 3000;
const SANDBOX_AVATAR = "dd73ea75-1218-4ef3-92ce-606d5f7fbc0a";

// ---------- Configuración: variables de entorno (nube) o config.json (local) ----------
function loadConfig() {
  const f = path.join(__dirname, "config.json");
  const cfg = existsSync(f) ? JSON.parse(readFileSync(f, "utf8").replace(/^﻿/, "")) : {};
  const e = process.env;
  return {
    apiKey: e.LIVEAVATAR_API_KEY || cfg.apiKey,
    avatarId: e.AVATAR_ID || cfg.avatarId,
    voiceId: e.VOICE_ID || cfg.voiceId,
    contextId: e.CONTEXT_ID || cfg.contextId,
    assistantName: e.ASSISTANT_NAME || cfg.assistantName || "Olivia",
    avatarPreview: e.AVATAR_PREVIEW || cfg.avatarPreview || "",
    voiceProvider: e.VOICE_PROVIDER || cfg.voiceProvider,
    voiceModel: e.VOICE_MODEL || cfg.voiceModel,
    voiceSpeed: e.VOICE_SPEED || cfg.voiceSpeed,
    voiceStability: e.VOICE_STABILITY ?? cfg.voiceStability,
    voiceStyle: e.VOICE_STYLE ?? cfg.voiceStyle,
    sandbox: String(e.SANDBOX ?? cfg.sandbox ?? "false") === "true",
    user: e.DEMO_USER || cfg.demoUser || "bci",
    password: e.DEMO_PASSWORD || cfg.demoPassword || "",            // vacío = sin clave (solo para uso local)
    maxPerHour: Number(e.MAX_SESSIONS_PER_HOUR || cfg.maxSessionsPerHour || 20),
    maxSeconds: Number(e.MAX_SESSION_SECONDS || cfg.maxSessionSeconds || 600),
  };
}
const num = (v, d) => (v === undefined || v === "" || isNaN(Number(v)) ? d : Number(v));

// ---------- Límite de sesiones por hora ----------
const starts = [];
function allowSession(max) {
  const now = Date.now();
  while (starts.length && now - starts[0] > 3600_000) starts.shift();
  if (starts.length >= max) return false;
  starts.push(now); return true;
}

async function createSessionToken() {
  const c = loadConfig();
  if (!c.apiKey) throw new Error("Falta la API key de LiveAvatar (LIVEAVATAR_API_KEY).");
  if (!allowSession(c.maxPerHour)) throw new Error("Se alcanzó el máximo de llamadas por hora de la demo. Intenta más tarde.");
  const body = {
    mode: "FULL",
    avatar_id: c.sandbox ? SANDBOX_AVATAR : c.avatarId,
    is_sandbox: c.sandbox,
    interactivity_type: "CONVERSATIONAL",
    video_settings: { quality: "high", encoding: "H264" },
    max_session_duration: c.maxSeconds,
    avatar_persona: {
      language: "es",
      ...(c.voiceId ? { voice_id: c.voiceId } : {}),
      ...(c.contextId ? { context_id: c.contextId } : {}),
      ...(c.voiceProvider === "elevenLabs" ? { voice_settings: {
        provider: "elevenLabs",
        model: c.voiceModel || "eleven_multilingual_v2",
        speed: Math.min(1.2, Math.max(0.8, num(c.voiceSpeed, 1.08))),
        stability: num(c.voiceStability, 0.5),
        similarity_boost: 0.8,
        style: num(c.voiceStyle, 0.25),
        use_speaker_boost: true,
      } } : {}),
    },
  };
  if (!body.avatar_id) throw new Error("Falta AVATAR_ID.");
  let r = await fetch(`${API}/v1/sessions/token`, { method: "POST", headers: { "X-API-KEY": c.apiKey, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  let j = await r.json().catch(() => ({}));
  // Si el plan no acepta la duración máxima indicada, reintenta sin ese campo
  if (!r.ok && /max_session_duration/i.test(JSON.stringify(j))) {
    delete body.max_session_duration;
    r = await fetch(`${API}/v1/sessions/token`, { method: "POST", headers: { "X-API-KEY": c.apiKey, "Content-Type": "application/json" }, body: JSON.stringify(body) });
    j = await r.json().catch(() => ({}));
  }
  if (!r.ok || !j?.data?.session_token) throw new Error(`HeyGen respondió ${r.status}: ${JSON.stringify(j).slice(0, 400)}`);
  return { sessionToken: j.data.session_token, sessionId: j.data.session_id, sandbox: c.sandbox };
}

// ---------- Acceso con usuario y clave (ventana del navegador) ----------
function authorized(req, c) {
  if (!c.password) return true;
  const h = req.headers.authorization || "";
  if (!h.startsWith("Basic ")) return false;
  const [u, ...p] = Buffer.from(h.slice(6), "base64").toString().split(":");
  return u === c.user && p.join(":") === c.password;
}

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".jpg": "image/jpeg", ".png": "image/png", ".css": "text/css", ".svg": "image/svg+xml" };

http.createServer(async (req, res) => {
  const c = loadConfig();
  const url = (req.url || "/").split("?")[0];
  try {
    if (url === "/healthz") { res.writeHead(200); return res.end("ok"); }       // chequeo del servicio de nube
    if (!authorized(req, c)) {
      res.writeHead(401, { "WWW-Authenticate": 'Basic realm="Demo Olivia Bci", charset="UTF-8"', "Content-Type": "text/plain; charset=utf-8" });
      return res.end("Acceso restringido a la demo.");
    }
    if (req.method === "POST" && url === "/api/session") {
      const out = await createSessionToken();
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify(out));
    }
    if (url === "/api/status") {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ ready: !!(c.apiKey && (c.avatarId || c.sandbox)), sandbox: c.sandbox, assistantName: c.assistantName, avatarPreview: c.avatarPreview }));
    }
    const rel = url === "/" ? "index.html" : decodeURIComponent(url).replace(/^\/+/, "");
    const root = path.join(__dirname, "public");
    const file = path.join(root, path.normalize(rel));
    if (!file.startsWith(root)) { res.writeHead(403); return res.end(); }
    const data = await readFile(file);
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-cache" });
    res.end(data);
  } catch (e) {
    const nf = e.code === "ENOENT";
    res.writeHead(nf ? 404 : 500, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: nf ? "No encontrado" : e.message }));
    if (!nf) console.error(e.message);
  }
}).listen(PORT, () => {
  const c = loadConfig();
  console.log(`Olivia · Bci → puerto ${PORT}`);
  console.log(`LiveAvatar: ${c.apiKey ? (c.sandbox ? "sandbox" : "avatar " + c.avatarId) : "FALTA LIVEAVATAR_API_KEY"} · Acceso: ${c.password ? "con clave (usuario " + c.user + ")" : "SIN CLAVE"} · Máx. ${c.maxPerHour} llamadas/hora`);
});
