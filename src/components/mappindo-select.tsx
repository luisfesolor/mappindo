"use client";

import * as Select from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";
import { useId } from "react";

export type MappindoOption = { value: string; label: string; disabled?: boolean };
type Props = {
  label: string;
  options: readonly MappindoOption[];
  name?: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  error?: string;
  className?: string;
  portalContainer?: HTMLElement | null;
};

export function MappindoSelect({ label, options, name, value, defaultValue, onValueChange, placeholder = "Selecciona una opción", disabled, required, error, className = "", portalContainer }: Props) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className={`mappindo-select-field ${className}`.trim()}>
      <label htmlFor={id}>{label}</label>
      <Select.Root name={name} value={value} defaultValue={defaultValue} onValueChange={onValueChange} disabled={disabled} required={required}>
        <Select.Trigger id={id} className="mappindo-select-trigger" aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined}>
          <Select.Value placeholder={placeholder} />
          <Select.Icon><ChevronDown size={18} aria-hidden="true" /></Select.Icon>
        </Select.Trigger>
        <Select.Portal container={portalContainer ?? undefined}>
          <Select.Content className="mappindo-select-content" position="popper" sideOffset={6} align="start" collisionPadding={12}>
            <Select.Viewport className="mappindo-select-viewport">
              {options.map((option) => (
                <Select.Item key={option.value} value={option.value} disabled={option.disabled} className="mappindo-select-item">
                  <Select.ItemText>{option.label}</Select.ItemText>
                  <Select.ItemIndicator><Check size={16} aria-hidden="true" /></Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
      {error && <span id={errorId} className="mappindo-select-error">{error}</span>}
    </div>
  );
}
