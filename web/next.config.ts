import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { config as loadEnv } from "dotenv";
import type { NextConfig } from "next";

const rootEnv = resolve(process.cwd(), "../.env");
if (existsSync(rootEnv)) {
  loadEnv({ path: rootEnv, override: false, quiet: true });
}

process.env.NEXT_PUBLIC_JWT_SECRET ??= process.env.JWT_SECRET;

const nextConfig: NextConfig = {
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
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
