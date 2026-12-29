import Link from "next/link";
import { Button } from "@/components/ui/button";
import { loadPendingBookingDays } from "../installation/booking-data";
import { calendarHref } from "./calendar-params";

/** Tells a Site Supervisor that bookings are waiting for their answer. */
export async function PendingBookingsBanner({
  supervisorId,
}: {
  supervisorId: string;
}) {
  const days = await loadPendingBookingDays(supervisorId);
  if (!days[0]) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-warn-bg px-3 py-2 text-sm text-warn">
      <span className="font-medium">
        {days.length} booking {days.length === 1 ? "request" : "requests"}{" "}
        waiting for you
      </span>
      <Button asChild size="sm" variant="outline">
        <Link
          href={calendarHref(
            { view: "supervisors", date: days[0] },
            "/calendar",
            "week",
          )}
        >
          Review
        </Link>
      </Button>
    </div>
  );
}
