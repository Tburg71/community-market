import { LegalDocumentShell } from "@/components/legal/legal-document-shell";

export const metadata = {
  title: "Privacy Policy — Community Market",
  description: "Privacy Policy for the Community Market cooperative marketplace.",
};

export default function PrivacyPage() {
  return (
    <LegalDocumentShell title="Privacy Policy">
      <p
        className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-amber-950"
        role="status"
      >
        <strong>Placeholder — not for production use.</strong> Community counsel
        must review and replace this text before launch. See{" "}
        <code className="text-xs">docs/production-launch-checklist.md</code>.
      </p>
      <p>
        This Privacy Policy describes how the Community Market collects, uses,
        and shares information when you use our marketplace.
      </p>
      <section>
        <h2 className="text-base font-semibold text-neutral-900">
          Information we collect
        </h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Account details (display name, email, phone, optional ZIP).</li>
          <li>Order, batch, bid, and queue activity tied to your account.</li>
          <li>SMS delivery metadata recorded for compliance and support.</li>
          <li>Product media you upload as a producer.</li>
        </ul>
        <p className="mt-2">
          We do <strong>not</strong> store delivery street addresses in the
          database. Full addresses are exchanged offline between buyers and
          producers.
        </p>
      </section>
      <section>
        <h2 className="text-base font-semibold text-neutral-900">
          How we use information
        </h2>
        <p>
          We use your information to operate the marketplace, send transactional
          notifications, enforce community policies, and improve reliability.
          Marketing SMS respects caps, quiet hours, and opt-out keywords.
        </p>
      </section>
      <section>
        <h2 className="text-base font-semibold text-neutral-900">
          Sharing and processors
        </h2>
        <p>
          Production hosting and infrastructure may include managed Postgres,
          object storage (product images), video hosting, SMS delivery, and error
          monitoring. Each vendor processes data only as needed to provide their
          service under your cooperative&apos;s agreements with them.
        </p>
      </section>
      <p className="text-neutral-600">
        Last updated: pending legal review.
      </p>
    </LegalDocumentShell>
  );
}