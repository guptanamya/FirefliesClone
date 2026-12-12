import type { NextConfig } from "next";

// All data is fetched client-side from the FastAPI backend, so Cache
// Components / partial prerendering are not used.
const nextConfig: NextConfig = {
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
