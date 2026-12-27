import { describe, expect, it } from "vitest";
import {
  canAnswerBookings,
  canBookSiteSupervisor,
  canChangeSettings,
  canDecideOvertime,
  canEditInstallers,
  canEditRegister,
  canEditSamples,
  canEditSite,
  canEditStock,
  canEnterPayments,
  canLeadTeam,
  canPayOutCommission,
  canReportTo,
  canRequestStock,
  canScheduleJobs,
  canSeeHr,
  canSetNextDoNumber,
  canUpdateJobStatus,
  isManager,
  isReadOnly,
  JobRole,
} from "./job-role";

type Row = {
  manager: boolean;
  readOnly: boolean;
  register: boolean;
  site: boolean;
  payments: boolean;
  stock: boolean;
};

// Expected capabilities per job role, from the prototype.
const expected: Record<JobRole, Row> = {
  md: {
    manager: true,
    readOnly: false,
    register: true,
    site: true,
    payments: true,
    stock: true,
  },
  director: {
    manager: true,
    readOnly: false,
    register: false,
    site: true,
    payments: false,
    stock: true,
  },
  bd: {
    manager: false,
    readOnly: false,
    register: false,
    site: false,
    payments: false,
    stock: false,
  },
  sales: {
    manager: false,
    readOnly: false,
    register: false,
    site: false,
    payments: false,
    stock: false,
  },
  accounts: {
    manager: true,
    readOnly: true,
    register: true,
    site: false,
    payments: true,
    stock: false,
  },
  site: {
    manager: false,
    readOnly: false,
    register: false,
    site: true,
    payments: false,
    stock: false,
  },
  support: {
    manager: false,
    readOnly: false,
    register: true,
    site: false,
    payments: false,
    stock: true,
  },
  ssup: {
    manager: false,
    readOnly: false,
    register: false,
    site: false,
    payments: false,
    stock: false,
  },
  marketing: {
    manager: false,
    readOnly: false,
    register: false,
    site: false,
    payments: false,
    stock: false,
  },
  designer: {
    manager: false,
    readOnly: false,
    register: false,
    site: false,
    payments: false,
    stock: false,
  },
};

describe("job role capabilities", () => {
  it.each(JobRole.options)("%s", (jobRole) => {
    expect({
      manager: isManager(jobRole),
      readOnly: isReadOnly(jobRole),
      register: canEditRegister(jobRole),
      site: canEditSite(jobRole),
      payments: canEnterPayments(jobRole),
      stock: canEditStock({ jobRole, arrangesStock: false }),
    }).toEqual(expected[jobRole]);
  });

  it.each(JobRole.options)(
    "%s pays out commission only as MD or accounts",
    (jobRole) => {
      expect(canPayOutCommission(jobRole)).toBe(
        jobRole === "md" || jobRole === "accounts",
      );
    },
  );

  it.each(JobRole.options)("%s sees HR only as MD or accounts", (jobRole) => {
    expect(canSeeHr(jobRole)).toBe(jobRole === "md" || jobRole === "accounts");
  });

  it.each(JobRole.options)(
    "%s can edit stock when they arrange stock",
    (jobRole) => {
      expect(canEditStock({ jobRole, arrangesStock: true })).toBe(true);
    },
  );
});

describe("samples", () => {
  it("are edited by stock arrangers, HR & Accounts and Marketing", () => {
    expect(
      JobRole.options.filter((jobRole) =>
        canEditSamples({ jobRole, arrangesStock: false }),
      ),
    ).toEqual(["md", "director", "accounts", "support", "marketing"]);
    expect(canEditSamples({ jobRole: "sales", arrangesStock: true })).toBe(
      true,
    );
  });
});

describe("reporting lines", () => {
  it("offers the MD, both directors and Purchasing as leads, and nobody else", () => {
    const leads = JobRole.options.filter((jobRole) =>
      canReportTo({ jobRole, takesReports: false }),
    );
    expect(leads).toEqual(["md", "director", "bd", "support"]);
  });

  it("offers anyone ticked to take reports", () => {
    expect(canReportTo({ jobRole: "sales", takesReports: true })).toBe(true);
  });
});

describe("teams", () => {
  it("lets only the Sales Director and Marketing Director lead a team", () => {
    expect(JobRole.options.filter(canLeadTeam)).toEqual(["director", "bd"]);
  });
});

describe("job scheduling", () => {
  it("lets the MD, Sales Director and Purchasing schedule jobs", () => {
    expect(JobRole.options.filter(canScheduleJobs)).toEqual([
      "md",
      "director",
      "support",
    ]);
  });

  it("also lets Site Supervisors move a job's status", () => {
    expect(JobRole.options.filter(canUpdateJobStatus)).toEqual([
      "md",
      "director",
      "site",
      "support",
    ]);
  });
});

describe("installer directory", () => {
  it("lets the MD, Sales Director, Site Supervisors and Purchasing edit it", () => {
    const edits = (jobRole: JobRole) =>
      canEditInstallers({ jobRole, arrangesStock: false });
    expect(JobRole.options.filter(edits)).toEqual([
      "md",
      "director",
      "site",
      "support",
    ]);
  });

  it("also lets whoever arranges stock edit it", () => {
    expect(canEditInstallers({ jobRole: "sales", arrangesStock: true })).toBe(
      true,
    );
  });
});

describe("site supervisor bookings", () => {
  it("lets sales and the MD, Sales Director and BD Director book a supervisor", () => {
    expect(JobRole.options.filter(canBookSiteSupervisor)).toEqual([
      "md",
      "director",
      "bd",
      "sales",
    ]);
  });

  it("lets only Site Supervisors answer a booking", () => {
    expect(JobRole.options.filter(canAnswerBookings)).toEqual(["site"]);
  });
});

describe("overtime approval", () => {
  it("lets only the MD, Sales Director and HR & Accounts decide", () => {
    expect(JobRole.options.filter(canDecideOvertime)).toEqual([
      "md",
      "director",
      "accounts",
    ]);
  });
});

describe("stock holds and settings", () => {
  it("lets BD, sales and anyone who arranges stock ask for a hold", () => {
    const asks = (jobRole: JobRole, arrangesStock = false) =>
      canRequestStock({ jobRole, arrangesStock });
    expect(JobRole.options.filter((jobRole) => asks(jobRole))).toEqual([
      "md",
      "director",
      "bd",
      "sales",
      "support",
    ]);
    expect(asks("accounts", true)).toBe(true);
  });

  it("lets only admins and the MD change settings", () => {
    expect(canChangeSettings({ role: "staff", jobRole: "md" })).toBe(true);
    expect(canChangeSettings({ role: "admin", jobRole: "sales" })).toBe(true);
    expect(canChangeSettings({ role: "staff", jobRole: "director" })).toBe(
      false,
    );
  });
});

describe("the next DO number", () => {
  it("is set by the MD, Purchasing and HR & Accounts only", () => {
    expect(JobRole.options.filter(canSetNextDoNumber)).toEqual([
      "md",
      "accounts",
      "support",
    ]);
  });
});
