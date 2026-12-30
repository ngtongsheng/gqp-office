import { roundQuantity } from "@/lib/format/quantity";

/** The supplier name a product line carries when the carpet is from Unijoy. */
export const UNIJOY = "Unijoy";

/** The product line that holds the m² typed for a past order keyed without products. */
export const PAST_ORDER_PRODUCT = "Past order";

/** A product line is Unijoy's when its supplier is Unijoy, whatever the capitals or spaces. */
export const isUnijoy = (supplier: string | null | undefined): boolean =>
  (supplier ?? "").trim().toLowerCase() === UNIJOY.toLowerCase();

/** The m² on the Unijoy lines only; every saved line already carries its area in m². */
export const unijoyM2 = (
  lines: readonly { supplier: string | null; areaM2: number }[],
): number =>
  roundQuantity(
    lines
      .filter((line) => isUnijoy(line.supplier))
      .reduce((total, line) => total + line.areaM2, 0),
  );

/** m² still to go; zero once the target is reached. */
export const unijoyRemaining = (m2: number, target: number): number =>
  roundQuantity(Math.max(0, target - m2));

/** The target for a year out of the saved setting `{ "2026": 25000 }`; null when none is set. */
export function unijoyTargetFor(setting: unknown, year: number): number | null {
  if (typeof setting !== "object" || setting === null) return null;
  const value = (setting as Record<string, unknown>)[String(year)];
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : null;
}
