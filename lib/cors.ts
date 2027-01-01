import type { NextRequest } from "next/server";

const ALLOWED_ORIGINS = new Set([
  "https://keep27.vercel.app",
  "https://keep27.web.app",
  "https://keep27.firebaseapp.com",
  "https://keep27-journal-app.web.app",
  "https://keep27-journal-app.firebaseapp.com",
  "http://localhost:3000",
]);

export function getCorsHeaders(req: NextRequest): Record<string, string> {
  const origin = req.headers.get("origin") || "";
  if (!ALLOWED_ORIGINS.has(origin)) {
    return {};
  }
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}
