import {
  type CalendarEvent,
  CalendarEventLink,
} from "@/components/app/calendar-event";
import { WeekList } from "@/components/app/week-list";
import type { CalendarDate } from "@/lib/format/date";
import { HolidayLabel } from "./holiday-label";
import { InvitationCard } from "./invitation-card";
import { LeaveLabel } from "./leave-label";
import { simpleEvent } from "./simple-event";

type WeekViewProps = {
  days: CalendarDate[];
  today: CalendarDate;
  eventsByDay: ReadonlyMap<CalendarDate, CalendarEvent[]>;
  /** Where a day's "Add" goes; absent for read-only roles. */
  addHref?: (date: CalendarDate) => string;
  /** The chosen person's days away. */
  leaveDays?: ReadonlyMap<CalendarDate, string>;
  holidayOn: ReadonlyMap<CalendarDate, string>;
};

/** The Week tab: one row per day, an invitation waiting for a reply shown with its answers. */
export function WeekView({
  days,
  today,
  eventsByDay,
  addHref,
  leaveDays,
  holidayOn,
}: WeekViewProps) {
  return (
    <WeekList
      days={days}
      today={today}
      eventsByDay={eventsByDay}
      addHref={addHref}
      dayNote={(date) => {
        const holiday = holidayOn.get(date);
        const away = leaveDays?.get(date);
        return (
          <>
            {holiday && <HolidayLabel name={holiday} />}
            {away && <LeaveLabel text={away} />}
          </>
        );
      }}
      renderEvent={(event) =>
        event.awaitingReply ? (
          <InvitationCard event={event} />
        ) : (
          <CalendarEventLink event={simpleEvent(event)} />
        )
      }
    />
  );
}
