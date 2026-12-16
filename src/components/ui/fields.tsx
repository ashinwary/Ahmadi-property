import { useId, type ComponentProps, type ReactNode } from "react";

type Shared = { label: string; help?: string; error?: string; optional?: boolean };

const control =
  "min-h-12 w-full rounded-control border bg-white px-4 py-2.5 text-charcoal placeholder:text-slate";
const border = (error?: string) => (error ? "border-error border-2" : "border-outline");

function Frame({ id, label, help, error, optional, children }: Shared & { id: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-medium text-navy">
        {label}
        {optional && <span className="font-normal text-slate"> (optional)</span>}
      </label>
      {help && <p id={`${id}-help`} className="text-small text-slate">{help}</p>}
      {children}
      {error && (
        <p id={`${id}-error`} className="flex items-start gap-2 text-small font-medium text-error">
          <AlertMark />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

const describedBy = (id: string, help?: string, error?: string) =>
  [help && `${id}-help`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;

export function TextField({ label, help, error, optional, className = "", ...props }: Shared & ComponentProps<"input">) {
  const id = useId();
  return (
    <Frame {...{ id, label, help, error, optional }}>
      <input id={id} aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, help, error)}
        className={`${control} ${border(error)} ${className}`} {...props} />
    </Frame>
  );
}

export function TextArea({ label, help, error, optional, className = "", ...props }: Shared & ComponentProps<"textarea">) {
  const id = useId();
  return (
    <Frame {...{ id, label, help, error, optional }}>
      <textarea id={id} rows={4} aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, help, error)}
        className={`${control} ${border(error)} ${className}`} {...props} />
    </Frame>
  );
}

export function SelectField({ label, help, error, optional, className = "", children, ...props }: Shared & ComponentProps<"select">) {
  const id = useId();
  return (
    <Frame {...{ id, label, help, error, optional }}>
      <select id={id} aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, help, error)}
        className={`${control} ${border(error)} ${className}`} {...props}>
        {children}
      </select>
    </Frame>
  );
}

/** Never pre-ticked: consent must be the visitor's own action. */
export function ConsentField({ children, ...props }: Omit<ComponentProps<"input">, "type" | "defaultChecked">) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2">
      <input type="checkbox" className="mt-0.5 size-6 shrink-0 accent-navy" {...props} />
      <span>{children}</span>
    </label>
  );
}

export function AlertMark() {
  return (
    <svg viewBox="0 0 20 20" className="mt-0.5 size-4 shrink-0" aria-hidden="true">
      <path d="M10 1.5 19 18H1Z" fill="currentColor" />
      <path d="M10 7v5M10 14v1.6" stroke="#fff" strokeWidth="1.8" />
    </svg>
  );
}
