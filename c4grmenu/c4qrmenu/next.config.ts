import type { NextConfig } from "next";
import { fileURLToPath } from "node:url";
import path from "node:path";

const rootDir = path.dirname(fileURLToPath(import.meta.url));

const nextConfig = {
  turbopack: {
    root: rootDir,
  },
} satisfies NextConfig;

export default nextConfig;
