import { NextRequest, NextResponse } from "next/server";
import {
  countDailyAudioObjects,
  deleteAudioObject,
  getAudioObject,
  putAudioObject,
} from "@/lib/audioStorage";
import { getCorsHeaders } from "@/lib/cors";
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

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(req) });
}

export async function POST(req: NextRequest) {
  const cors = getCorsHeaders(req);
  const user = await verifyFirebaseUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: cors });
  }

  const voiceId = req.nextUrl.searchParams.get("id");
  const pathname = getValidatedPathname(user.uid, voiceId);
  if (!pathname) {
    return NextResponse.json({ error: "Invalid voice note ID" }, { status: 400, headers: cors });
  }

  const rawContentType = req.headers.get("content-type") || "audio/wav";
  const contentType = rawContentType.split(";")[0].trim().toLowerCase();
  if (!contentType.startsWith("audio/") && contentType !== "application/octet-stream") {
    return NextResponse.json({ error: "Unsupported audio format" }, { status: 415, headers: cors });
  }

  const arrayBuffer = await req.arrayBuffer();
  if (arrayBuffer.byteLength === 0 || arrayBuffer.byteLength > MAX_AUDIO_BYTES) {
    return NextResponse.json({ error: "Audio size out of bounds" }, { status: 413, headers: cors });
  }

  // Enforce per-user daily upload cap (5/day on Free, 50/day on Pro)
  const dayMatch = voiceId?.match(/^voice_(\d{8})_/);
  if (dayMatch) {
    const pro = await isUserPro(user);
    const dailyCap = pro ? PRO_DAILY_VOICE_NOTES : MAX_DAILY_VOICE_NOTES;
    const dayPrefix = `users/${user.uid}/audio/voice_${dayMatch[1]}_`;
    try {
      const { count, alreadyExists } = await countDailyAudioObjects(
        dayPrefix,
        pathname,
        dailyCap
      );
      if (!alreadyExists && count >= dailyCap) {
        return NextResponse.json(
          { error: `Daily limit reached (${dailyCap} voice notes per day)` },
          { status: 429, headers: cors }
        );
      }
    } catch {
      // Allow upload if list check transiently fails
    }
  }

  try {
    const result = await putAudioObject(pathname, arrayBuffer, contentType);
    return NextResponse.json(
      {
        storagePath: result.storagePath,
        provider: result.provider,
      },
      { headers: cors }
    );
  } catch {
    return NextResponse.json({ error: "Failed to store audio" }, { status: 500, headers: cors });
  }
}

export async function GET(req: NextRequest) {
  const cors = getCorsHeaders(req);
  const user = await verifyFirebaseUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: cors });
  }

  const voiceId = req.nextUrl.searchParams.get("id");
  const pathname = getValidatedPathname(user.uid, voiceId);
  if (!pathname) {
    return NextResponse.json({ error: "Invalid voice note ID" }, { status: 400, headers: cors });
  }

  try {
    const audio = await getAudioObject(pathname);
    if (!audio) {
      return NextResponse.json({ error: "Not found" }, { status: 404, headers: cors });
    }

    const responseBody =
      audio.body instanceof Uint8Array
        ? new Blob([new Uint8Array(audio.body)], { type: audio.contentType })
        : audio.body;

    return new NextResponse(responseBody, {
      status: 200,
      headers: {
        ...cors,
        "Content-Type": audio.contentType,
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch {
    return NextResponse.json({ error: "Unable to load audio" }, { status: 500, headers: cors });
  }
}

export async function DELETE(req: NextRequest) {
  const cors = getCorsHeaders(req);
  const user = await verifyFirebaseUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: cors });
  }

  const voiceId = req.nextUrl.searchParams.get("id");
  const pathname = getValidatedPathname(user.uid, voiceId);
  if (!pathname) {
    return NextResponse.json({ error: "Invalid voice note ID" }, { status: 400, headers: cors });
  }

  try {
    await deleteAudioObject(pathname);
    return NextResponse.json({ deleted: true }, { headers: cors });
  } catch {
    return NextResponse.json({ deleted: false }, { status: 200, headers: cors });
  }
}
