import { describe, expect, it } from "vitest";
import { credentialsSchema, hashPassword, verifyPassword } from "@/lib/password";

describe("hashPassword / verifyPassword", () => {
  it("hashes and verifies", async () => {
    const hash = await hashPassword("correct horse");
    expect(hash).not.toBe("correct horse");
    expect(await verifyPassword("correct horse", hash)).toBe(true);
    expect(await verifyPassword("wrong horse", hash)).toBe(false);
  });

  it("rejects users who have no password", async () => {
    expect(await verifyPassword("x", null)).toBe(false);
    expect(await verifyPassword("x", undefined)).toBe(false);
    expect(await verifyPassword("x", "")).toBe(false);
  });
});

describe("credentialsSchema", () => {
  it("normalises the email", () => {
    expect(credentialsSchema.parse({ email: "  A@B.com ", password: "12345678" }).email).toBe("a@b.com");
  });

  it("allows 8 to 72 character passwords", () => {
    const ok = (p: string) => credentialsSchema.safeParse({ email: "a@b.com", password: p }).success;
    expect(ok("x".repeat(7))).toBe(false);
    expect(ok("x".repeat(8))).toBe(true);
    expect(ok("x".repeat(72))).toBe(true);
    expect(ok("x".repeat(73))).toBe(false);
  });

  it("counts bytes, so long non-Latin passwords are refused instead of cut short by bcrypt", () => {
    const ok = (p: string) => credentialsSchema.safeParse({ email: "a@b.com", password: p }).success;
    expect(ok("ก".repeat(24))).toBe(true); // 72 bytes
    expect(ok("ก".repeat(25))).toBe(false); // 75 bytes, only 25 characters
  });

  it("rejects a bad email", () => {
    expect(credentialsSchema.safeParse({ email: "not-an-email", password: "12345678" }).success).toBe(false);
  });
});
