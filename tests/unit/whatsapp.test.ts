import { describe, expect, test } from "vitest";
import { whatsappLink } from "@/config/whatsapp";

describe("WhatsApp click-to-chat links", () => {
  test("use the agent's number in international form, digits only", () => {
    expect(whatsappLink()).toBe("https://wa.me/14164710680");
  });

  test("carry a suggested first message, safely encoded", () => {
    const link = whatsappLink(`Hi, I'd like to ask about "12 Main St" & more?`)!;
    expect(link.startsWith("https://wa.me/14164710680?text=")).toBe(true);
    expect(new URL(link).searchParams.get("text")).toBe(`Hi, I'd like to ask about "12 Main St" & more?`);
  });
});
