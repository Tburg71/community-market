import { LegalDocumentShell } from "@/components/legal/legal-document-shell";

export const metadata = {
  title: "Terms of Service — Community Market",
  description: "Terms of Service for the Community Market cooperative marketplace.",
};

export default function TermsPage() {
  return (
    <LegalDocumentShell title="Terms of Service">
      <p
        className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-amber-950"
        role="status"
      >
        <strong>Placeholder — not for production use.</strong> Community counsel
        must review and replace this text before launch. See{" "}
        <code className="text-xs">docs/production-launch-checklist.md</code>.
      </p>
      <p>
        These Terms of Service govern your use of the Community Market
        mobile-first marketplace operated by your local food cooperative. By
        creating an account or placing an order, you agree to these terms.
      </p>
      <section>
        <h2 className="text-base font-semibold text-neutral-900">
          Marketplace role
        </h2>
        <p>
          The platform connects members with local producers. Payment happens
          offline between buyers and producers unless your cooperative documents
          otherwise. The platform does not process card payments in v1.
        </p>
      </section>
      <section>
        <h2 className="text-base font-semibold text-neutral-900">
          Bids and fair dealing
        </h2>
        <p>
          Shill bidding, collusion, and other manipulation of bid auctions are
          prohibited. Violations may result in account removal and enforcement
          by administrators.
        </p>
      </section>
      <section>
        <h2 className="text-base font-semibold text-neutral-900">SMS</h2>
        <p>
          You consent to transactional SMS about your orders and, if enabled,
          marketing messages subject to frequency limits and STOP/HELP handling.
          Message and data rates may apply.
        </p>
      </section>
      <p className="text-neutral-600">
        Last updated: pending legal review.
      </p>
    </LegalDocumentShell>
  );
}