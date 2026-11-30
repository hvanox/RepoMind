import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Pin tracing to this project. Without it Next can infer a parent directory
  // from an unrelated lockfile and resolve the demo-repos globs against it.
  outputFileTracingRoot: root,
  outputFileTracingIncludes: {
    "/": ["./demo-repos/**/*"],
    "/app": ["./demo-repos/**/*"],
    "/api/repos": ["./demo-repos/**/*"],
    "/api/repos/[id]": ["./demo-repos/**/*"],
    "/api/repos/[id]/chat": ["./demo-repos/**/*"],
    "/api/repos/[id]/onboarding": ["./demo-repos/**/*"]
  }
};

export default nextConfig;
