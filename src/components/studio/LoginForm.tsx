"use client";

import { useActionState, useState } from "react";
import { login } from "@/app/dashboard/actions";
import { EyeIcon, EyeOffIcon } from "../Icons";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);
  const [visible, setVisible] = useState(false);
  return (
    <form action={action} className="login-form">
      <label className="field">
        <span className="field__label">Password</span>
        <span className="field__affix field__affix--end" data-invalid={state?.error ? true : undefined}>
          <input
            name="password"
            type={visible ? "text" : "password"}
            autoComplete="current-password"
            required
            autoFocus
            aria-invalid={state?.error ? true : undefined}
          />
          <button type="button" className="field__reveal" aria-label={visible ? "Hide password" : "Show password"} onClick={() => setVisible((v) => !v)}>
            {visible ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
          </button>
        </span>
        {state?.error && (
          <span className="field__error" role="alert">
            {state.error}
          </span>
        )}
      </label>
      <button type="submit" className="btn btn--primary" disabled={pending}>
        {pending ? "Opening…" : "Open my studio"}
      </button>
    </form>
  );
}
