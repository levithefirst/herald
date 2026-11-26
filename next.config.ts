import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@herald/door"],
  // gRPC and the Concordium SDK must run in Node, never bundled for Edge.
  serverExternalPackages: ["@grpc/grpc-js", "@concordium/web-sdk", "@x402/concordium", "@x402/core"],
  // Card bytes must be served verbatim: no compression transform on the body.
  compress: false,
  poweredByHeader: false,
  // /api/check/ and friends answer JSON instead of a 308 to the slash-less path (Tester B-7).
  skipTrailingSlashRedirect: true,
  outputFileTracingIncludes: {
    "/.well-known/agent-card.json": ["./public/cards/**/*"],
    "/agents": ["./docs/REGISTER.md"],
    "/api/crawl": ["./content/articles/**/*"],
    "/api/crawl/[slug]": ["./content/articles/**/*"],
    "/api/demo/run": ["./content/articles/**/*"],
    "/crawl": ["./content/articles/**/*"],
  },
};

export default nextConfig;
