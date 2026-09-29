"use client";
import { Action } from "./action";
import { Plus } from "lucide-react";
import { useCreatePlanEntry } from "./create-plan-entry";
import { CREATE_PLAN_PATH } from "@/modules/auth/return-to";
export function CreatePlanCTA({
  label = "Crear un plan",
  variant = "primary",
}: {
  label?: string;
  variant?: "primary" | "text";
}) {
  const { open, pending } = useCreatePlanEntry();
  return (
    <Action type="button" variant={variant} className={variant === "primary" ? "create-plan-cta" : "create-plan-empty-entry"} disabled={pending} onClick={(event) => void open(CREATE_PLAN_PATH, event.currentTarget)} attention={variant === "primary" ? "create-plan" : undefined}>
      <Plus size={18} aria-hidden="true" />
      <span>{label}</span>
    </Action>
  );
}
