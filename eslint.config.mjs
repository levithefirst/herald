import next from "eslint-config-next/core-web-vitals";
import ts from "eslint-config-next/typescript";

const config = [
  ...next,
  ...ts,
  { ignores: [".next/**", "node_modules/**", "out-payloads/**", "next-env.d.ts", "playwright-report/**", "test-results/**", "scripts/brand/**", "packages/door/dist/**", "packages/door/examples/node_modules/**", ".pack/**"] },
];
export default config;
