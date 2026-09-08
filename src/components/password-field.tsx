"use client";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
export function PasswordField({
  name,
  label,
  login = false,
  invalid = false,
}: {
  name: string;
  label: string;
  login?: boolean;
  invalid?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="password-field">
      <label htmlFor={name}>{label}</label>
      <div className="password-control">
        <input
          className="password-input"
          id={name}
          name={name}
          type={visible ? "text" : "password"}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? "auth-feedback" : undefined}
          required
          minLength={login ? undefined : 8}
          maxLength={128}
          autoComplete={login ? "current-password" : "new-password"}
        />
        <button
          type="button"
          className="password-toggle"
          aria-label={`${visible ? "Ocultar" : "Mostrar"} ${label.toLowerCase()}`}
          aria-pressed={visible}
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOff size={20} /> : <Eye size={20} />}
        </button>
      </div>
      {!login && name === "password" && (
        <small>Usa al menos 8 caracteres.</small>
      )}
    </div>
  );
}
