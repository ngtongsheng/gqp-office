import {
  type DeliveredEarlier,
  type DoLine,
  doUnitForMofUnit,
  lineFromMofProduct,
} from "./delivery-order";

/** A product on the MOF, as the DO items form lists it. */
export type OrderedProduct = {
  product: string;
  /** Our SKU; empty when none was keyed in. */
  code: string;
  qty: number;
  unit: string;
};

/** A DO line as the form posts it: empty text instead of null. */
export type DoLineInput = {
  product: string;
  code: string;
  description: string;
  qty: number;
  unit: string;
  covers: string;
  batch: string;
};

/** Quantities are kept to two decimals so sqft like 1,234.5 add up without float noise. */
const roundQty = (qty: number): number => Math.round(qty * 100) / 100;

const sameText = (a: string, b: string): boolean =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

/** How earlier DOs count a MOF product: its code, else its name. */
export const mofItemName = (item: Pick<OrderedProduct, "code" | "product">) =>
  item.code.trim() || item.product.trim();

/** The unit a MOF product is delivered in: the saved line's, else the one matching the MOF's. */
export const mofRowUnit = (
  item: OrderedProduct,
  saved: DoLine | null,
): string => saved?.unit ?? doUnitForMofUnit(item.unit);

/**
 * What earlier DOs delivered of a MOF product, in `unit`, and what is left to deliver. The earlier
 * DOs come from `delivered_to_date`, which already leaves out postponed deliveries.
 */
export function quantityLeft(
  item: OrderedProduct,
  unit: string,
  earlier: readonly DeliveredEarlier[],
): { earlier: number; left: number } {
  const name = mofItemName(item);
  const delivered = roundQty(
    earlier
      .filter((row) => row.item === name && row.unit === unit)
      .reduce((total, row) => total + row.qty, 0),
  );
  return {
    earlier: delivered,
    left: Math.max(0, roundQty(item.qty - delivered)),
  };
}

/** What to type on this DO to deliver the rest of a product; empty when nothing is left. */
export function remainingText(
  item: OrderedProduct,
  unit: string,
  earlier: readonly DeliveredEarlier[],
): string {
  const { left } = quantityLeft(item, unit, earlier);
  return left > 0 ? String(left) : "";
}

/** True when the quantity typed is more than what is left (a warning, never a block). */
export const isOverLeft = (qty: number, left: number): boolean =>
  roundQty(qty) > left;

/** The earlier deliveries that no row of the form shows, e.g. an extra item or another unit. */
export function earlierNotShown(
  shown: readonly { item: string; unit: string }[],
  earlier: readonly DeliveredEarlier[],
): DeliveredEarlier[] {
  return earlier.filter(
    (row) => !shown.some((s) => s.item === row.item && s.unit === row.unit),
  );
}

/**
 * Pairs the DO's saved lines with the MOF's products: by code first, then a code-less line whose
 * description is the product's name, then a code-less line of the same product group. Lines left
 * over are the extras that are not on the MOF.
 */
export function matchLinesToMof(
  ordered: readonly OrderedProduct[],
  lines: readonly DoLine[],
): { matched: (DoLine | null)[]; extras: DoLine[] } {
  const matched: (DoLine | null)[] = ordered.map(() => null);
  const used = new Set<number>();
  const pair = (isMatch: (item: OrderedProduct, line: DoLine) => boolean) => {
    ordered.forEach((item, index) => {
      if (matched[index]) return;
      const at = lines.findIndex(
        (line, lineIndex) => !used.has(lineIndex) && isMatch(item, line),
      );
      if (at < 0) return;
      matched[index] = lines[at] ?? null;
      used.add(at);
    });
  };
  const hasCode = (item: OrderedProduct) => item.code.trim() !== "";

  pair(
    (item, line) =>
      hasCode(item) && line.code !== null && sameText(line.code, item.code),
  );
  pair(
    (item, line) =>
      !hasCode(item) &&
      line.code === null &&
      line.description !== null &&
      sameText(line.description, item.product),
  );
  pair(
    (item, line) =>
      !hasCode(item) &&
      line.code === null &&
      line.product === lineFromMofProduct(item.product, item.unit).product,
  );
  return { matched, extras: lines.filter((_, index) => !used.has(index)) };
}

/** The DO line for a MOF product and the quantity typed, keeping what a saved line already had. */
export function doLineForMofProduct(
  item: OrderedProduct,
  qty: number,
  saved: DoLine | null,
): DoLineInput {
  return {
    product:
      saved?.product ?? lineFromMofProduct(item.product, item.unit).product,
    code: item.code.trim(),
    description: saved?.description ?? item.product.trim(),
    qty,
    unit: mofRowUnit(item, saved),
    covers: saved?.covers ?? "",
    batch: saved?.batch ?? "",
  };
}
