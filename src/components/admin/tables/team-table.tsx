"use client";

import { Initials } from "@/components/admin/lead-bits";
import { MemberMenu } from "@/components/admin/team-controls";
import { columnsFor, DataTable } from "@/components/data-table/data-table";
import { Badge } from "@/components/ui/badge";
import { formatWhen } from "@/lib/admin/leads";
import { isAdminRole, roleLabel, ROLES, type Role } from "@/lib/admin/permissions";

export type TeamRow = {
  id: string;
  name: string;
  email: string;
  role: Role;
  lastSignIn: string;
  you: boolean;
  /** The viewer may change this account, and may hand out admin roles. */
  manage: boolean;
  top: boolean;
};

const column = columnsFor<TeamRow>();

const columns = column.columns([
  column.accessor((m) => `${m.name || m.email} ${m.email}`, {
    id: "person",
    header: "Person",
    sortFn: "alphanumeric",
    cell: ({ row: { original: m } }) => (
      <span className="flex items-center gap-3">
        <Initials name={m.name || m.email} className="hidden sm:flex" />
        <span className="min-w-0">
          <span className="block max-w-40 truncate font-medium sm:max-w-72">
            {m.name || m.email}
            {m.you ? " (you)" : ""}
          </span>
          <span className="block max-w-40 truncate text-xs text-muted-foreground sm:max-w-72">{m.email}</span>
        </span>
      </span>
    ),
  }),
  // Sorted by seniority, searchable by name.
  column.accessor((m) => `${ROLES.indexOf(m.role) + 10} ${roleLabel(m.role)}`, {
    id: "role",
    header: "Role",
    sortFn: "basic",
    cell: ({ row: { original: m } }) => (
      <Badge variant={isAdminRole(m.role) ? "default" : "secondary"}>{roleLabel(m.role)}</Badge>
    ),
  }),
  column.accessor("lastSignIn", {
    header: "Last signed in (GMT)",
    sortFn: "basic",
    sortDescFirst: true,
    enableGlobalFilter: false,
    meta: { className: "hidden md:table-cell" },
    cell: (c) => (c.getValue() ? formatWhen(c.getValue()) : "Never"),
  }),
  column.display({
    id: "manage",
    header: () => <span className="sr-only">Manage</span>,
    meta: { className: "text-right" },
    cell: ({ row: { original: m } }) => (m.manage ? <MemberMenu id={m.id} email={m.email} role={m.role} top={m.top} /> : null),
  }),
]);

export function TeamTable({ rows }: { rows: TeamRow[] }) {
  return (
    <DataTable
      columns={columns}
      data={rows}
      getRowId={(m) => m.id}
      search="Search people"
      pageSize={15}
      initialSorting={[{ id: "role", desc: false }]}
      empty="No one yet."
    />
  );
}
