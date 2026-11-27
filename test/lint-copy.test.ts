import { describe, expect, it } from "vitest";
import { findStale } from "../scripts/lint-copy";

describe("lint:copy stale-claim rule (r3(3))", () => {
  it("flags 'not on npm' in any case", () => {
    expect(findStale("the herald-door package (in the repo; Not On NPM yet)")).toEqual(["not on npm"]);
    expect(findStale("npm i herald-door")).toEqual([]);
  });
});
