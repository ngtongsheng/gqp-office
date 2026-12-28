type Searchable = {
  doNo: string;
  mofNo: string;
  companyName: string;
  projectName: string;
};

/** Deliveries whose DO no., MOF no., company or project contains what was typed. */
export function searchDeliveries<Row extends Searchable>(
  rows: readonly Row[],
  query: string,
): Row[] {
  const wanted = query.trim().toLowerCase();
  return rows.filter((row) =>
    [row.doNo, row.mofNo, row.companyName, row.projectName].some((text) =>
      text.toLowerCase().includes(wanted),
    ),
  );
}
