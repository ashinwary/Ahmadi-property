"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { confirmNewsletter, leaveNewsletter, type LinkState } from "@/features/leads/actions";

const texts = {
  confirm: {
    button: "Confirm my subscription",
    done: { title: "You are subscribed", text: "Every newsletter has a link to unsubscribe in one step." },
    invalid: { title: "This link does not work", text: "It may be older than 7 days, or already replaced by a newer one. You can sign up again on the homepage." },
  },
  unsubscribe: {
    button: "Unsubscribe",
    done: { title: "You are unsubscribed", text: "No more newsletters will be sent to this address." },
    invalid: { title: "This link does not work", text: "Please use the link in your most recent email, or contact us and we will remove your address." },
  },
};

/** A button rather than an automatic change, so email scanners that open links change nothing. */
export function LinkAction({ kind, code }: { kind: "confirm" | "unsubscribe"; code: string }) {
  const [state, action, pending] = useActionState(kind === "confirm" ? confirmNewsletter : leaveNewsletter, { status: "idle" } as LinkState);
  const text = texts[kind];
  if (state.status === "done") return <Notice kind="success" title={text.done.title}>{text.done.text}</Notice>;
  return (
    <form action={action} className="flex flex-col gap-5">
      {state.status === "invalid" && <Notice kind="error" title={text.invalid.title}>{text.invalid.text}</Notice>}
      {state.status === "failed" && <Notice kind="error" title="Something went wrong">Nothing was changed. Please try again, or <Link href="/contact" className="underline">contact us</Link>.</Notice>}
      <input type="hidden" name="code" value={code} />
      <div><Button type="submit" disabled={pending}>{text.button}</Button></div>
    </form>
  );
}
