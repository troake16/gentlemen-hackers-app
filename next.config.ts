import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Vercel previews are test versions of the app that share the real database.
  env: { NEXT_PUBLIC_TEST_BUILD: process.env.VERCEL_ENV === "preview" ? "1" : "" },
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
