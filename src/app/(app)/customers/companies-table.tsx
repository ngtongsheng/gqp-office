import { Building2, Pencil, Search } from "lucide-react";
import Link from "next/link";
import { DataTable, type DataTableColumn } from "@/components/app/data-table";
import { EmptyState } from "@/components/app/empty-state";
import { StatusBadge, type StatusTone } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { TeamMember } from "@/lib/auth/team-directory";
import { formatDate } from "@/lib/format/date";
import { cn } from "@/lib/utils";
import { loadCompanies } from "./company-data";
import {
  type CompanyFilters,
  type CompanyRow,
  filterCompanies,
} from "./company-rows";
import { type CompanyStatus, companyStatusLabel } from "./company-status";
import { DeleteCompanyButton } from "./delete-company-button";
import {
  AccountTypeLabel,
  CompanyType,
  CompanyTypeLabel,
  RatingLabel,
} from "./schemas";

const ALL = "all";

const statusTone: Record<CompanyStatus["kind"], StatusTone> = {
  none: "neutral",
  active: "good",
  quiet: "warn",
  no_visit: "bad",
};

/** Shares of a wide screen, so the spare room is not all left after the company name. */
const COLUMN_WIDTH: Record<string, string> = {
  company: "xl:w-[30%]",
  type: "xl:w-[22%]",
  salespeople: "xl:w-[18%]",
  people: "xl:w-[8%] xl:pr-8",
  status: "xl:w-[14%]",
};

const SHOWN_PEOPLE = 3;
const SHOWN_SALESPEOPLE = 2;

const peopleSummary = (row: CompanyRow) => {
  const names = row.people.slice(0, SHOWN_PEOPLE).map((person) => person.name);
  const more = row.people.length - SHOWN_PEOPLE;
  return more > 0 ? `${names.join(", ")} +${more}` : names.join(", ");
};

/** The "Companies" view: one row per company with its type, salespeople and last visit. */
export async function CompaniesTable({
  filters,
  salesPeople,
  canFilterByOwner,
  meId,
  canEdit,
  canDelete,
}: {
  filters: CompanyFilters;
  salesPeople: TeamMember[];
  /** Managers pick any salesperson; everyone else picks between all and their own. */
  canFilterByOwner: boolean;
  meId: string;
  canEdit: boolean;
  canDelete: boolean;
}) {
  const rows = filterCompanies(await loadCompanies(), filters);
  const peopleCount = rows.reduce((total, row) => total + row.people.length, 0);
  const isFiltered =
    filters.q !== "" ||
    filters.owner !== undefined ||
    filters.type !== undefined ||
    filters.status !== undefined;

  return (
    <>
      <form action="/customers" className="flex flex-wrap items-center gap-2">
        <Input
          name="q"
          type="search"
          aria-label="Search companies"
          placeholder="Search company or person"
          defaultValue={filters.q}
          className="w-full sm:w-64"
        />
        <Select name="owner" defaultValue={filters.owner ?? ALL}>
          <SelectTrigger aria-label="Salesperson" className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>
              {canFilterByOwner ? "Everyone" : "All companies"}
            </SelectItem>
            {canFilterByOwner ? (
              salesPeople.map((member) => (
                <SelectItem key={member.id} value={member.id}>
                  {member.name}
                </SelectItem>
              ))
            ) : (
              <SelectItem value={meId}>My companies</SelectItem>
            )}
          </SelectContent>
        </Select>
        <Select name="type" defaultValue={filters.type ?? ALL}>
          <SelectTrigger aria-label="Company type" className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All types</SelectItem>
            {CompanyType.options.map((type) => (
              <SelectItem key={type} value={type}>
                {CompanyTypeLabel[type]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select name="status" defaultValue={filters.status ?? ALL}>
          <SelectTrigger aria-label="Status" className="w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All status</SelectItem>
            <SelectItem value="quiet">Quiet 60+ days</SelectItem>
            <SelectItem value="inactive">No visit 90+ days</SelectItem>
          </SelectContent>
        </Select>
        <Button type="submit" variant="outline">
          <Search data-icon="inline-start" />
          Search
        </Button>
        {isFiltered && (
          <Button asChild variant="ghost">
            <a href="/customers">Clear</a>
          </Button>
        )}
      </form>
      <p className="text-sm text-muted-foreground">
        {rows.length} companies · {peopleCount} people
      </p>
      <DataTable
        rows={rows}
        getRowKey={(row) => row.id}
        empty={
          <EmptyState
            icon={Building2}
            title={isFiltered ? "No companies match" : "No companies yet"}
            description={
              isFiltered
                ? "Try a different search or clear the filters."
                : "Add the first customer to get started."
            }
          />
        }
        columns={(
          [
            {
              key: "company",
              header: "Company",
              cell: (row) => (
                <div className="flex flex-col">
                  <Link
                    href={`/customers?company=${row.id}`}
                    className="font-medium hover:underline"
                  >
                    {row.name}
                  </Link>
                  <span className="text-xs text-muted-foreground">
                    {peopleSummary(row)}
                  </span>
                </div>
              ),
            },
            {
              key: "type",
              header: "Type",
              cell: (row) => (
                <div className="flex flex-col">
                  <span>{CompanyTypeLabel[row.companyType]}</span>
                  <span className="text-xs text-muted-foreground">
                    {row.rating} · {RatingLabel[row.rating]}
                    {row.accountType &&
                      ` · ${AccountTypeLabel[row.accountType]}`}
                  </span>
                </div>
              ),
            },
            {
              key: "salespeople",
              header: "Salespeople",
              cell: (row) =>
                row.salespeople
                  .slice(0, SHOWN_SALESPEOPLE)
                  .map((person) => person.name)
                  .join(" + ") || "–",
            },
            {
              key: "people",
              header: "People",
              numeric: true,
              cell: (row) => row.people.length,
            },
            {
              key: "status",
              header: "Status",
              cell: (row) => (
                <div className="flex flex-col items-start gap-0.5">
                  <StatusBadge tone={statusTone[row.status.kind]}>
                    {companyStatusLabel(row.status)}
                  </StatusBadge>
                  {row.lastVisit && (
                    <span className="whitespace-nowrap text-muted-foreground">
                      Last visit {formatDate(row.lastVisit)}
                    </span>
                  )}
                </div>
              ),
            },
            {
              key: "actions",
              header: "",
              cell: (row) => (
                <div className="flex items-center justify-end">
                  {canEdit && (
                    <Button asChild size="icon-sm" variant="ghost">
                      <Link
                        href={`/customers?company=${row.id}`}
                        aria-label={`Edit ${row.name}`}
                        title="Edit"
                      >
                        <Pencil />
                      </Link>
                    </Button>
                  )}
                  {canDelete && (
                    <DeleteCompanyButton
                      companyId={row.id}
                      name={row.name}
                      iconOnly
                    />
                  )}
                </div>
              ),
            },
          ] satisfies DataTableColumn<CompanyRow>[]
        ).map((column) => ({
          ...column,
          className: cn("px-2 py-1 text-xs", COLUMN_WIDTH[column.key]),
        }))}
      />
    </>
  );
}
