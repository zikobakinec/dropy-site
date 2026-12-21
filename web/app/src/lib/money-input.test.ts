import { describe, it, test, expect } from "vitest";
import { parseMoneyInput } from "./money-input";

describe("parseMoneyInput", () => {
  it.each([
    ["1,500", 1500],
    ["1.500", 1500],
    ["1 500", 1500],
    ["12 345,50", 12345.5],
    ["1.500,50", 1500.5],
    ["1,500.50", 1500.5],
    ["2,999", 2999],
    ["24,99", 24.99],
    ["24.99", 24.99],
    ["12,5", 12.5],
    ["1,50", 1.5],
    ["0,500", 0.5],
    ["25", 25],
    ["25,", 25],
    ["5 ₼", 5],
    ["7 AZN", 7],
  ])("reads %j as %d", (text, value) => {
    expect(parseMoneyInput(text)).toBe(value);
  });

  it.each(["", "abc", "1,5000", "1,50,0", "1.2.3", "1,500,00", "12,34.5", "1.500,000", "-5", ",5"])("refuses %j", (text) => {
    expect(parseMoneyInput(text)).toBeNull();
  });
});
