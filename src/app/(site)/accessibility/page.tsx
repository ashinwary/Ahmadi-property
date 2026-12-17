import type { Metadata } from "next";
import { PolicyPage, Section } from "@/components/site/policy-page";
import { identity } from "@/config/identity";

export const metadata: Metadata = {
  title: "Accessibility",
  description: "How this website is built to be usable by everyone, what is still being worked on, and how to ask for help or another format.",
  alternates: { canonical: "/accessibility" },
};

export default function AccessibilityPage() {
  return (
    <PolicyPage title="Accessibility" intro="This website should work for everyone, including people who use a keyboard, a screen reader, magnification or voice control.">
      <Section title="What we aim for">
        <p>
          The Web Content Accessibility Guidelines (WCAG) 2.2, level AA, the standard Ontario&apos;s accessibility rules
          build on. This is a goal we test against, not a certificate.
        </p>
      </Section>

      <Section title="What has been done">
        <ul>
          <li>Every page and form can be used with a keyboard alone, with a visible focus outline.</li>
          <li>Headings, landmarks and labels are marked up for screen readers. Chat replies are announced when they are complete.</li>
          <li>Text and controls meet contrast requirements, and pages work on a screen 320 pixels wide, which is what zooming to 400% needs.</li>
          <li>Errors on forms say what is wrong, next to the field, and nothing depends on colour alone.</li>
          <li>Pages are checked with automated tools on every change, in Chrome, Firefox and Safari&apos;s engine.</li>
        </ul>
      </Section>

      <Section title="Known limits">
        <ul>
          <li>The region map is a drawing. Everything on it is also available as a list of communities with links.</li>
          <li>Automated tools cannot find every problem. Testing by people who use assistive technology is still to be done.</li>
          <li>Ahmadi AI writes its replies automatically and may sometimes phrase things unclearly. The contact form and phone number are always available instead.</li>
        </ul>
      </Section>

      <Section title="Ask for help or another format">
        <p>
          If something is hard to use, or you would like information in another format, email {identity.email} or call{" "}
          {identity.phone}. Tell us the page and what happened. We will reply, and arrange another format or help as
          soon as we can.
        </p>
      </Section>
    </PolicyPage>
  );
}
