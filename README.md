# Alper Kağan Kaya — AI CV & Chatbot Website

A dark-theme, light-blue personal CV website built with **Node.js**, **Express**, and the **Google Gemini API**, featuring an interactive AI CV assistant with **Q&A** and **Job Match** modes as well as an **EN / TR** bilingual toggle.

## Features

- **AI CV Assistant (`POST /api/chat`):** Powered by Google Gemini (`gemini-3.5-flash-lite` with automatic fallback) grounded strictly in Alper's verified CV profile.
- **Q&A & Job Match Modes:** Ask questions about Alper's education, skills, and goals, or paste a job/internship description to evaluate fit.
- **Bilingual UI (EN / TR):** Instant toggle between English and Turkish across the entire page and quick prompts.
- **Security Best Practices:** API keys stay server-side in environment variables (`.env` locally, Render Environment Variables in production), paired with basic IP rate limiting and `.gitignore` protection.

## Local Development

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create a `.env` file (never commit it):
   ```env
   GEMINI_API_KEY=your_google_ai_studio_api_key
   PORT=3000
   ```
3. Start the server:
   ```bash
   npm start
   ```
4. Open `http://localhost:3000`.

## Deploying on Render

1. Push this repository to GitHub (make sure `.env`, `api_key`, and `Geminiapikey` remain ignored by `.gitignore`).
2. Create a **New Web Service** on [Render](https://render.com) connected to your GitHub repo (or use the included `render.yaml`).
3. Set Build Command to `npm install` and Start Command to `npm start`.
4. Add `GEMINI_API_KEY` in Render's **Environment** tab.
