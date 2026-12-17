import type { NextConfig } from "next";

const storageBase = process.env.NEXT_PUBLIC_STORAGE_BASE_URL;
const remotePatterns: NonNullable<NextConfig["images"]>["remotePatterns"] = [
  {
    protocol: "https",
    hostname: "picsum.photos",
  },
  {
    protocol: "https",
    hostname: "i.pravatar.cc",
  },
  {
    protocol: "http",
    hostname: "localhost",
    port: "3000",
    pathname: "/api/storage/**",
  },
  {
    protocol: "https",
    hostname: "*.r2.dev",
    pathname: "/**",
  },
];

if (storageBase) {
  try {
    const url = new URL(storageBase);
    const protocol = url.protocol.replace(":", "");
    if (protocol === "http" || protocol === "https") {
      remotePatterns.push({
        protocol,
        hostname: url.hostname,
        ...(url.port ? { port: url.port } : {}),
        pathname: `${url.pathname.replace(/\/$/, "") || ""}/**`,
      });
    }
  } catch {
    // Ignore invalid storage base URL; local/dev fallback patterns still apply.
  }
}

const nextConfig: NextConfig = {
  allowedDevOrigins: ["172.22.96.1"],
  images: {
    // Development listing images may be served by a local API, localhost R2 proxy,
    // or another local/private host. Keep private-IP optimization disabled in
    // production to preserve SSRF protection.
    dangerouslyAllowLocalIP: process.env.NODE_ENV !== "production",
    remotePatterns,
    formats: ["image/avif", "image/webp"],
    // Next's image optimizer only serves qualities in this allow-list;
    // 90 is used for the splash hero photos (SRS A6: perf budget keeps 75 as
    // the default everywhere else).
    qualities: [75, 90, 100],
  },
};

export default nextConfig;


