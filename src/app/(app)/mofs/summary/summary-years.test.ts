import { describe, expect, it, vi } from "vitest";
import {
  inYear,
  parseSummaryYear,
  type SummaryRow,
  summaryYears,
} from "./summary-data";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

const row = (loaDate: string) => ({ loaDate }) as SummaryRow;
const rows = [row("2027-01-04"), row("2026-11-02"), row("2026-02-10")];

describe("summary years", () => {
  it("lists the years there are MOFs in, newest first, with this year always there", () => {
    expect(summaryYears(rows, 2026)).toEqual([2027, 2026]);
    expect(summaryYears([], 2026)).toEqual([2026]);
  });

  it("takes the year asked for, and otherwise shows every year", () => {
    const years = [2027, 2026];
    expect(parseSummaryYear("2027", years)).toBe(2027);
    expect(parseSummaryYear("all", years)).toBeNull();
    expect(parseSummaryYear("1999", years)).toBeNull();
    expect(parseSummaryYear(undefined, years)).toBeNull();
  });

  it("keeps only the MOFs of the year, or all of them", () => {
    expect(inYear(rows, 2026)).toHaveLength(2);
    expect(inYear(rows, 2027)).toHaveLength(1);
    expect(inYear(rows, null)).toHaveLength(3);
  });
});
