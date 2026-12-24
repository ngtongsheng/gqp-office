import { addDays } from "../../src/lib/format/date.ts";
import { exampleId } from "./ids.ts";
import type { BuildContext, ExampleTable, Row } from "./types.ts";

const sampleId = (key: string) => exampleId("custom_samples", key);

/**
 * Hand-tufted samples: free, overdue, on loan, marked returned and given away. No codes: the
 * database gives the next TS number, so a sample the team recorded never clashes. The first
 * two are the demo's.
 */
export function buildCustomSamples({
  people,
  today,
}: BuildContext): ExampleTable[] {
  const seeds: Array<[string, string, string, string]> = [
    // key, design name, design no., size
    ["overdue", "Example – Botanical swirl", "HT-EX-01", "50 x 50 cm"],
    ["free", "Example – Stripe 3 tones", "HT-EX-02", "30 x 30 cm"],
    ["on-loan", "Example – Wave relief", "HT-EX-03", "50 x 50 cm"],
    ["to-confirm", "Example – Terrazzo fleck", "HT-EX-04", "30 x 30 cm"],
    ["given", "Example – Ink wash", "HT-EX-05", "50 x 50 cm"],
  ];
  const samples: Row[] = seeds.map(([key, designName, designNo, size]) => ({
    id: sampleId(key),
    received_on: addDays(today, -20),
    design_name: designName,
    design_no: designNo,
    supplier: "Example Supplier",
    size,
    notes: key === "overdue" ? "Example strike-off – delete or edit" : null,
    recorded_by: people.affifa,
    ...(key === "given" && {
      given_on: addDays(today, -4),
      given_to: "Harbour Studio",
      gift_reason: "Client keeps it with the awarded order.",
      given_by: people.affifa,
    }),
  }));

  // The database sets the due date from the loan days setting (14 by default).
  const loanSeeds: Array<
    [string, keyof BuildContext["people"], number, string, string | null]
  > = [
    // sample, borrower, days ago, customer, project
    ["overdue", "vernice", 16, "Example Design Studio", "Office lobby"],
    ["on-loan", "cavan", 3, "SLA Architects", null],
    ["to-confirm", "vanisha", 10, "Kiara Boutique Hotel", "Lobby rug"],
  ];
  const loans: Row[] = loanSeeds.map(
    ([sample, borrower, ago, customer, project]) => ({
      id: exampleId("custom_sample_loans", sample),
      sample_id: sampleId(sample),
      salesperson_id: people[borrower],
      customer,
      project,
      out_on: addDays(today, -ago),
      returned_marked_on:
        sample === "to-confirm" ? addDays(today, -1) : undefined,
      lent_by: people[borrower],
    }),
  );

  return [
    { table: "custom_samples", key: "id", rows: samples },
    { table: "custom_sample_loans", key: "id", rows: loans },
  ];
}
