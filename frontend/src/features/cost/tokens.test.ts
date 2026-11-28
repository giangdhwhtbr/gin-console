import { describe, expect, it } from "vitest";
import { formatTokens } from "./tokens";

describe("formatTokens", () => {
  it.each([
    [0, "0"],
    [950, "950"],
    [999, "999"],
    [1000, "1K"],
    [12_300, "12.3K"],
    [999_940, "999.9K"],
    [999_950, "1M"],
    [1_234_567, "1.2M"],
  ])("REQ-COST-008 %i reads %s", (n, text) => {
    expect(formatTokens(n)).toBe(text);
  });
});
