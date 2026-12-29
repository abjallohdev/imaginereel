import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Development only: other addresses allowed to open the dev server, such as this computer's
  // network address when trying the attendance screen with a phone. Comma-separated.
  allowedDevOrigins: process.env.DEV_ORIGINS?.split(","),
  cacheComponents: true,
  partialPrefetching: true,
  // Room for a 4 MB flyer upload (the default is 1 MB).
  experimental: { serverActions: { bodySizeLimit: "4.5mb" } },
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
