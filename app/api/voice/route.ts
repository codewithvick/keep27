import { NextRequest, NextResponse } from "next/server";
import { del, get, list, put } from "@vercel/blob";

const MAX_AUDIO_BYTES = 4_500_000; // 4.5 MB ceiling
const MAX_DAILY_UPLOADS = 5;
const SAFE_ID_RE = /^[a-zA-Z0-9_-]{3,80}$/;

async function verifyFirebaseUser(req: NextRequest): Promise<string | null> {
  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!token || !apiKey) return null;

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken: token }),
        cache: "no-store",
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { users?: Array<{ localId?: string }> };
    const uid = data.users?.[0]?.localId;
    return typeof uid === "string" && uid.length > 0 ? uid : null;
  } catch {
    return null;
  }
}

function getValidatedPathname(uid: string, rawId: string | null): string | null {
  if (!rawId || !SAFE_ID_RE.test(rawId)) return null;
  return `users/${uid}/audio/${rawId}`;
}

export async function POST(req: NextRequest) {
  const uid = await verifyFirebaseUser(req);
  if (!uid) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const voiceId = req.nextUrl.searchParams.get("id");
  const pathname = getValidatedPathname(uid, voiceId);
  if (!pathname) {
    return NextResponse.json({ error: "Invalid voice note ID" }, { status: 400 });
  }

  const rawContentType = req.headers.get("content-type") || "audio/wav";
  const contentType = rawContentType.split(";")[0].trim().toLowerCase();
  if (!contentType.startsWith("audio/") && contentType !== "application/octet-stream") {
    return NextResponse.json({ error: "Unsupported audio format" }, { status: 415 });
  }

  const arrayBuffer = await req.arrayBuffer();
  if (arrayBuffer.byteLength === 0 || arrayBuffer.byteLength > MAX_AUDIO_BYTES) {
    return NextResponse.json({ error: "Audio size out of bounds" }, { status: 413 });
  }

  // Enforce per-user daily upload cap (3 voice notes per day)
  const dayMatch = voiceId?.match(/^voice_(\d{8})_/);
  if (dayMatch) {
    const dayPrefix = `users/${uid}/audio/voice_${dayMatch[1]}_`;
    try {
      const existing = await list({ prefix: dayPrefix, limit: MAX_DAILY_UPLOADS + 1 });
      const alreadyExists = existing.blobs.some((b) => b.pathname === pathname);
      if (!alreadyExists && existing.blobs.length >= MAX_DAILY_UPLOADS) {
        return NextResponse.json(
          { error: `Daily limit reached (${MAX_DAILY_UPLOADS} voice notes per day)` },
          { status: 429 }
        );
      }
    } catch {
      // Allow upload if list check transiently fails
    }
  }

  try {
    const result = await put(pathname, arrayBuffer, {
      access: "private",
      contentType,
      addRandomSuffix: false,
      allowOverwrite: true,
    });

    return NextResponse.json({
      storagePath: result.pathname,
    });
  } catch {
    return NextResponse.json({ error: "Failed to store audio" }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  const uid = await verifyFirebaseUser(req);
  if (!uid) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const voiceId = req.nextUrl.searchParams.get("id");
  const pathname = getValidatedPathname(uid, voiceId);
  if (!pathname) {
    return NextResponse.json({ error: "Invalid voice note ID" }, { status: 400 });
  }

  try {
    const result = await get(pathname, { access: "private" });
    if (!result || result.statusCode !== 200 || !result.stream) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return new NextResponse(result.stream, {
      status: 200,
      headers: {
        "Content-Type": result.blob.contentType || "audio/webm",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch {
    return NextResponse.json({ error: "Unable to load audio" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const uid = await verifyFirebaseUser(req);
  if (!uid) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const voiceId = req.nextUrl.searchParams.get("id");
  const pathname = getValidatedPathname(uid, voiceId);
  if (!pathname) {
    return NextResponse.json({ error: "Invalid voice note ID" }, { status: 400 });
  }

  try {
    await del(pathname);
    return NextResponse.json({ deleted: true });
  } catch {
    return NextResponse.json({ deleted: false }, { status: 200 });
  }
}
