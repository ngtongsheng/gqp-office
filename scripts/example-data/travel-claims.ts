import { addDays, type CalendarDate } from "../../src/lib/format/date.ts";
import { monthStart, previousMonthStart } from "./dates.ts";
import { exampleId } from "./ids.ts";
import type { BuildContext, ExampleTable, Row } from "./types.ts";

// The migration's default; claim-month.ts cannot be loaded by the seed script (path alias).
const CUT_OFF_DAY = 25;

/** The claim month still open today: days after the cut-off belong to the next one. */
function openClaimMonth(today: CalendarDate): CalendarDate {
  const thisMonth = monthStart(today);
  return Number(today.slice(8)) <= CUT_OFF_DAY
    ? thisMonth
    : monthStart(addDays(thisMonth, 31));
}

/**
 * One claim per state. All but the draft are for last month, the month the example monthly
 * reports cover: Cavan filed none, so that claim cannot be released yet. The seed has no
 * signed-in user, so the database stamps nothing and each row sets its own dates.
 */
export function buildTravelClaims({
  people,
  today,
}: BuildContext): ExampleTable {
  const lastMonth = previousMonthStart(today);
  const submittedOn = addDays(lastMonth, CUT_OFF_DAY - 1);
  const rows: Row[] = [
    {
      key: "draft",
      profile_id: people.vernice,
      month: openClaimMonth(today),
      status: "draft",
      petrol_parking_toll: 210.5,
    },
    {
      key: "released",
      profile_id: people.vernice,
      month: lastMonth,
      status: "released",
      petrol_parking_toll: 455,
      outstation: 120,
      others: 38.9,
      others_description: "Door stoppers for the show unit",
      submitted_on: submittedOn,
      final_amount: 583.9,
      final_note: "One dinner was on the client, RM 30 taken off.",
      verified_with_vicky_on: monthStart(today),
      released_on: monthStart(today),
      released_by: people.jany,
    },
    {
      key: "submitted",
      profile_id: people.vanessa,
      month: lastMonth,
      status: "submitted",
      petrol_parking_toll: 520,
      outstation: 90,
      hotel: 240,
      submitted_on: submittedOn,
    },
    {
      key: "noted",
      profile_id: people.cavan,
      month: lastMonth,
      status: "submitted",
      petrol_parking_toll: 610,
      others: 145,
      others_description: "Adhesive for the showroom mock-up",
      remark: "Two extra trips to Johor for the developer's site.",
      final_note: "Please attach the toll statement.",
      submitted_on: submittedOn,
    },
    {
      key: "overtime",
      profile_id: people.awal,
      month: lastMonth,
      status: "submitted",
      petrol_parking_toll: 180,
      outstation: 60,
      overtime: 225,
      submitted_on: submittedOn,
    },
  ].map(({ key, ...row }) => ({
    id: exampleId("travel_claims", key),
    ...row,
  }));
  // By person, not id: a person has one claim a month, so one keyed in by hand for an
  // example month would block the next seed.
  return { table: "travel_claims", key: "profile_id", rows };
}
