"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ConsentField, TextArea, TextField } from "@/components/ui/fields";
import { marketingConsent } from "@/features/leads/wording";
import { identity, isPlaceholder } from "@/config/identity";
import type { PublicProperty } from "@/features/properties/types";
import type { ProposedAction } from "@/features/ai/tools";
import { contactConsent, contactMethods, MESSAGE_MOST, welcome, type ContactMethod } from "@/features/ai/wording";
import { formatPrice } from "@/lib/format";
import { askEvent, type AskDetail } from "./ask-button";

/**
 * Ahmadi AI's chat panel. It never opens by itself: a small invitation appears a few seconds after a visitor
 * arrives, once per browser session, and can be dismissed. The greeting and its six choices are fixed text from
 * the website, not written by the AI. The browser sends only each new message; the conversation lives on the
 * server. Listing cards come from database results, never from the AI's text.
 */

const TEASER_DELAY_MS = 6000;
const teaserKey = "ahmadi-ai-invitation-dismissed";

type Item = { role: "user" | "assistant"; text: string; homes?: PublicProperty[]; actions?: ProposedAction[]; note?: string };
type Stage = "checking" | "off" | "notice" | "chat";

const problems: Record<string, string> = {
  refused: "Ahmadi AI can't help with that request. You can ask something else, or contact the agent directly.",
  cut_off: "The reply could not be completed. Please try again, or use the contact page.",
  failed: "The reply could not be completed. Please try again, or use the contact page.",
  stopped: "Stopped. This reply was not saved.",
  slow_down: "You're sending messages quickly. Wait a minute, then try again.",
  daily_limit: "You've reached today's message limit. You can still reach the agent through the contact page.",
  budget_reached: "Ahmadi AI isn't available right now. You can reach the agent through the contact page.",
  unavailable: "Ahmadi AI isn't available right now. You can reach the agent through the contact page.",
  conversation_full: "This conversation has reached its message limit. Start again to continue.",
  busy: "The previous reply is still being written. Wait a moment, then try again.",
  too_many_conversations: "You've started several conversations in the last hour. Please try again later.",
  not_found: "This conversation has ended. Start a new one to continue.",
};
const tryAgain = "The reply could not be completed. Please try again, or use the contact page.";
const problemText = (code: string): string => problems[code] ?? tryAgain;

const send = (path: string, method: string, body?: unknown, signal?: AbortSignal) =>
  fetch(path, { method, signal, headers: body === undefined ? undefined : { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });

export function Advisor() {
  const [stage, setStage] = useState<Stage>("checking");
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Item[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [alert, setAlert] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [count, setCount] = useState({ used: 0, limit: 40 });
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [teaser, setTeaser] = useState(false);
  const stopper = useRef<AbortController | null>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null); // where focus returns on closing, if not the chat button
  const heading = useRef<HTMLHeadingElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const titleId = useId();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the answer of our own /api/advisor route
  function show(status: any) {
    if (!status.available) return setStage("off");
      setCount({ used: status.conversation?.messageCount ?? 0, limit: status.limit });
      if (!status.conversation) return setStage("notice");
      const homes = new Map<string, PublicProperty>((status.homes as PublicProperty[]).map((home) => [home.slug, home]));
      const restored: Item[] = status.conversation.messages.map((message: { role: Item["role"]; text: string; slugs: string[] }) => ({
        role: message.role, text: message.text, homes: message.slugs.flatMap((slug) => homes.get(slug) ?? []),
      }));
      if (status.conversation.actions.length) restored.push({ role: "assistant", text: "", actions: status.conversation.actions });
    setItems(restored);
    setStage("chat");
  }

  useEffect(() => {
    const stop = new AbortController();
    fetch("/api/advisor", { cache: "no-store", signal: stop.signal })
      .then((response) => response.json())
      .then(show)
      .catch(() => { if (!stop.signal.aborted) setStage("off"); });
    return () => stop.abort();
  }, []);
  useEffect(() => { if (open) (stage === "chat" ? input.current : heading.current)?.focus(); }, [open, stage]);
  // The invitation: once per browser session, only while the chat is available and closed.
  useEffect(() => {
    if (stage === "checking" || stage === "off" || open) return;
    let dismissed = false;
    try { dismissed = sessionStorage.getItem(teaserKey) === "1"; } catch { /* storage blocked: show it, it can still be dismissed */ }
    if (dismissed) return;
    const timer = setTimeout(() => setTeaser(true), TEASER_DELAY_MS);
    return () => clearTimeout(timer);
  }, [stage, open]);
  // An example question pressed elsewhere on the page: open the chat with it typed in, ready to send or change.
  useEffect(() => {
    const ask = (event: Event) => {
      const { question, opener: from } = (event as CustomEvent<AskDetail>).detail;
      opener.current = from;
      setDraft(question);
      setTeaser(false);
      try { sessionStorage.setItem(teaserKey, "1"); } catch { /* nothing to remember it in */ }
      setOpen(true);
    };
    window.addEventListener(askEvent, ask);
    return () => window.removeEventListener(askEvent, ask);
  }, []);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [items]);

  function dismissTeaser() {
    setTeaser(false);
    try { sessionStorage.setItem(teaserKey, "1"); } catch { /* nothing to remember it in */ }
  }

  function openChat() {
    dismissTeaser();
    setOpen(true);
  }

  function close() {
    setOpen(false);
    setConfirmingDelete(false);
    requestAnimationFrame(() => { (opener.current ?? launcher.current)?.focus(); opener.current = null; });
  }

  /** Starts a conversation. The visitor has seen the notice above the message box and chosen to send something. */
  async function start() {
    setAlert(null);
    const response = await send("/api/advisor", "POST", { acceptNotice: true }).catch(() => null);
    if (!response?.ok) {
      setAlert(problemText((await response?.json().catch(() => ({})))?.error ?? "unavailable"));
      return false;
    }
    setItems([]);
    setCount((now) => ({ ...now, used: 0 }));
    setStage("chat");
    return true;
  }

  async function remove(thenStart: boolean) {
    stopper.current?.abort();
    setResetting(true);
    try {
      await send("/api/advisor", "DELETE");
      setItems([]);
      setConfirmingDelete(false);
      setAnnouncement(thenStart ? "Started a new conversation." : "Conversation deleted.");
      setStage("notice");
      if (thenStart) requestAnimationFrame(() => input.current?.focus());
    } finally {
      setResetting(false);
    }
  }

  async function ask(event?: FormEvent, chosen?: string) {
    event?.preventDefault();
    const text = (chosen ?? draft).trim();
    if (!text || busy || resetting) return;
    setAlert(null);
    setBusy(true);
    if (stage === "notice" && !(await start())) { setBusy(false); return; }
    if (!chosen) setDraft("");
    setItems((now) => [...now, { role: "user", text }, { role: "assistant", text: "" }]);
    const update = (change: (last: Item) => Item) => setItems((now) => (now.length ? [...now.slice(0, -1), change(now[now.length - 1]!)] : now));
    const controller = new AbortController();
    stopper.current = controller;
    let reply = "";
    try {
      const response = await send("/api/advisor/messages", "POST", { text }, controller.signal);
      if (!response.ok || !response.body) {
        const code = (await response.json().catch(() => ({}))).error ?? "failed";
        update((last) => ({ ...last, note: problemText(code) }));
        if (code === "not_found") setStage("notice");
        setAnnouncement(problemText(code));
        return;
      }
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines.filter(Boolean)) {
          const event = JSON.parse(line);
          if (event.type === "text") { reply += event.text; update((last) => ({ ...last, text: last.text + event.text })); }
          else if (event.type === "cards") update((last) => ({ ...last, homes: event.homes }));
          else if (event.type === "action") update((last) => ({ ...last, actions: [...(last.actions ?? []), event.action] }));
          else if (event.type === "done") { setCount({ used: event.messageCount, limit: event.limit }); setAnnouncement(`Ahmadi AI replied: ${reply}`); }
          else if (event.type === "problem") { update((last) => ({ ...last, note: problemText(event.problem) })); setAnnouncement(problemText(event.problem)); }
        }
      }
    } catch {
      update((last) => ({ ...last, note: problemText(controller.signal.aborted ? "stopped" : "failed") }));
      setAnnouncement(problemText(controller.signal.aborted ? "stopped" : "failed"));
    } finally {
      stopper.current = null;
      setBusy(false);
      requestAnimationFrame(() => input.current?.focus());
    }
  }

  if (stage === "checking" || stage === "off") return null;

  const brokerage = isPlaceholder(identity.brokerageName) ? null : identity.brokerageName;
  const full = count.used >= count.limit;

  return (
    <>
      {!open && teaser && (
        <div id="ahmadi-ai-invitation" aria-live="polite" className="fixed right-4 bottom-20 z-40 w-[min(20rem,calc(100vw-2rem))] border border-mist bg-white shadow-float motion-safe:animate-[fade-in_200ms_ease-out] sm:right-6 sm:bottom-24">
          <div className="flex items-start gap-2 py-2 pr-1 pl-4">
            <button type="button" onClick={openChat} className="flex-1 py-2 text-left text-navy hover:underline">
              <span className="font-medium">{welcome.teaser}</span>
            </button>
            <button type="button" onClick={dismissTeaser} aria-label="Dismiss the Ahmadi AI invitation"
              className="inline-flex size-11 shrink-0 items-center justify-center text-slate hover:text-navy">
              <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4" stroke="currentColor" strokeWidth="1.5"><path d="M5 5l10 10M15 5L5 15" /></svg>
            </button>
          </div>
        </div>
      )}
      {!open && (
        <button ref={launcher} type="button" onClick={openChat} aria-haspopup="dialog"
          className="fixed right-4 bottom-4 z-40 inline-flex min-h-12 items-center gap-2.5 rounded-control border border-navy bg-navy px-5 py-3 font-medium text-ivory shadow-float hover:bg-navy-raised sm:right-6 sm:bottom-6">
          <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5 text-gold" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M3 4.5h14v9H8l-4 3v-3H3z" strokeLinejoin="round" />
          </svg>
          Ask Ahmadi AI
        </button>
      )}
      {open && (
        <section role="dialog" aria-modal="false" aria-labelledby={titleId}
          onKeyDown={(event) => { if (event.key === "Escape") close(); }}
          className="fixed inset-0 z-50 flex flex-col bg-ivory text-charcoal sm:inset-y-0 sm:right-0 sm:left-auto sm:w-[27rem] sm:border-l sm:border-mist sm:shadow-float">
          <div className="flex items-start justify-between gap-4 bg-navy px-5 py-4 text-ivory">
            <div>
              <h2 ref={heading} id={titleId} tabIndex={-1} className="font-serif text-h3 text-ivory outline-none">{welcome.name}</h2>
              <p className="font-medium text-gold">{welcome.tagline}</p>
              <p className="text-small text-mist">An AI assistant{brokerage ? ` for ${brokerage}` : ""}, not a person.</p>
            </div>
            <button type="button" onClick={close} className="-mr-2 inline-flex size-12 items-center justify-center text-ivory hover:text-gold" aria-label="Close Ahmadi AI">
              <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5" stroke="currentColor" strokeWidth="1.5"><path d="M5 5l10 10M15 5L5 15" /></svg>
            </button>
          </div>

          <div role="log" aria-label="Conversation" aria-busy={busy} tabIndex={0} className="flex flex-1 flex-col gap-5 overflow-y-auto px-5 py-5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-navy">
            <div className="flex flex-col gap-3 border-l-2 border-gold pl-4">
              <p className="sr-only">Ahmadi AI said:</p>
              <p>{welcome.greeting}</p>
            </div>
            {items.length === 0 && (
              <ul aria-label="Choose a topic, or type your own question below" className="flex flex-col gap-2">
                {welcome.options.map((option) => (
                  <li key={option}>
                    <button type="button" onClick={() => ask(undefined, option)} disabled={busy || resetting}
                      className="w-full rounded-control border border-navy bg-white px-4 py-2.5 text-left text-navy hover:bg-navy hover:text-ivory disabled:cursor-not-allowed disabled:opacity-60">
                      {option}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {items.map((item, index) => <Message key={index} item={item} />)}
            {busy && items[items.length - 1]?.text === "" && <Typing />}
            <div ref={end} />
          </div>
          <p className="sr-only" aria-live="polite">{announcement}</p>
          <div className="border-t border-mist px-5 py-4">
            {stage === "notice" && (
              <div className="mb-3 text-small text-slate">
                <p>
                  Ahmadi AI is an AI assistant, not a person or a licensed professional, and can make mistakes. It does not value homes or
                  give legal, mortgage or financial advice. Messages are kept for 30 days and processed by Anthropic, our AI provider,
                  possibly outside Canada. Please don&apos;t share sensitive information. By choosing a topic or sending a message, you
                  agree to this. <Link href="/privacy" className="font-medium text-navy underline">Privacy policy</Link>
                </p>
                <p className="mt-1">Prefer a person? <Link href="/contact" className="underline">Use the contact page</Link>.</p>
              </div>
            )}
            {alert && <p role="alert" className="mb-3 font-medium text-error">{alert}</p>}
            {confirmingDelete ? (
              <div role="group" aria-label="Delete this conversation" className="flex flex-col gap-3">
                <p className="font-medium text-navy">Delete this conversation? This can&apos;t be undone. A request you already confirmed stays with the agent.</p>
                <div className="flex gap-3">
                  <Button onClick={() => remove(false)}>Delete</Button>
                  <Button look="outline" onClick={() => setConfirmingDelete(false)}>Keep it</Button>
                </div>
              </div>
            ) : (
              <form onSubmit={ask} className="flex flex-col gap-3">
                <label className="sr-only" htmlFor={`${titleId}-message`}>Message to Ahmadi AI</label>
                <textarea ref={input} id={`${titleId}-message`} value={draft} maxLength={MESSAGE_MOST} rows={2} disabled={full || resetting}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }}
                  placeholder={full ? "Message limit reached" : "Type your question"}
                  className="w-full resize-none rounded-control border border-outline bg-white px-4 py-2.5 text-charcoal placeholder:text-slate" />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  {stage === "chat" ? (
                    <div className="flex gap-4 text-small">
                      <button type="button" onClick={() => remove(true)} className="min-h-12 text-navy underline">Start again</button>
                      <button type="button" onClick={() => setConfirmingDelete(true)} className="min-h-12 text-navy underline">Delete conversation</button>
                    </div>
                  ) : <span />}
                  {busy
                    ? <Button look="outline" onClick={() => stopper.current?.abort()}>Stop reply</Button>
                    : <Button type="submit" disabled={full || resetting || !draft.trim()}>Send</Button>}
                </div>
                <p className="text-small text-slate">{full ? "This conversation has reached its message limit. Start again to continue." : "Enter sends. Shift and Enter starts a new line."}</p>
              </form>
            )}
          </div>
        </section>
      )}
    </>
  );
}

/** Three dots while the reply is being written. They stay still for visitors who prefer less motion. */
function Typing() {
  return (
    <div className="flex items-center gap-1.5 pl-4" role="status">
      <span className="sr-only">Ahmadi AI is writing…</span>
      {[0, 150, 300].map((delay) => (
        <span key={delay} aria-hidden="true" style={{ animationDelay: `${delay}ms` }} className="size-2 rounded-full bg-slate motion-safe:animate-bounce" />
      ))}
    </div>
  );
}

function Message({ item }: { item: Item }) {
  if (item.role === "user") {
    return (
      <div className="ml-10 self-end rounded-control bg-grey px-4 py-3">
        <p className="sr-only">You said:</p>
        <p className="whitespace-pre-wrap wrap-break-word">{item.text}</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      {item.text && (
        <div className="flex flex-col gap-3 border-l-2 border-gold pl-4">
          <p className="sr-only">Ahmadi AI said:</p>
          <Prose text={item.text} />
        </div>
      )}
      {item.homes && item.homes.length > 0 && (
        <ul aria-label="Homes found" className="flex flex-col gap-3">
          {item.homes.map((home) => <li key={home.slug}><HomeCard home={home} /></li>)}
        </ul>
      )}
      {item.actions?.map((action) => <ActionForm key={action.id} action={action} />)}
      {item.note && <p className="text-small font-medium text-error">{item.note}</p>}
    </div>
  );
}

/** A small, safe subset of formatting: paragraphs, bullet lists and bold. React escapes everything else. */
function Prose({ text }: { text: string }) {
  const bold = (line: string): ReactNode[] => line.split(/\*\*(.+?)\*\*/g).map((part, index) => (index % 2 ? <strong key={index}>{part}</strong> : part));
  return text.split(/\n{2,}/).map((block, index) => {
    const lines = block.split("\n").filter((line) => line.trim());
    if (lines.length && lines.every((line) => /^\s*[-*•]\s+/.test(line))) {
      return <ul key={index} className="flex list-disc flex-col gap-1 pl-5">{lines.map((line, at) => <li key={at}>{bold(line.replace(/^\s*[-*•]\s+/, ""))}</li>)}</ul>;
    }
    return <p key={index} className="whitespace-pre-wrap wrap-break-word">{bold(block.replace(/^#+\s*/gm, ""))}</p>;
  });
}

function HomeCard({ home }: { home: PublicProperty }) {
  const facts = [home.bedrooms !== null && `${home.bedrooms} bed`, home.bathrooms !== null && `${home.bathrooms} bath`].filter(Boolean).join(", ");
  return (
    <article className="border border-mist bg-white px-4 py-3">
      {home.isDemo && <p className="text-small font-medium text-bronze">Demonstration property, not for sale</p>}
      <h3 className="font-serif text-lead leading-snug text-navy">
        <Link href={`/properties/${home.slug}`} className="hover:underline">{home.title}</Link>
      </h3>
      <p className="font-semibold tabular-nums text-navy">{home.price === null ? "Price not shown" : formatPrice(home.price)}</p>
      <p className="text-small text-slate">{[home.place, facts].filter(Boolean).join(". ")}</p>
      <p className="text-small text-slate">Listing brokerage: {home.listingBrokerage}</p>
    </article>
  );
}

/** The confirmation step. Only this form, pressed by the visitor, saves a request. */
function ActionForm({ action }: { action: ProposedAction }) {
  const { draft } = action;
  const viewing = draft.kind === "request_viewing";
  const [state, setState] = useState<"open" | "sending" | "received" | "dismissed" | "gone">("open");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [newsletter, setNewsletter] = useState<string | null>(null);
  const [method, setMethod] = useState<ContactMethod>("email");
  const callback = draft.kind === "save_lead" && draft.callback === true;
  const titleId = useId();

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (name: string) => String(data.get(name) ?? "");
    setState("sending");
    setProblem(null);
    const response = await send(`/api/advisor/actions/${action.id}`, "POST", {
      fullName: value("fullName"), email: value("email"), phone: value("phone"), preferredContact: method, message: value("message"), preferredTimes: value("preferredTimes"), marketing: data.get("marketing") === "on",
    }).catch(() => null);
    const body = await response?.json().catch(() => ({}));
    if (response?.ok) { setNewsletter(body?.newsletter ?? null); return setState("received"); }
    if (response?.status === 422) { setErrors(body.fields ?? {}); setState("open"); return; }
    if (response?.status === 410 || response?.status === 409) {
      setState("gone");
      setProblem(body?.error === "listing_unavailable" ? "This home is no longer available, so the request was not sent." : "This form has expired. Ask Ahmadi AI to prepare it again.");
      return;
    }
    setState("open");
    setProblem("The request could not be sent. Please try again, or use the contact page.");
  }

  if (state === "received") {
    return (
      <div role="status" className="border-l-2 border-success bg-white px-4 py-3">
        <p className="font-medium text-navy">{callback ? "Your callback request was received." : "Your request was received."}</p>
        <p className="text-small">
          {viewing ? `The agent will contact you by ${contactMethods[method].toLowerCase()} to arrange a time. Nothing is booked until then.`
            : callback ? `The agent will contact you by ${contactMethods[method].toLowerCase()}. This is a request for a call back, not a confirmed appointment.`
            : `The agent will contact you about it by ${contactMethods[method].toLowerCase()}.`}
        </p>
        {newsletter && <p className="mt-2 text-small">{newsletter === "check_email" ? "For the newsletter, open the confirmation link we emailed you." : "You were not subscribed to the newsletter this time. You can sign up from the homepage."}</p>}
      </div>
    );
  }
  if (state === "dismissed") return <p className="text-small text-slate">Request form closed. Nothing was sent.</p>;
  if (state === "gone") return <p role="alert" className="text-small font-medium text-error">{problem}</p>;

  return (
    <form onSubmit={confirm} aria-labelledby={titleId} noValidate className="flex flex-col gap-4 border border-navy bg-white px-4 py-4">
      <div>
        <h3 id={titleId} className="font-serif text-lead text-navy">{viewing ? "Request a viewing" : callback ? "Ask the agent to call you back" : "Ask the agent to contact you"}</h3>
        <p className="text-small text-slate">Check the details and press Confirm. Nothing is sent until you do{viewing ? ", and a viewing is arranged only when the agent confirms a time with you" : ""}.</p>
      </div>
      {viewing && <p className="font-medium text-navy">{draft.listingTitle}, {draft.place}</p>}
      <TextField label="Full name" name="fullName" autoComplete="name" maxLength={120} required defaultValue={draft.contact.fullName} error={errors.fullName} />
      <TextField label="Email" name="email" type="email" autoComplete="email" maxLength={254} required defaultValue={draft.contact.email} error={errors.email} />
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 font-medium text-navy">How should the agent contact you?</legend>
        <div className="flex flex-wrap gap-x-5 gap-y-1">
          {(Object.keys(contactMethods) as ContactMethod[]).map((key) => (
            <label key={key} className="inline-flex min-h-11 items-center gap-2">
              <input type="radio" name="preferredContact" value={key} checked={method === key} onChange={() => setMethod(key)} className="size-5 accent-navy" />
              {contactMethods[key]}
            </label>
          ))}
        </div>
      </fieldset>
      <TextField label="Phone" name="phone" type="tel" autoComplete="tel" maxLength={30} optional={method === "email"} required={method !== "email"} defaultValue={draft.contact.phone} error={errors.phone} />
      {viewing
        ? <TextField label="Days and times that suit you" name="preferredTimes" maxLength={300} optional defaultValue={draft.preferredTimes} error={errors.preferredTimes} />
        : <TextArea label="Message for the agent" name="message" rows={4} maxLength={4000} optional defaultValue={draft.summary} error={errors.message} />}
      <ConsentField name="marketing">{marketingConsent.wording} (optional)</ConsentField>
      <p className="text-small text-slate">{contactConsent.wording}</p>
      {problem && <p role="alert" className="text-small font-medium text-error">{problem}</p>}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Confirm"}</Button>
        <Button look="outline" onClick={() => { setState("dismissed"); void send(`/api/advisor/actions/${action.id}`, "DELETE"); }}>Not now</Button>
      </div>
    </form>
  );
}
