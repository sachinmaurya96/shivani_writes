"use client";

import { useState } from "react";
import { subscribe } from "@/lib/api";
import { isValidEmail } from "@/lib/format";
import { bus, scatterPetals } from "./garden/bus";

type Status = "idle" | "sending" | "done" | "error";

export function SubscribeForm() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isValidEmail(email)) {
      setStatus("error");
      setError("Enter an email address like name@example.com.");
      return;
    }
    setStatus("sending");
    const res = await subscribe(email);
    if (res.ok) {
      setStatus("done");
      bus.gust += 1.5;
      scatterPetals(0, -0.2);
      scatterPetals(-0.4, 0);
      scatterPetals(0.4, 0.1);
    } else {
      setStatus("error");
      setError(res.error ?? "Couldn't subscribe you. Try again.");
    }
  }

  if (status === "done") {
    return (
      <p className="form-success" role="status">
        You're subscribed. Check your inbox to confirm.
      </p>
    );
  }

  return (
    <form className="subscribe" onSubmit={onSubmit} noValidate>
      <label className="field">
        <span className="sr-only">Email address</span>
        <input
          type="email"
          name="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          aria-invalid={status === "error"}
          aria-describedby={status === "error" ? "subscribe-error" : undefined}
          onChange={(e) => {
            setEmail(e.target.value);
            if (status === "error") setStatus("idle");
          }}
        />
      </label>
      <button className="btn btn--primary" type="submit" disabled={status === "sending"}>
        {status === "sending" ? "Subscribing…" : "Subscribe"}
      </button>
      {status === "error" && (
        <p className="form-error" id="subscribe-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
