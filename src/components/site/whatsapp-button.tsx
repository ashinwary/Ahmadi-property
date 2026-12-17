import { buttonClasses, type Look } from "@/components/ui/button";
import { whatsappLink } from "@/config/whatsapp";

/** A speech bubble of our own drawing, so the button does not depend on another company's logo. */
function Bubble() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
      <path d="M10 2.75a7.25 7.25 0 0 0-6.28 10.87L2.75 17.25l3.75-.94A7.25 7.25 0 1 0 10 2.75Z" />
    </svg>
  );
}

/** Opens a WhatsApp chat with the agent. The first message is only a suggestion; the visitor can change it before sending. */
export function WhatsAppButton({ text, look = "outline", className = "" }: { text?: string; look?: Look; className?: string }) {
  const href = whatsappLink(text);
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={buttonClasses(look, className)}>
      <Bubble />
      Message on WhatsApp<span className="sr-only"> (opens WhatsApp)</span>
    </a>
  );
}
