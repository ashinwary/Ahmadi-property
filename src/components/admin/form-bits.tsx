"use client";

import { useFormStatus } from "react-dom";
import { useId, type ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import { AlertMark } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import type { ActionResult } from "@/features/admin/session";

/** A submit button that says what is happening and cannot be pressed twice. */
export function Submit({ children, busy, look, className, ...props }: ComponentProps<typeof Button> & { busy: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" look={look} className={className} disabled={pending} aria-disabled={pending} {...props}>
      {pending ? busy : children}
    </Button>
  );
}

export function Outcome({ result }: { result: ActionResult }) {
  if (result?.error) return <Notice kind="error" title={result.error} />;
  if (result?.done) return <Notice kind="success" title={result.done} />;
  return null;
}

export function CheckField({ label, help, error, ...props }: Omit<ComponentProps<"input">, "type"> & { label: string; help?: string; error?: string }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="flex min-h-11 cursor-pointer items-start gap-3 py-1">
        <input id={id} type="checkbox" className="mt-0.5 size-6 shrink-0 accent-navy" aria-invalid={error ? true : undefined}
          aria-describedby={[help && `${id}-help`, error && `${id}-error`].filter(Boolean).join(" ") || undefined} {...props} />
        <span className="font-medium text-navy">{label}</span>
      </label>
      {help && <p id={`${id}-help`} className="pl-9 text-small text-slate">{help}</p>}
      {error && <p id={`${id}-error`} className="flex items-start gap-2 pl-9 text-small font-medium text-error"><AlertMark /><span>{error}</span></p>}
    </div>
  );
}
