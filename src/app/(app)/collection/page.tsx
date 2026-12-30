import { Banknote, Search } from "lucide-react";
import type { Metadata } from "next";
import { DataTable } from "@/components/app/data-table";
import { EmptyState } from "@/components/app/empty-state";
import { PageHeader } from "@/components/app/page-header";
import { StatusBadge } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { canEnterPayments } from "@/lib/auth/job-role";
import { requirePage } from "@/lib/auth/require-page";
import { getTeamDirectory } from "@/lib/auth/team-directory";
import {
  ageingTone,
  ageingTotals,
  summariseCollection,
} from "@/lib/domain/collection";
import { daysOutstanding } from "@/lib/domain/mof-summary";
import { formatDate, todayMyt } from "@/lib/format/date";
import { formatRm } from "@/lib/format/money";
import { StatTile } from "../dashboard/dashboard-parts";
import { mofNoColumn, mofProjectColumn } from "../mofs/mof-columns";
import { parseMofFilters, seesOnlyOwnMofs } from "../mofs/mof-filters";
import { mofPeople } from "../mofs/mof-people";
import { loadCollectionOrders, loadPaymentThreshold } from "./collection-data";
import { PaymentsDialog } from "./payments-dialog";

export const metadata: Metadata = { title: "Collection" };

const ALL = "all";

export default async function CollectionPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const me = await requirePage("coll");
  const [orders, threshold, team] = await Promise.all([
    loadCollectionOrders(),
    loadPaymentThreshold(),
    getTeamDirectory(),
  ]);
  const nameOf = new Map(team.map((member) => [member.id, member.name]));
  const canEnter = canEnterPayments(me.jobRole);
  const ownOnly = seesOnlyOwnMofs(me.jobRole);
  const today = todayMyt();
  const person = ownOnly
    ? undefined
    : parseMofFilters(await searchParams).person;
  // Everyone named on an order the viewer can read.
  const salespeople = [
    ...new Set(
      orders.flatMap((order) => [
        order.salespersonId,
        ...(order.secondSalespersonId ? [order.secondSalespersonId] : []),
      ]),
    ),
  ]
    .map((id) => ({ id, name: nameOf.get(id) ?? "Unnamed" }))
    .sort((a, b) => a.name.localeCompare(b.name));

  // Salespeople only ever see their own orders, whatever the address bar says.
  const rows = orders
    .filter(
      (order) =>
        !ownOnly ||
        order.salespersonId === me.id ||
        order.secondSalespersonId === me.id,
    )
    .filter(
      (order) =>
        !person ||
        order.salespersonId === person ||
        order.secondSalespersonId === person,
    )
    .map((order) => {
      const summary = summariseCollection(
        order.invoice,
        order.payments.map((payment) => payment.amount),
        threshold,
      );
      return {
        ...order,
        summary,
        days: daysOutstanding(order.invoiceDate, summary.outstanding, today),
      };
    });
  const owed = ageingTotals(
    rows.map((row) => ({
      outstanding: row.summary.outstanding,
      days: row.days,
    })),
  );

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Collection"
        description={
          ownOnly
            ? "Payments on the orders registered under your name."
            : `Invoice, received and outstanding per order. Commission opens at ${threshold}% paid.`
        }
      />
      {!ownOnly && (
        <form
          action="/collection"
          className="flex flex-wrap items-center gap-2"
        >
          <Select name="person" defaultValue={person ?? ALL}>
            <SelectTrigger aria-label="Salesperson" className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All salespeople</SelectItem>
              {salespeople.map((member) => (
                <SelectItem key={member.id} value={member.id}>
                  {member.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button type="submit" variant="outline">
            <Search data-icon="inline-start" />
            Filter
          </Button>
        </form>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        <StatTile
          label={`Outstanding · ${rows.length} orders`}
          value={<span className="text-lg">{formatRm(owed.all)}</span>}
        />
        <StatTile
          label="0 to 30 days"
          value={<span className="text-lg">{formatRm(owed.upTo30)}</span>}
        />
        <StatTile
          label="31 to 60 days"
          value={
            <span className="text-lg text-warn">{formatRm(owed.over30)}</span>
          }
        />
        <StatTile
          label="Over 60 days"
          value={
            <span className="text-lg text-bad">{formatRm(owed.over60)}</span>
          }
        />
        <StatTile
          label="Not invoiced yet"
          value={<span className="text-lg">{formatRm(owed.notInvoiced)}</span>}
        />
      </div>
      <p className="text-sm text-muted-foreground">
        Days are counted from the invoice date.
      </p>
      <DataTable
        rows={rows}
        getRowKey={(row) => row.id}
        empty={
          <EmptyState
            icon={Banknote}
            title="No orders to collect on"
            description="Orders appear here once an MOF is registered."
          />
        }
        columns={[
          mofNoColumn<(typeof rows)[number]>((row) => row.id),
          mofProjectColumn<(typeof rows)[number]>(),
          {
            key: "outstanding",
            header: "Outstanding",
            numeric: true,
            cell: (row) => (
              <div className="flex flex-col items-end gap-1">
                <span>{formatRm(row.summary.outstanding)}</span>
                {row.days !== null && (
                  <StatusBadge tone={ageingTone(row.days)}>
                    {row.days} days
                  </StatusBadge>
                )}
              </div>
            ),
          },
          {
            key: "salesperson",
            header: "Salesperson",
            cell: (row) => mofPeople(row, nameOf, { keepBlankNames: true }),
          },
          {
            key: "invoice",
            header: "Invoice",
            numeric: true,
            cell: (row) => formatRm(row.summary.invoice),
          },
          {
            key: "received",
            header: "Received",
            numeric: true,
            cell: (row) => (
              <div className="flex flex-col items-end">
                <span>{formatRm(row.summary.received)}</span>
                {row.payments[0] && (
                  <span className="text-xs text-muted-foreground">
                    Last {formatDate(row.payments[0].receivedOn)}
                  </span>
                )}
              </div>
            ),
          },
          {
            key: "status",
            header: "Status",
            cell: (row) => (
              <div className="flex flex-col items-start gap-1">
                <StatusBadge tone={row.summary.tone}>
                  {row.summary.label}
                </StatusBadge>
                {row.summary.overpaid > 0 && (
                  <span className="text-xs text-warn">
                    Overpaid by {formatRm(row.summary.overpaid)}
                  </span>
                )}
              </div>
            ),
          },
          {
            key: "payments",
            header: "",
            cell: (row) => (
              <PaymentsDialog
                mofId={row.id}
                title={`${row.mofNo} · ${row.projectName}`}
                outstanding={row.summary.outstanding}
                payments={row.payments}
                invoices={row.invoices}
                canEnter={canEnter}
                today={today}
              />
            ),
          },
        ]}
      />
    </div>
  );
}
