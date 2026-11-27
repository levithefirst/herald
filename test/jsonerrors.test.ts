import { describe, expect, it, vi } from "vitest";
import { withJsonErrors } from "@/lib/jsonerrors";
import { RegistryError } from "@/lib/registry";

describe("withJsonErrors", () => {
  it("turns an unexpected crash into 503 JSON with no path or stack", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const h = withJsonErrors(async () => {
      throw Object.assign(new Error("ENOENT: no such file or directory, scandir '/var/task/content/articles'"), { code: "ENOENT" });
    }, "/api/byo");
    const r = await h();
    expect(r.status).toBe(503);
    const body = await r.text();
    expect(JSON.parse(body)).toMatchObject({ error: "unavailable" });
    for (const bad of ["/var/task", "ENOENT", "at "]) expect(body).not.toContain(bad);
    expect(String(warn.mock.calls[0]?.[0])).not.toContain("/var/task");
    warn.mockRestore();
  });
  it("an upstream failure (registry, chain) is a 502 with a plain reason", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const r = await withJsonErrors(async () => {
      throw new RegistryError("registry MCP answered HTTP 500", 500, "http");
    }, "/api/stats")();
    expect(r.status).toBe(502);
    expect(await r.json()).toMatchObject({ error: "upstream_unavailable" });
    warn.mockRestore();
  });
  it("passes normal responses through untouched", async () => {
    const r = await withJsonErrors(async () => Response.json({ ok: 1 }, { status: 201 }), "/x")();
    expect(r.status).toBe(201);
  });
});
