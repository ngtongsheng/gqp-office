import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/app/empty-state";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import type { Profile } from "@/lib/auth/current-profile";
import {
  canAnswerBookings,
  canBookSiteSupervisor,
  canScheduleJobs,
  canUpdateJobStatus,
} from "@/lib/auth/job-role";
import { canOpen } from "@/lib/auth/page-access";
import { getTeamDirectory } from "@/lib/auth/team-directory";
import { weekDays } from "@/lib/domain/calendar-grid";
import { addDays, formatDate, todayMyt } from "@/lib/format/date";
import type { Translate } from "@/lib/i18n/translate";
import {
  loadBookableProjects,
  loadCalendarBookings,
  loadSiteSupervisors,
} from "../installation/booking-data";
import { BookingDialog } from "../installation/booking-form";
import { calendarItems } from "../installation/calendar-items";
import { loadCalendarJobs } from "../installation/calendar-jobs";
import { loadInstallerChoices } from "../installation/installer-data";
import { JobList } from "../installation/job-list";
import { loadSalespeople } from "../installation/job-people-data";
import { SupervisorBookingTable } from "../installation/supervisor-booking-table";
import { SegmentLinks } from "../site-work/segment-links";
import { type CalendarParams, calendarHref, stepDate } from "./calendar-params";
import { ViewTabs } from "./view-tabs";

const WHO_ALL = "all";

type SupervisorBookingsProps = {
  t: Translate;
  me: Profile;
  params: CalendarParams;
};

/**
 * The calendar's Site supervisors view (demo: supSchedule): the week of each supervisor's jobs and
 * bookings, and the bookings coming up with their status and reply. A Site Supervisor sees
 * and answers their own.
 */
export async function SupervisorBookings({
  t,
  me,
  params,
}: SupervisorBookingsProps) {
  const today = todayMyt();
  const canSchedule = canScheduleJobs(me.jobRole);
  const canBook = canBookSiteSupervisor(me.jobRole);
  const ownOnly = me.jobRole === "site" ? me.id : null;
  const supervisors = await loadSiteSupervisors();
  // The calendar's "Who" may name someone who is not a supervisor; that shows everyone.
  const who = ownOnly
    ? undefined
    : supervisors.find(({ id }) => id === params.who)?.id;
  const supervisorFilter = ownOnly ?? who ?? null;

  const days = weekDays(params.date);
  const from = days[0];
  const to = days[days.length - 1];

  const [
    jobs,
    weekBookings,
    comingUp,
    team,
    projects,
    installers,
    salespeople,
    canOpenMof,
  ] = await Promise.all([
    loadCalendarJobs(from, to, supervisorFilter),
    loadCalendarBookings(from, to, supervisorFilter),
    loadCalendarBookings(today, addDays(today, 365), supervisorFilter),
    getTeamDirectory(),
    canBook ? loadBookableProjects(me) : Promise.resolve([]),
    canSchedule ? loadInstallerChoices() : Promise.resolve([]),
    canSchedule ? loadSalespeople() : Promise.resolve([]),
    canOpen(me, "mof"),
  ]);

  const href = (patch: Partial<CalendarParams>) =>
    calendarHref(
      { view: "supervisors", who, date: params.date, ...patch },
      "/calendar",
      "week",
    );
  const nameOf = new Map(team.map((member) => [member.id, member.name]));

  // A declined booking frees the supervisor's time, so it leaves the week; the table keeps it.
  const eventsByDay = calendarItems({
    jobs: jobs.filter((job) => job.siteSupervisorId !== ""),
    bookings: weekBookings.filter((booking) => booking.status !== "declined"),
    from,
    to,
    supervisorName: (id) => nameOf.get(id) ?? t("Unnamed"),
    hrefFor: (date) => href({ date }),
  });

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Calendar & itinerary"
        description={t(
          "Check when site supervisors are free, and book one if you need them on site.",
        )}
        actions={
          <>
            <ViewTabs current="supervisors" href={href} />
            {canBook && supervisors.length > 0 && (
              <BookingDialog
                supervisors={supervisors}
                projects={projects}
                defaultDate={today}
              />
            )}
          </>
        }
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild size="icon-sm" variant="outline">
          <Link
            href={href({ date: stepDate("week", params.date, -1) })}
            aria-label={t("Previous week")}
          >
            <ChevronLeft />
          </Link>
        </Button>
        <Button asChild size="icon-sm" variant="outline">
          <Link
            href={href({ date: stepDate("week", params.date, 1) })}
            aria-label={t("Next week")}
          >
            <ChevronRight />
          </Link>
        </Button>
        <h2 className="min-w-40 font-heading text-base font-medium">
          {formatDate(from)} – {formatDate(to)}
        </h2>
        <Button asChild size="sm" variant="ghost">
          <Link href={href({ date: today })}>{t("This week")}</Link>
        </Button>
        {!ownOnly && supervisors.length > 0 && (
          <div className="ml-auto">
            <SegmentLinks
              label={t("Site supervisor")}
              active={who ?? WHO_ALL}
              items={[
                {
                  key: WHO_ALL,
                  label: t("Everyone"),
                  href: href({ who: undefined }),
                },
                ...supervisors.map((supervisor) => ({
                  key: supervisor.id,
                  label: supervisor.name,
                  href: href({ who: supervisor.id }),
                })),
              ]}
            />
          </div>
        )}
      </div>
      <JobList
        t={t}
        days={days}
        today={today}
        eventsByDay={eventsByDay}
        team={team}
        people={
          canSchedule ? { installers, supervisors, salespeople } : undefined
        }
        meId={me.id}
        canSchedule={canSchedule}
        canCorrectDoNo={me.jobRole === "md"}
        canUpdateStatus={canUpdateJobStatus(me.jobRole)}
        canOpenMof={canOpenMof}
        canAnswerBookings={canAnswerBookings(me.jobRole)}
        emptyText={t("No supervisor jobs or bookings.")}
      />
      <section className="flex flex-col gap-2">
        <h2 className="font-heading text-base font-medium">
          {t("Site supervisor bookings")}
        </h2>
        {comingUp.length > 0 ? (
          <SupervisorBookingTable
            t={t}
            bookings={comingUp}
            nameOf={Object.fromEntries(nameOf)}
            meId={me.id}
            canAnswer={canAnswerBookings(me.jobRole)}
          />
        ) : (
          <div className="rounded-xl border bg-card">
            <EmptyState
              title={t("No bookings coming up")}
              description={
                canBook
                  ? t("Use Book a site supervisor to ask for a visit.")
                  : t("Nothing is booked yet.")
              }
            />
          </div>
        )}
      </section>
      <p className="text-sm text-muted-foreground">
        {t(
          "Bookings: amber = waiting for an answer · green = confirmed · grey = declined (shown in the list only). The supervisor answers; a decline carries a reply.",
        )}
      </p>
    </div>
  );
}
