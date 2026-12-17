import { identity, isPlaceholder } from "@/config/identity";
import { whatsappLink } from "@/config/whatsapp";

const row = "flex min-h-11 items-center";

/** Links appear only when real details exist, so a placeholder can never be dialled. */
export function ContactDetails() {
  const { phone, email, address } = identity;
  const whatsapp = whatsappLink();
  return (
    <address className="not-italic">
      <p className={row}>{isPlaceholder(phone) ? phone : <a className="text-link" href={`tel:${phone.replace(/[^\d+]/g, "")}`}>{phone}</a>}</p>
      {whatsapp && (
        <p className={row}>
          <a className="text-link" href={whatsapp} target="_blank" rel="noopener noreferrer">
            WhatsApp {phone}<span className="sr-only"> (opens WhatsApp)</span>
          </a>
        </p>
      )}
      <p className={row}>{isPlaceholder(email) ? email : <a className="text-link" href={`mailto:${email}`}>{email}</a>}</p>
      <p className={row}>{address}</p>
    </address>
  );
}
