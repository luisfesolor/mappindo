import Link from "next/link";
import { Plus } from "lucide-react";
export function CreatePlanCTA({
  href = "/provider/experiences/new",
}: {
  href?: string;
}) {
  return (
    <Link className="button create-plan-cta primary-action" href={href}>
      <Plus size={18} aria-hidden="true" />
      <span>Crear un plan</span>
    </Link>
  );
}
