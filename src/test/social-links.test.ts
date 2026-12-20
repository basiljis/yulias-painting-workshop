import { describe, expect, it } from "vitest";

import { isOptionalHttpsUrl } from "@/lib/social-links";

describe("social link validation", () => {
  it("allows an empty field to hide a network", () => {
    expect(isOptionalHttpsUrl("")).toBe(true);
  });

  it("allows an https social link", () => {
    expect(isOptionalHttpsUrl("https://t.me/Pro_yuliaaa")).toBe(true);
  });

  it("rejects a non-https link", () => {
    expect(isOptionalHttpsUrl("http://t.me/Pro_yuliaaa")).toBe(false);
  });

  it("rejects malformed input", () => {
    expect(isOptionalHttpsUrl("t.me/Pro_yuliaaa")).toBe(false);
  });
});
