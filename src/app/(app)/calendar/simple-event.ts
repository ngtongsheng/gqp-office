import type { CalendarEvent } from "@/components/app/calendar-event";

/** A week card shows the time and the company only; the colour still tells the status. */
export const simpleEvent = (event: CalendarEvent): CalendarEvent => ({
  ...event,
  detail: "",
  tag: undefined,
});
