import type { Role } from "@/lib/api/types";

const labels: Record<Role, string> = {
  admin: "Admin",
  manager: "Manager",
};

const variantClasses: Record<Role, string> = {
  admin: "border-steel/30 bg-steel/10 text-steel",
  manager: "border-border bg-surface-raised text-slate",
};

export function RoleBadge({ role }: { role: Role }) {
  return (
    <span
      className={`inline-flex items-center rounded-sm border px-1.5 py-0.5 text-[11px] font-medium ${variantClasses[role]}`}
    >
      {labels[role]}
    </span>
  );
}
