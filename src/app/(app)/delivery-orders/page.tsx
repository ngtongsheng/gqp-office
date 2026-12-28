import type { Metadata } from "next";
import { PageHeader } from "@/components/app/page-header";
import {
  canEditRegister,
  canPrepareDo,
  canScheduleJobs,
  canSetNextDoNumber,
} from "@/lib/auth/job-role";
import { requirePage } from "@/lib/auth/require-page";
import { todayMyt } from "@/lib/format/date";
import { getT } from "@/lib/i18n/server-t";
import { loadRegister } from "../mofs/mof-data";
import { seesOnlyOwnMofs } from "../mofs/mof-filters";
import { DeliveryLog } from "./delivery-log";
import { deliveriesVisibleTo, loadDeliveryLog } from "./delivery-log-data";
import { loadDoEditing } from "./do-editing-data";

export const metadata: Metadata = { title: "Delivery orders" };

export default async function DeliveryOrdersPage({
  searchParams,
}: PageProps<"/delivery-orders">) {
  const { q } = await searchParams;
  const query = typeof q === "string" ? q : "";
  const me = await requirePage("do");
  const t = await getT(me.language);
  const [deliveries, register] = await Promise.all([
    loadDeliveryLog(),
    seesOnlyOwnMofs(me.jobRole) ? loadRegister() : [],
  ]);

  const rows = deliveriesVisibleTo(deliveries.rows, me, register);
  const canSchedule = canScheduleJobs(me.jobRole);
  const editing = canPrepareDo(me.jobRole)
    ? await loadDoEditing(rows, me.jobRole === "md", canSchedule)
    : undefined;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Delivery orders"
        description="Every delivery order (DO), newest first."
      />
      <DeliveryLog
        t={t}
        rows={rows}
        query={query}
        editing={editing}
        cancelled={deliveries.cancelled}
        nextNo={deliveries.nextNo}
        today={todayMyt()}
        canSchedule={canSchedule}
        canCheckPayment={canEditRegister(me.jobRole)}
        canSetNextNo={canSetNextDoNumber(me.jobRole)}
      />
    </div>
  );
}
