import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AdminShell } from "@/components/admin/shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireAdmin } from "@/lib/admin/auth";
import {
  formatWhen,
  INTENT_LABELS,
  leadQuery,
  parseFilters,
  STATUSES,
  type Lead,
} from "@/lib/admin/leads";

const PAGE_SIZE = 25;
type Search = Promise<Record<string, string | string[] | undefined>>;

async function Enquiries({ searchParams }: { searchParams: Search }) {
  const { supabase, user } = await requireAdmin();
  const params = await searchParams;
  const filters = parseFilters(params);
  const page = Math.max(1, Number.parseInt(String(params.page ?? "1"), 10) || 1);

  const [list, fresh] = await Promise.all([
    leadQuery(supabase, filters).range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1),
    supabase.from("leads").select("id", { count: "exact", head: true }).eq("status", "new"),
  ]);

  const query = new URLSearchParams(Object.entries(filters).filter(([, v]) => v));
  const pageHref = (n: number) => `/admin?${new URLSearchParams([...query, ["page", String(n)]])}`;
  // A page past the end (for example after deleting) is empty or an error.
  if (page > 1 && !list.data?.length) redirect(pageHref(1));

  const leads = (list.data ?? []) as Lead[];
  const total = list.count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <AdminShell email={user.email}>
      <div className="a-head">
        <h1>Enquiries</h1>
        <p className="a-muted">
          {total} shown · {fresh.count ?? 0} new
        </p>
      </div>

      <form className="a-filters" action="/admin">
        <Input name="q" placeholder="Search name, email or phone" aria-label="Search" defaultValue={filters.q} />
        <select name="intent" className="a-select" aria-label="Type" defaultValue={filters.intent}>
          <option value="">All types</option>
          {Object.entries(INTENT_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <select name="status" className="a-select" aria-label="Status" defaultValue={filters.status}>
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <Button type="submit">Filter</Button>
        <a className="a-link" href={`/admin/export?${query}`}>
          Export CSV
        </a>
      </form>

      {list.error ? (
        <p className="a-error">Couldn’t load enquiries. Check the database setup in ADMIN.md.</p>
      ) : leads.length === 0 ? (
        <p className="a-card">No enquiries match.</p>
      ) : (
        <div className="a-table">
          <table>
            <thead>
              <tr>
                <th>Received (GMT)</th>
                <th>Name</th>
                <th>Type</th>
                <th>Contact</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {leads.map((l) => (
                <tr key={l.id}>
                  <td>{formatWhen(l.created_at)}</td>
                  <td>
                    <Link className="a-link" href={`/admin/leads/${l.id}`}>
                      {l.name}
                    </Link>
                  </td>
                  <td>
                    {INTENT_LABELS[l.intent]}
                    {l.enquiry ? <span className="a-muted"> · {l.enquiry}</span> : null}
                  </td>
                  <td>
                    {l.email}
                    {l.email && l.phone ? <br /> : null}
                    {l.phone}
                  </td>
                  <td>
                    <span className={`a-pill ${l.status}`}>{l.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 ? (
        <nav className="a-row" aria-label="Pages">
          {page > 1 ? <Link className="a-link" href={pageHref(page - 1)}>Newer</Link> : null}
          <span className="a-muted">
            Page {page} of {pages}
          </span>
          {page < pages ? <Link className="a-link" href={pageHref(page + 1)}>Older</Link> : null}
        </nav>
      ) : null}
    </AdminShell>
  );
}

export default function AdminPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<p className="a-main">Loading enquiries…</p>}>
      <Enquiries searchParams={searchParams} />
    </Suspense>
  );
}
