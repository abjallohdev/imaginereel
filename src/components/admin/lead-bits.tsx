import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import type { Status } from "@/lib/admin/leads";

const STATUS_STYLE: Record<Status, string> = {
  new: "bg-amber-100 text-amber-900",
  contacted: "bg-sky-100 text-sky-900",
  closed: "bg-emerald-100 text-emerald-900",
};

export function StatusBadge({ status }: { status: Status }) {
  return (
    <Badge variant="secondary" className={`capitalize ${STATUS_STYLE[status]}`}>
      {status}
    </Badge>
  );
}

export function Initials({ name, className }: { name: string; className?: string }) {
  const letters = name
    .split(/\s+/)
    .map((w) => w.match(/\p{L}|\p{N}/u)?.[0] ?? "")
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <Avatar className={className}>
      <AvatarFallback className="text-xs font-medium">{letters || "?"}</AvatarFallback>
    </Avatar>
  );
}
