import type { NextConfig } from "next";

/** Comma-separated env value → trimmed, non-empty entries (empty when unset). */
function parseList(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

const nextConfig: NextConfig = {
  /* config options here */
  // Dev only: lets a phone on the same Wi-Fi open `next dev` at http://<PC IP>:3000. Each developer
  // sets their own IPs or hostnames in .env.local (git-ignored), comma-separated; see .env.example.
  allowedDevOrigins: parseList(process.env.DEV_ALLOWED_ORIGINS),
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
