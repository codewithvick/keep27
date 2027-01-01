import {
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { del, get, list, put } from "@vercel/blob";

export type AudioStorageProvider = "cloudflare-r2" | "vercel-blob";

export interface StorageTelemetry {
  provider: AudioStorageProvider;
  storeLabel: string;
  totalBlobs: number;
  totalBytes: number;
  quotaBytes: number;
  uploadsThisMonth: number;
  monthlyUploadQuota: number;
  perUser: Record<string, { count: number; bytes: number }>;
  recentBlobs: Array<{
    pathname: string;
    size: number;
    uploadedAt: string;
    uid: string;
  }>;
}

let cachedR2Client: S3Client | null = null;

function getR2Config(): {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
} | null {
  const accountId = process.env.R2_ACCOUNT_ID?.trim();
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
  const bucketName = process.env.R2_BUCKET_NAME?.trim() || "keep27-audio";

  if (!accountId || !accessKeyId || !secretAccessKey) {
    return null;
  }
  return { accountId, accessKeyId, secretAccessKey, bucketName };
}

export function isR2Configured(): boolean {
  return Boolean(getR2Config());
}

function getR2Client(): { client: S3Client; bucketName: string } | null {
  const cfg = getR2Config();
  if (!cfg) return null;

  if (!cachedR2Client) {
    cachedR2Client = new S3Client({
      region: "auto",
      endpoint: `https://${cfg.accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: cfg.accessKeyId,
        secretAccessKey: cfg.secretAccessKey,
      },
    });
  }
  return { client: cachedR2Client, bucketName: cfg.bucketName };
}

export async function countDailyAudioObjects(
  prefix: string,
  targetPathname: string,
  limit: number
): Promise<{ count: number; alreadyExists: boolean }> {
  const r2 = getR2Client();
  if (r2) {
    const res = await r2.client.send(
      new ListObjectsV2Command({
        Bucket: r2.bucketName,
        Prefix: prefix,
        MaxKeys: limit + 1,
      })
    );
    const items = res.Contents ?? [];
    return {
      count: items.length,
      alreadyExists: items.some((obj) => obj.Key === targetPathname),
    };
  }

  const existing = await list({ prefix, limit: limit + 1 });
  return {
    count: existing.blobs.length,
    alreadyExists: existing.blobs.some((b) => b.pathname === targetPathname),
  };
}

export async function putAudioObject(
  pathname: string,
  arrayBuffer: ArrayBuffer,
  contentType: string
): Promise<{ storagePath: string; provider: AudioStorageProvider }> {
  const r2 = getR2Client();
  if (r2) {
    await r2.client.send(
      new PutObjectCommand({
        Bucket: r2.bucketName,
        Key: pathname,
        Body: new Uint8Array(arrayBuffer),
        ContentType: contentType,
      })
    );
    return { storagePath: pathname, provider: "cloudflare-r2" };
  }

  const result = await put(pathname, arrayBuffer, {
    access: "private",
    contentType,
    addRandomSuffix: false,
    allowOverwrite: true,
  });
  return { storagePath: result.pathname, provider: "vercel-blob" };
}

export async function getAudioObject(
  pathname: string
): Promise<{ body: ReadableStream<Uint8Array> | Uint8Array; contentType: string } | null> {
  const r2 = getR2Client();
  if (r2) {
    try {
      const res = await r2.client.send(
        new GetObjectCommand({
          Bucket: r2.bucketName,
          Key: pathname,
        })
      );
      if (res.Body) {
        const bytes = await res.Body.transformToByteArray();
        return {
          body: bytes,
          contentType: res.ContentType || "audio/wav",
        };
      }
    } catch (err) {
      const code = (err as { name?: string; $metadata?: { httpStatusCode?: number } })?.name;
      const status = (err as { $metadata?: { httpStatusCode?: number } })?.$metadata?.httpStatusCode;
      if (code !== "NoSuchKey" && status !== 404) {
        throw err;
      }
      // Fall through to Vercel Blob for clips recorded before switching to Cloudflare R2
    }
  }

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return null;
  }

  const result = await get(pathname, { access: "private" });
  if (!result || result.statusCode !== 200 || !result.stream) {
    return null;
  }
  return {
    body: result.stream,
    contentType: result.blob.contentType || "audio/wav",
  };
}

export async function deleteAudioObject(pathname: string): Promise<void> {
  const r2 = getR2Client();
  const tasks: Array<Promise<unknown>> = [];

  if (r2) {
    tasks.push(
      r2.client
        .send(
          new DeleteObjectCommand({
            Bucket: r2.bucketName,
            Key: pathname,
          })
        )
        .catch(() => {})
    );
  }

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    tasks.push(del(pathname).catch(() => {}));
  }

  await Promise.all(tasks);
}

export async function getAudioStorageTelemetry(): Promise<StorageTelemetry> {
  const now = new Date();
  const monthStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1);
  const perUser: Record<string, { count: number; bytes: number }> = {};
  const allBlobs: Array<{
    pathname: string;
    size: number;
    uploadedAt: string;
    uid: string;
  }> = [];

  let totalBlobs = 0;
  let totalBytes = 0;
  let uploadsThisMonth = 0;

  const r2 = getR2Client();
  if (r2) {
    let continuationToken: string | undefined;
    for (let page = 0; page < 10; page++) {
      const res = await r2.client.send(
        new ListObjectsV2Command({
          Bucket: r2.bucketName,
          Prefix: "users/",
          MaxKeys: 200,
          ContinuationToken: continuationToken,
        })
      );
      for (const obj of res.Contents ?? []) {
        const key = obj.Key || "";
        const size = obj.Size ?? 0;
        const lastMod = obj.LastModified ?? new Date();
        totalBlobs += 1;
        totalBytes += size;
        if (lastMod.getTime() >= monthStart) {
          uploadsThisMonth += 1;
        }
        const match = key.match(/^users\/([^/]+)\/audio\//);
        const uid = match?.[1] || "unknown";
        if (!perUser[uid]) perUser[uid] = { count: 0, bytes: 0 };
        perUser[uid].count += 1;
        perUser[uid].bytes += size;
        allBlobs.push({
          pathname: key,
          size,
          uploadedAt: lastMod.toISOString(),
          uid,
        });
      }
      if (!res.IsTruncated || !res.NextContinuationToken) break;
      continuationToken = res.NextContinuationToken;
    }

    return {
      provider: "cloudflare-r2",
      storeLabel: `Cloudflare R2 · ${r2.bucketName}`,
      totalBlobs,
      totalBytes,
      quotaBytes: 10 * 1_073_741_824, // 10 GB free tier
      uploadsThisMonth,
      monthlyUploadQuota: 1_000_000, // 1,000,000 Class A ops/mo free
      perUser,
      recentBlobs: allBlobs
        .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt))
        .slice(0, 8),
    };
  }

  let cursor: string | undefined;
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
      if (!perUser[uid]) perUser[uid] = { count: 0, bytes: 0 };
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

  return {
    provider: "vercel-blob",
    storeLabel: "Vercel Blob · keep27-audio",
    totalBlobs,
    totalBytes,
    quotaBytes: 1_073_741_824, // 1 GB Hobby free tier
    uploadsThisMonth,
    monthlyUploadQuota: 2000,
    perUser,
    recentBlobs: allBlobs
      .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt))
      .slice(0, 8),
  };
}
