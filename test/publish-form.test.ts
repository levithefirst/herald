import { describe, expect, it } from "vitest";
import { publisherEntryFromForm } from "@/lib/publisherschema";
import { parsePublishers } from "@/lib/publishers";

const OK = { name: "My Blog", id: "my-blog", origin: "https://blog.example.com/", payTo: "4dGmvZdx8Wyhj9VZ1h7err1ddyDsDoPUPKzbHdFKAdtK17sgy6", priceCcd: "7" };

describe("/publish entry generator (r3(7))", () => {
  it("makes an entry that HERALD_PUBLISHERS accepts unchanged", () => {
    const r = publisherEntryFromForm(OK);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.entry).toEqual({ id: "my-blog", name: "My Blog", origin: "https://blog.example.com", payTo: OK.payTo, price: "7000000", mode: "log-only", freeTier: 3, asset: "CCD" });
    const warns: string[] = [];
    const parsed = parsePublishers(r.json, (m) => warns.push(m));
    expect(warns).toEqual([]);
    expect(parsed.find((p) => p.id === "my-blog")).toEqual(r.entry);
  });

  it("says what to fix, in plain words", () => {
    const r = publisherEntryFromForm({ name: "", id: "My Blog!", origin: "http://blog.example.com", payTo: "nope", priceCcd: "seven" });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors).toEqual(
      expect.arrayContaining([
        "Display name: 1 to 80 characters.",
        "Slug prefix: 2 to 40 lowercase letters, digits or dashes.",
        "payTo: a Concordium account address (50 characters).",
        "Price: a number of CCD, like 7 or 0.5.",
        "Origin: your site's https URL, like https://blog.example.com.",
      ]),
    );
  });
});
