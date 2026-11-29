import { describe, expect, it } from "vitest";
import { formatCredits, formatNumber } from "../../src/ui/format/numbers";

describe("formatNumber", () => {
  it("groups with commas below one million", () => {
    expect(formatNumber(0)).toBe("0");
    expect(formatNumber(999)).toBe("999");
    expect(formatNumber(1000)).toBe("1,000");
    expect(formatNumber(999_999)).toBe("999,999");
    expect(formatNumber(1234.5, "long", { decimals: 2 })).toBe("1,234.50");
  });

  it("uses two decimals for credits", () => {
    expect(formatCredits(0)).toBe("0.00");
    expect(formatCredits(1234.5)).toBe("1,234.50");
    expect(formatCredits(2_500_000)).toBe("2.50 million");
  });

  it("switches to the short scale at one million", () => {
    expect(formatNumber(1e6)).toBe("1.00 million");
    expect(formatNumber(1.23e6, "short")).toBe("1.23M");
    expect(formatNumber(1.234e9, "long")).toBe("1.23 billion");
    expect(formatNumber(4.5e12, "short")).toBe("4.50T");
    expect(formatNumber(7e15, "short")).toBe("7.00Qa");
  });

  it("promotes a mantissa that would round to 1000", () => {
    expect(formatNumber(999_999_999, "short")).toBe("1.00B");
    expect(formatNumber(999_996, "short")).toBe("999,996");
  });

  it("covers every scale up to decillion", () => {
    const names = [
      "million",
      "billion",
      "trillion",
      "quadrillion",
      "quintillion",
      "sextillion",
      "septillion",
      "octillion",
      "nonillion",
      "decillion",
    ];
    names.forEach((name, i) => {
      expect(formatNumber(10 ** (6 + i * 3), "long")).toBe(`1.00 ${name}`);
    });
    expect(formatNumber(1e33, "short")).toBe("1.00Dc");
  });

  it("goes scientific from 1e36", () => {
    expect(formatNumber(1e36)).toBe("1.00e36");
    expect(formatNumber(2.5e40, "short")).toBe("2.50e40");
    expect(formatNumber(9.99999e35, "short")).toBe("1.00e36");
  });

  it("handles negatives", () => {
    expect(formatNumber(-1500)).toBe("-1,500");
    expect(formatNumber(-2.5e6, "short")).toBe("-2.50M");
    expect(formatNumber(-3e40)).toBe("-3.00e40");
  });

  it("shows an em dash for NaN and infinity signs for infinities", () => {
    expect(formatNumber(Number.NaN)).toBe("—");
    expect(formatNumber(Number.POSITIVE_INFINITY)).toBe("∞");
    expect(formatNumber(Number.NEGATIVE_INFINITY)).toBe("-∞");
  });
});
