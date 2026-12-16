import { identity } from "@/config/identity";
import { isClientPreview } from "@/config/stage";
import { whatsappLink } from "@/config/whatsapp";

/** On a shared preview, says plainly what it is and that the forms do not send anything yet. */
export function PreviewNotice() {
  if (!isClientPreview) return null;
  const whatsapp = whatsappLink();
  return (
    <p className="bg-gold px-5 py-2 text-center text-small font-medium text-navy">
      Preview for review. Forms are not connected yet, so please call{" "}
      <a className="underline" href={`tel:${identity.phone.replace(/[^\d+]/g, "")}`}>{identity.phone}</a>
      {whatsapp && <>, <a className="underline" href={whatsapp} target="_blank" rel="noopener noreferrer">message on WhatsApp</a>,</>} or email{" "}
      <a className="underline" href={`mailto:${identity.email}`}>{identity.email}</a>.
    </p>
  );
}
