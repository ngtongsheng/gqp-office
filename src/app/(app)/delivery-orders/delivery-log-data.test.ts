import { describe, expect, it } from "vitest";
import {
  deliveriesVisibleTo,
  readableDeliveryOrders,
} from "./delivery-log-data";

const order = (mofs: unknown) => ({
  job_id: "job-1",
  mof_id: "mof-1",
  running_no: "A",
  transporter: null,
  do_date: null,
  items: null,
  is_final: true,
  passed_to_supplier: false,
  signed_returned: false,
  jobs: { status: "scheduled", scheduled_on: "2026-11-20", notes: null },
  mofs,
});

describe("readableDeliveryOrders", () => {
  it("keeps DOs whose MOF the person can read", () => {
    const rows = readableDeliveryOrders([
      order({
        mof_no: "MOF-2026-001",
        company_name: "Orion",
        project_name: "Lobby",
        scope: "s_and_l",
        payment_checked: false,
      }),
    ]);
    expect(rows.map((row) => row.mofs.mof_no)).toEqual(["MOF-2026-001"]);
  });

  it("drops DOs whose MOF is hidden instead of failing the whole register", () => {
    expect(readableDeliveryOrders([order(null)])).toEqual([]);
  });
});

describe("deliveriesVisibleTo", () => {
  const rows = [
    { mofId: "mof-mine", doNo: "A" },
    { mofId: "mof-other", doNo: "B" },
    { mofId: "mof-shared", doNo: "C" },
  ];
  const register = [
    {
      id: "mof-mine",
      stage: "ordered" as const,
      salespersonId: "me",
      secondSalespersonId: null,
    },
    {
      id: "mof-other",
      stage: "ordered" as const,
      salespersonId: "someone-else",
      secondSalespersonId: null,
    },
    {
      id: "mof-shared",
      stage: "ordered" as const,
      salespersonId: "someone-else",
      secondSalespersonId: "me",
    },
  ];

  it("keeps a salesperson to the DOs of MOFs they are on", () => {
    const shown = deliveriesVisibleTo(
      rows,
      { id: "me", jobRole: "sales" },
      register,
    );
    expect(shown.map((row) => row.doNo)).toEqual(["A", "C"]);
  });

  it("shows every DO to a role that sees the whole register", () => {
    for (const jobRole of ["md", "director", "support", "accounts"] as const) {
      expect(deliveriesVisibleTo(rows, { id: "me", jobRole }, [])).toEqual(
        rows,
      );
    }
  });
});
