import type { NextConfig } from "next";

const isStaticExport = process.env.FIREBASE_STATIC_EXPORT === "1";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  ...(isStaticExport ? { output: "export" } : {}),
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "api.dicebear.com",
      },
    ],
  },
  ...(!isStaticExport
    ? {
        headers: async () => [
          {
            source: "/sw.js",
            headers: [
              {
                key: "Cache-Control",
                value: "no-cache, no-store, must-revalidate",
              },
              {
                key: "Service-Worker-Allowed",
                value: "/",
              },
            ],
          },
        ],
      }
    : {}),
};

export default nextConfig;
