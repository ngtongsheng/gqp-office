type Delivery = {
  jobId: string;
  mofId: string;
  doDate: string;
  runningNo: string;
};

/**
 * Deliveries kept together by MOF, each MOF's in the order they go out (DO 1, DO 2, ...).
 * MOFs stay in the order they first appear, so the newest is still on top.
 */
export function groupByMof<Row extends Delivery>(
  rows: readonly Row[],
): (Row & { nth: number })[] {
  const groups = new Map<string, Row[]>();
  for (const row of rows) {
    const group = groups.get(row.mofId) ?? [];
    group.push(row);
    groups.set(row.mofId, group);
  }
  return [...groups.values()].flatMap((group) =>
    group
      .sort(
        (a, b) =>
          a.doDate.localeCompare(b.doDate) ||
          a.runningNo.localeCompare(b.runningNo),
      )
      .map((row, index) => ({ ...row, nth: index + 1 })),
  );
}
