import type { Role } from "@/lib/api/types";

const labels: Record<Role, string> = {
  admin: "ADMIN",
  manager: "MANAGER",
};

const variantClasses: Record<Role, string> = {
  admin: "border-steel bg-steel text-white",
  manager: "border-mist bg-mist text-ink",
};

export function RoleBadge({ role }: { role: Role }) {
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium tracking-[0.08em] ${variantClasses[role]}`}
    >
      {labels[role]}
    </span>
  );
}
