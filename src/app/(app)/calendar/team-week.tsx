import { Plus } from "lucide-react";
import Link from "next/link";
import { CalendarEventLink } from "@/components/app/calendar-event";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { TeamMember } from "@/lib/auth/team-directory";
import { type CalendarDate, dayOfWeek, formatDate } from "@/lib/format/date";
import { cn } from "@/lib/utils";
import type { CalendarActivity } from "./calendar-data";
import { eventsByDay } from "./calendar-events";
import { HolidayLabel } from "./holiday-label";
import { InvitationCard } from "./invitation-card";
import { LeaveLabel } from "./leave-label";
import type { LeaveDays } from "./load-leave-days";
import { simpleEvent } from "./simple-event";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

type TeamWeekProps = {
  days: CalendarDate[];
  today: CalendarDate;
  people: readonly TeamMember[];
  activities: readonly CalendarActivity[];
  meId: string;
  nameOf: ReadonlyMap<string, string>;
  replyHref: (day: CalendarDate) => string;
  /** Where a day's "Add" goes; absent for read-only roles. */
  addHref?: (date: CalendarDate) => string;
  leave: LeaveDays;
  /** Public holiday names by date, as keyed in on the Leave page. */
  holidayOn: ReadonlyMap<CalendarDate, string>;
};

/** The whole team's week: names across the top, days down the side. */
export function TeamWeek({
  days,
  today,
  people,
  activities,
  meId,
  nameOf,
  replyHref,
  addHref,
  leave,
  holidayOn,
}: TeamWeekProps) {
  const diaries = people.map((person) => ({
    person,
    byDay: eventsByDay({
      // Their own, and what they were asked along to (as when their name is picked).
      activities: activities.filter(
        (a) =>
          a.owner_id === person.id ||
          a.activity_invitees.some(
            (invitee) =>
              invitee.profile_id === person.id &&
              (invitee.status === "accepted" ||
                (person.id === meId && invitee.status === "pending")),
          ),
      ),
      meId,
      personId: person.id,
      nameOf,
      replyHref,
    }),
  }));

  return (
    <div className="rounded-lg border bg-card">
      <Table
        className="table-fixed"
        style={{ minWidth: `${6 + people.length * 7}rem` }}
      >
        <TableHeader>
          <TableRow>
            <TableHead className="sticky left-0 z-10 w-24 bg-card" />
            {people.map((person) => (
              <TableHead key={person.id} className="truncate font-semibold">
                {person.name}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {days.map((date) => (
            <TableRow key={date} className="align-top">
              <TableCell className="sticky left-0 z-10 bg-card align-top">
                <p
                  className={cn(
                    "font-semibold",
                    date === today && "text-primary",
                  )}
                >
                  {DAY_NAMES[dayOfWeek(date)]}
                  {date === today && " · Today"}
                </p>
                <p className="font-mono text-xs tabular-nums text-muted-foreground">
                  {formatDate(date).replace(/ \d{4}$/, "")}
                </p>
                {holidayOn.has(date) && (
                  <HolidayLabel name={holidayOn.get(date) ?? ""} />
                )}
                {addHref && (
                  <Link
                    href={addHref(date)}
                    className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                  >
                    <Plus className="size-3.5" />
                    Add
                  </Link>
                )}
              </TableCell>
              {diaries.map(({ person, byDay }) => (
                <TableCell
                  key={person.id}
                  className="border-l p-1 align-top whitespace-normal"
                >
                  <div className="grid gap-1">
                    {leave.get(person.id)?.has(date) && (
                      <LeaveLabel
                        text={leave.get(person.id)?.get(date) ?? ""}
                      />
                    )}
                    {(byDay.get(date) ?? []).map((event) =>
                      event.awaitingReply ? (
                        <InvitationCard key={event.id} event={event} />
                      ) : (
                        <CalendarEventLink
                          key={event.id}
                          event={simpleEvent(event)}
                        />
                      ),
                    )}
                  </div>
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
