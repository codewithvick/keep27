import { NextRequest, NextResponse } from "next/server";
import { del, get, list, put } from "@vercel/blob";
import { HQ_ADMIN_EMAIL, MAX_DAILY_VOICE_NOTES, PRO_DAILY_VOICE_NOTES } from "@/lib/utils";

const MAX_AUDIO_BYTES = 4_500_000; // 4.5 MB ceiling
const SAFE_ID_RE = /^[a-zA-Z0-9_-]{3,80}$/;

interface VerifiedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  token: string;
}

async function verifyFirebaseUser(req: NextRequest): Promise<VerifiedUser | null> {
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
    const data = (await res.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const u = data.users?.[0];
    if (!u?.localId) return null;
    return {
      uid: u.localId,
      email: (u.email || "").toLowerCase(),
      emailVerified: Boolean(u.emailVerified),
      token,
    };
  } catch {
    return null;
  }
}

async function isUserPro(user: VerifiedUser): Promise<boolean> {
  if (user.email === HQ_ADMIN_EMAIL && user.emailVerified) return true;
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!projectId) return false;
  try {
    const res = await fetch(
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        projectId
      )}/databases/(default)/documents/users/${encodeURIComponent(user.uid)}`,
      {
        headers: { Authorization: `Bearer ${user.token}` },
        cache: "no-store",
      }
    );
    if (!res.ok) return false;
    const docData = (await res.json()) as {
      fields?: { plan?: { stringValue?: string } };
    };
    return docData.fields?.plan?.stringValue === "pro";
  } catch {
    return false;
  }
}

function getValidatedPathname(uid: string, rawId: string | null): string | null {
  if (!rawId || !SAFE_ID_RE.test(rawId)) return null;
  return `users/${uid}/audio/${rawId}`;
}

export async function POST(req: NextRequest) {
  const user = await verifyFirebaseUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const voiceId = req.nextUrl.searchParams.get("id");
  const pathname = getValidatedPathname(user.uid, voiceId);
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

  // Enforce per-user daily upload cap (5/day on Free, 50/day on Pro)
  const dayMatch = voiceId?.match(/^voice_(\d{8})_/);
  if (dayMatch) {
    const pro = await isUserPro(user);
    const dailyCap = pro ? PRO_DAILY_VOICE_NOTES : MAX_DAILY_VOICE_NOTES;
    const dayPrefix = `users/${user.uid}/audio/voice_${dayMatch[1]}_`;
    try {
      const existing = await list({ prefix: dayPrefix, limit: dailyCap + 1 });
      const alreadyExists = existing.blobs.some((b) => b.pathname === pathname);
      if (!alreadyExists && existing.blobs.length >= dailyCap) {
        return NextResponse.json(
          { error: `Daily limit reached (${dailyCap} voice notes per day)` },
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
  const user = await verifyFirebaseUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const voiceId = req.nextUrl.searchParams.get("id");
  const pathname = getValidatedPathname(user.uid, voiceId);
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
  const user = await verifyFirebaseUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const voiceId = req.nextUrl.searchParams.get("id");
  const pathname = getValidatedPathname(user.uid, voiceId);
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
