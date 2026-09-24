import { Action } from "./action";
import { Plus } from "lucide-react";
export function CreatePlanCTA({
  href = "/provider/experiences/new",
}: {
  href?: string;
}) {
  return (
    <Action className="create-plan-cta" href={href}>
      <Plus size={18} aria-hidden="true" />
      <span>Crear un plan</span>
    </Action>
  );
}
