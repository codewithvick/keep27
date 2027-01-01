import { NextRequest, NextResponse } from "next/server";
import { list } from "@vercel/blob";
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

export async function GET(req: NextRequest) {
  const allowed = await verifyHqAdmin(req);
  if (!allowed) {
    // Return 404 so non-admin callers cannot even enumerate the HQ endpoint
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  try {
    const now = new Date();
    const monthStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1);

    let cursor: string | undefined;
    let totalBlobs = 0;
    let totalBytes = 0;
    let uploadsThisMonth = 0;
    const perUser: Record<string, { count: number; bytes: number }> = {};
    const allBlobs: Array<{
      pathname: string;
      size: number;
      uploadedAt: string;
      uid: string;
    }> = [];

    // Page through up to 1,000 blobs for live telemetry
    for (let page = 0; page < 5; page++) {
      const res = await list({ prefix: "users/", limit: 200, cursor });
      for (const blob of res.blobs) {
        totalBlobs += 1;
        totalBytes += blob.size;
        const uploadedMs = new Date(blob.uploadedAt).getTime();
        if (uploadedMs >= monthStart) {
          uploadsThisMonth += 1;
        }
        const match = blob.pathname.match(/^users\/([^/]+)\/audio\//);
        const uid = match?.[1] || "unknown";
        if (!perUser[uid]) {
          perUser[uid] = { count: 0, bytes: 0 };
        }
        perUser[uid].count += 1;
        perUser[uid].bytes += blob.size;
        allBlobs.push({
          pathname: blob.pathname,
          size: blob.size,
          uploadedAt: new Date(blob.uploadedAt).toISOString(),
          uid,
        });
      }
      if (!res.hasMore || !res.cursor) break;
      cursor = res.cursor;
    }

    const recentBlobs = allBlobs
      .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt))
      .slice(0, 8);

    return NextResponse.json({
      storage: {
        totalBlobs,
        totalBytes,
        quotaBytes: 1_073_741_824, // 1 GB Vercel Blob Hobby
        uploadsThisMonth,
        monthlyUploadQuota: 2000,
        perUser,
        recentBlobs,
      },
    });
  } catch {
    return NextResponse.json({
      storage: {
        totalBlobs: 0,
        totalBytes: 0,
        quotaBytes: 1_073_741_824,
        uploadsThisMonth: 0,
        monthlyUploadQuota: 2000,
        perUser: {},
        recentBlobs: [],
      },
    });
  }
}
