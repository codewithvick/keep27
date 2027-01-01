import { NextRequest, NextResponse } from "next/server";
import { getAudioStorageTelemetry } from "@/lib/audioStorage";
import { getCorsHeaders } from "@/lib/cors";
import { HQ_ADMIN_EMAIL } from "@/lib/utils";

async function verifyHqAdmin(req: NextRequest): Promise<boolean> {
  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!token || !apiKey) return false;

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
    if (!res.ok) return false;
    const data = (await res.json()) as {
      users?: Array<{ email?: string; emailVerified?: boolean }>;
    };
    const u = data.users?.[0];
    return Boolean(
      u?.email &&
        u.email.toLowerCase() === HQ_ADMIN_EMAIL &&
        u.emailVerified === true
    );
  } catch {
    return false;
  }
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(req) });
}

export async function GET(req: NextRequest) {
  const cors = getCorsHeaders(req);
  const allowed = await verifyHqAdmin(req);
  if (!allowed) {
    // Return 404 so non-admin callers cannot even enumerate the HQ endpoint
    return NextResponse.json({ error: "Not found" }, { status: 404, headers: cors });
  }

  try {
    const storage = await getAudioStorageTelemetry();
    return NextResponse.json({ storage }, { headers: cors });
  } catch {
    return NextResponse.json(
      {
        storage: {
          provider: "vercel-blob",
          storeLabel: "Audio Storage",
          totalBlobs: 0,
          totalBytes: 0,
          quotaBytes: 1_073_741_824,
          uploadsThisMonth: 0,
          monthlyUploadQuota: 2000,
          perUser: {},
          recentBlobs: [],
        },
      },
      { headers: cors }
    );
  }
}
