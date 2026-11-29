import "dotenv/config";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";
import { buildSystemInstruction, cvProfile } from "./cvData.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const FALLBACK_MODELS = [
  ...new Set([
    GEMINI_MODEL,
    "gemini-3.5-flash-lite",
    "gemini-flash-lite-latest",
    "gemini-3.8-flash",
    "gemini-3.7-flash"
  ])
];

const apiKey = process.env.GEMINI_API_KEY?.trim();
const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;

// Trust Render's reverse proxy for accurate rate-limit IP detection
app.set("trust proxy", 1);
app.use(express.json({ limit: "64kb" }));
app.use(express.static(path.join(__dirname, "public")));

// Lightweight in-memory rate limiter (30 requests per minute per IP)
const rateLimitMap = new Map();
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 30;

function isRateLimited(ip) {
  const now = Date.now();
  const entry = rateLimitMap.get(ip);

  if (!entry || now - entry.windowStart > RATE_WINDOW_MS) {
    rateLimitMap.set(ip, { windowStart: now, count: 1 });
    return false;
  }

  entry.count += 1;
  return entry.count > RATE_MAX_REQUESTS;
}

function sanitizeHistory(rawHistory) {
  if (!Array.isArray(rawHistory)) return [];

  return rawHistory
    .slice(-12)
    .filter(
      (item) =>
        item &&
        (item.role === "user" || item.role === "model") &&
        typeof item.text === "string" &&
        item.text.trim().length > 0
    )
    .map((item) => ({
      role: item.role,
      parts: [{ text: item.text.trim().slice(0, 2000) }]
    }));
}

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    configured: Boolean(ai),
    model: GEMINI_MODEL
  });
});

app.get("/api/profile", (_req, res) => {
  const { gpa: _hiddenGpa, ...publicProfile } = cvProfile;
  res.json(publicProfile);
});

app.post("/api/chat", async (req, res) => {
  const clientIp = req.ip || "unknown";
  if (isRateLimited(clientIp)) {
    return res.status(429).json({
      error: "Too many requests. Please wait a minute before sending another message."
    });
  }

  if (!ai) {
    return res.status(503).json({
      error: "Chatbot is not configured yet (missing GEMINI_API_KEY)."
    });
  }

  const { message, history, language, mode } = req.body ?? {};

  if (typeof message !== "string" || message.trim().length === 0) {
    return res.status(400).json({ error: "Please enter a non-empty message." });
  }

  const cleanMessage = message.trim();
  if (cleanMessage.length > 2000) {
    return res.status(400).json({
      error: "Message is too long. Please keep it under 2000 characters."
    });
  }

  const normalizedLang = language === "tr" ? "tr" : "en";
  const normalizedMode = mode === "job_match" ? "job_match" : "chat";
  const sanitizedHistory = sanitizeHistory(history);

  const contents = [
    ...sanitizedHistory,
    { role: "user", parts: [{ text: cleanMessage }] }
  ];

  let lastError = null;
  for (const modelName of FALLBACK_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents,
        config: {
          systemInstruction: buildSystemInstruction({
            language: normalizedLang,
            mode: normalizedMode
          }),
          temperature: 0.45,
          maxOutputTokens: 800,
          abortSignal: AbortSignal.timeout(12000)
        }
      });

      const reply =
        response?.text?.trim() ||
        (normalizedLang === "tr"
          ? "Şu anda yanıt oluşturamadım, lütfen sorunuzu tekrar deneyin."
          : "I couldn't generate a response right now. Please try asking again.");

      return res.json({
        reply,
        model: modelName
      });
    } catch (err) {
      lastError = err;
      console.warn(`Gemini model ${modelName} failed:`, err?.message || err);
    }
  }

  console.error("All Gemini models failed:", lastError?.message || lastError);
  return res.status(502).json({
    error:
      normalizedLang === "tr"
        ? "Yapay zeka servisinden yanıt alınırken bir sorun oluştu."
        : "Failed to get a response from the AI service. Please try again."
  });
});

app.get("*", (_req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
