import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { canAnswerBookings, canLeadTeam, isManager } from "@/lib/auth/job-role";
import { requirePage } from "@/lib/auth/require-page";
import { getTeamDirectory } from "@/lib/auth/team-directory";
import { weekDays } from "@/lib/domain/calendar-grid";
import { todayMyt } from "@/lib/format/date";
import { getT } from "@/lib/i18n/server-t";
import { canLogActivity } from "../activities/activity-access";
import { loadHolidays } from "../leave/leave-data";
import { AddActivityDialog } from "./add-activity-dialog";
import {
  loadCalendarActivities,
  loadCustomerOptions,
  loadTodaysCalls,
} from "./calendar-data";
import { eventsByDay } from "./calendar-events";
import {
  type CalendarParams,
  calendarHref,
  parseCalendarParams,
} from "./calendar-params";
import { calendarPeriod } from "./calendar-period";
import { CalendarToolbar } from "./calendar-toolbar";
import { loadColumnIds } from "./load-column-ids";
import { loadLeaveDays } from "./load-leave-days";
import { loadTeamDiary } from "./load-team-diary";
import { MonthlyLog } from "./monthly-log";
import { monthlyLogEntries } from "./monthly-log-entries";
import { PendingBookingsBanner } from "./pending-bookings-banner";
import { PlanCallDialog } from "./plan-call-dialog";
import { SupervisorBookings } from "./supervisor-bookings";
import { TEAM_GROUPS, teamFilter } from "./team-filter";
import { TeamWeek } from "./team-week";
import { teamWeekColumns } from "./team-week-columns";
import { TodaysCalls } from "./todays-calls";
import { ViewTabs } from "./view-tabs";
import { WeekView } from "./week-view";
import { WeeklyOutcomes } from "./weekly-outcomes";
import { defaultOutcomesDate } from "./weekly-outcomes-data";

export const metadata: Metadata = { title: "Calendar & itinerary" };

export default async function SalesCalendarPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const me = await requirePage("cal");
  const today = todayMyt();
  const query = await searchParams;
  const parsed = parseCalendarParams(query, today, "week");
  // The grid view belongs to installation; an old link to it opens the Monthly list.
  const view = parsed.view === "month" ? "list" : parsed.view;
  const params =
    view === "outcomes" && query.date === undefined
      ? { ...parsed, date: defaultOutcomesDate(today) }
      : parsed;
  if (view === "supervisors") {
    return (
      <SupervisorBookings t={await getT(me.language)} me={me} params={params} />
    );
  }
  const canAdd = canLogActivity(me.jobRole);
  const [team, columnIds] = await Promise.all([
    getTeamDirectory(),
    loadColumnIds(),
  ]);
  // A director is offered their own team and the site team; everyone else sees everybody.
  // The MD is offered only to themself.
  const offered = canLeadTeam(me.jobRole)
    ? (id: string) => columnIds.shownIds.has(id)
    : (id: string) => !columnIds.hiddenIds.has(id);
  const filter = teamFilter({
    members: team.filter((m) => offered(m.id) || m.id === me.id),
    picked: typeof query.who === "string" ? query.who : undefined,
    groups: columnIds.groups,
  });
  // The Monthly list is one person's log: your own until another name is picked.
  const isLog = view === "list";
  const personId = isLog ? (filter.who ?? me.id) : filter.who;
  const showOwner = personId === undefined;
  const only = isLog ? undefined : filter.only;

  const period = calendarPeriod(view, params.date);
  const [ownActivities, teamDiary, leave, holidays, todaysCalls, customers] =
    await Promise.all([
      loadCalendarActivities({
        meId: me.id,
        personId,
        from: period.from,
        to: period.to,
      }),
      // Directors' own access stops at their sales team; the diary adds the site team.
      canLeadTeam(me.jobRole)
        ? loadTeamDiary(period.from, period.to)
        : Promise.resolve([]),
      loadLeaveDays(period.from, period.to),
      loadHolidays(),
      canAdd ? loadTodaysCalls(me.id, today) : Promise.resolve([]),
      canAdd && (params.add || params.call)
        ? loadCustomerOptions()
        : Promise.resolve(null),
    ]);
  const holidayOn = new Map(holidays.map(({ day, name }) => [day, name]));
  const seen = new Set(ownActivities.map((a) => a.id));
  const activities = [
    ...ownActivities,
    ...teamDiary.filter(
      (a) => !seen.has(a.id) && (!personId || a.owner_id === personId),
    ),
  ]
    // A chosen team: their own appointments and the ones they were asked along to.
    .filter(
      (a) =>
        !only ||
        only.has(a.owner_id) ||
        a.activity_invitees.some(
          (i) => i.status !== "declined" && only.has(i.profile_id),
        ),
    )
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  const nameOf = new Map(team.map((member) => [member.id, member.name]));
  // Nobody picked: everyone side by side.
  const columns =
    view === "week" && showOwner
      ? teamWeekColumns({
          choices: filter.choices.filter((m) => !only || only.has(m.id)),
          ...columnIds,
          // Anyone with something in the week, leave included.
          busyIds: new Set([
            ...activities.map((a) => a.owner_id),
            ...leave.keys(),
          ]),
        })
      : undefined;

  const href = (patch: Partial<CalendarParams>) =>
    calendarHref({ view, who: filter.picked, ...patch }, "/calendar", "week");
  const addOn = canAdd
    ? (date: string) => href({ date: params.date, add: date })
    : undefined;
  const replyHref = (day: string) => href({ view: "week", date: day });
  const closeHref = href({ date: params.date });

  const visitsDone = activities.filter(
    (a) =>
      a.status === "completed" &&
      (a.type === "visit" || a.type === "site_visit" || a.type === "walk_in"),
  ).length;
  const planned = activities.filter((a) => a.status === "planned").length;

  const group = TEAM_GROUPS.find(({ value }) => value === filter.picked);
  const scope = group?.label.toLowerCase() ?? (showOwner ? "whole team" : "");

  return (
    <div className="flex flex-col gap-4">
      <div className={isLog ? "contents print:hidden" : "contents"}>
        <PageHeader
          title="Calendar & itinerary"
          description={`${visitsDone} visits done · ${planned} planned this ${period.isMonth ? "month" : "week"}${scope ? ` · ${scope}` : ""}`}
          actions={
            <>
              <ViewTabs current={view} href={href} />
              {canAdd && (
                <>
                  <Button asChild size="sm" variant="outline">
                    <Link href={href({ date: params.date, call: today })}>
                      Plan a call
                    </Link>
                  </Button>
                  <Button asChild size="sm">
                    <Link href={href({ date: params.date, add: today })}>
                      Add appointment
                    </Link>
                  </Button>
                </>
              )}
            </>
          }
        />
        {canAnswerBookings(me.jobRole) && (
          <PendingBookingsBanner supervisorId={me.id} />
        )}
        <TodaysCalls calls={todaysCalls} />
        <CalendarToolbar
          view={view}
          date={params.date}
          title={period.title}
          href={href}
          filter={isLog ? { ...filter, picked: personId } : filter}
        />
      </div>
      {view === "week" &&
        (columns ? (
          <TeamWeek
            days={weekDays(params.date)}
            today={today}
            people={columns}
            activities={activities}
            meId={me.id}
            nameOf={nameOf}
            replyHref={replyHref}
            addHref={addOn}
            leave={leave}
            holidayOn={holidayOn}
          />
        ) : (
          <WeekView
            days={weekDays(params.date)}
            today={today}
            eventsByDay={eventsByDay({
              activities,
              meId: me.id,
              personId,
              nameOf,
              replyHref,
            })}
            addHref={addOn}
            leaveDays={personId ? leave.get(personId) : undefined}
            holidayOn={holidayOn}
          />
        ))}
      {isLog && personId && (
        <MonthlyLog
          name={nameOf.get(personId) ?? "Unnamed"}
          month={period.title}
          entries={monthlyLogEntries(activities, personId)}
        />
      )}
      {view === "outcomes" && (
        <WeeklyOutcomes
          me={me}
          date={params.date}
          picked={isManager(me.jobRole) ? filter.who : undefined}
        />
      )}
      <p className={isLog ? "hidden" : "text-sm text-muted-foreground"}>
        Green = completed · Blue = planned · Amber = outcome not logged · Grey =
        cancelled · Dashed amber = invitation waiting for your reply. Only
        completed visits and site visits count toward the 50-visit target; calls
        and online meetings keep a customer active.
      </p>
      {params.add && customers && (
        <AddActivityDialog
          date={params.add}
          customers={customers}
          colleagues={team.filter((member) => member.id !== me.id)}
          closeHref={closeHref}
        />
      )}
      {params.call && customers && (
        <PlanCallDialog
          date={params.call}
          customers={customers}
          closeHref={closeHref}
        />
      )}
    </div>
  );
}
