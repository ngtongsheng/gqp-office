/** Vicky, 2026-12-30: a margin under this shows red in the register. */
const LOW_MARGIN_PCT = 25;

export const isLowMargin = (marginPct: number | null | undefined): boolean =>
  marginPct != null && marginPct < LOW_MARGIN_PCT;
