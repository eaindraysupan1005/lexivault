import { describe, expect, it } from "vitest";
import { slugify } from "@/lib/slug";

describe("slugify", () => {
  it("lowercases and hyphenates", () => {
    expect(slugify("Eco-Friendly")).toBe("eco-friendly");
  });
  it("collapses whitespace and trims", () => {
    expect(slugify("  take  part in ")).toBe("take-part-in");
  });
  it("strips diacritics", () => {
    expect(slugify("café")).toBe("cafe");
  });
});
