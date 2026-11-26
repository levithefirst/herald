import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // gRPC and the Concordium SDK must run in Node, never bundled for Edge.
  serverExternalPackages: ["@grpc/grpc-js", "@concordium/web-sdk", "@x402/concordium", "@x402/core"],
  // Card bytes must be served verbatim: no compression transform on the body.
  compress: false,
  poweredByHeader: false,
  outputFileTracingIncludes: {
    "/.well-known/agent-card.json": ["./public/cards/**/*"],
    "/cards/[file]": ["./public/cards/**/*"],
    "/agents": ["./docs/REGISTER.md"],
  },
};

export default nextConfig;
