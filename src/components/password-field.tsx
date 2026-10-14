"use client";
import { useState, useRef } from "react";
import { Eye, EyeOff } from "lucide-react";
export function PasswordField({
  name,
  label,
  login = false,
  invalid = false,
  id = name,
  feedbackId = "auth-feedback",
}: {
  name: string;
  label: string;
  login?: boolean;
  invalid?: boolean;
  id?: string;
  feedbackId?: string;
}) {
  const [visible, setVisible] = useState(false);
  const [value, setValue] = useState("");
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="password-field">
      <label htmlFor={id}>{label}</label>
      <div className="password-control">
        <input
          ref={input}
          className="password-input"
          id={id}
          name={name}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          type={visible ? "text" : "password"}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? feedbackId : undefined}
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
          aria-controls={id}
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => {
            setVisible((value) => !value);
            input.current?.focus({ preventScroll: true });
          }}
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
