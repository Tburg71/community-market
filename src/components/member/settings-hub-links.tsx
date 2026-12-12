import { Bell, CreditCard, MapPin, MessageCircle, Store, User } from "lucide-react";
import Link from "next/link";

import { prisma } from "@/lib/db";
import { hasProducerAccess } from "@/lib/roles";
import { getMemberProducerApplicationStatus } from "@/lib/producer-application/service";
import { auth } from "@/lib/auth";

export async function SettingsHubLinks({ memberId }: { memberId: string }) {
  const [keywordCount, paymentQrCount] = await Promise.all([
    prisma.keywordAlert.count({
      where: { memberId, status: "active" },
    }),
    prisma.paymentQR.count({
      where: { personId: memberId, status: "active" },
    }),
  ]);

  const rows = [
    {
      href: "/settings/profile",
      label: "Profile",
      icon: User,
      badge: null as string | null,
    },
    {
      href: "/settings/sms",
      label: "SMS preferences",
      icon: MessageCircle,
      badge: null,
    },
    {
      href: "/settings/keywords",
      label: "Keyword alerts",
      icon: Bell,
      badge: keywordCount > 0 ? String(keywordCount) : null,
    },
    {
      href: "/settings/qr",
      label: "Payment QR codes",
      icon: CreditCard,
      badge: paymentQrCount > 0 ? String(paymentQrCount) : null,
    },
  ];

  const person = await prisma.person.findUnique({
    where: { id: memberId },
    select: { postalCode: true },
  });

  const session = await auth();
  const producerStatus = await getMemberProducerApplicationStatus(
    memberId,
    session?.user?.roles,
  );
  const showBecomeProducer = !hasProducerAccess(session?.user?.roles);

  return (
    <ul className="flex flex-col gap-2 px-4 py-4">
      {rows.map(({ href, label, icon: Icon, badge }) => (
        <li key={href}>
          <Link
            href={href}
            className="flex min-h-11 items-center justify-between gap-2 rounded-lg border border-neutral-200 bg-white px-3 py-3"
          >
            <span className="flex items-center gap-3 text-sm font-semibold text-neutral-900">
              <Icon size={20} className="text-neutral-700" aria-hidden />
              {label}
            </span>
            {badge ? (
              <span className="rounded-full bg-neutral-200 px-2 py-0.5 text-xs font-semibold text-neutral-800">
                {badge}
              </span>
            ) : null}
            <span className="text-neutral-400" aria-hidden>
              →
            </span>
          </Link>
        </li>
      ))}
      {showBecomeProducer ? (
        <li>
          <Link
            href="/settings/producer"
            className="flex min-h-11 items-center justify-between gap-2 rounded-lg border border-neutral-200 bg-white px-3 py-3"
          >
            <span className="flex items-center gap-3 text-sm font-semibold text-neutral-900">
              <Store size={20} className="text-neutral-700" aria-hidden />
              Become a producer
            </span>
            {producerStatus.status === "pending" ? (
              <span className="rounded-full bg-[#FFF4E0] px-2 py-0.5 text-xs font-semibold text-[#B26A00]">
                Pending
              </span>
            ) : null}
            <span className="text-neutral-400" aria-hidden>
              →
            </span>
          </Link>
        </li>
      ) : null}
      <li>
        <Link
          href="/settings/profile"
          className="flex min-h-11 items-center justify-between gap-2 rounded-lg border border-neutral-200 bg-white px-3 py-3"
        >
          <span className="flex items-center gap-3 text-sm font-semibold text-neutral-900">
            <MapPin size={20} className="text-neutral-700" aria-hidden />
            My ZIP code
          </span>
          <span className="text-sm text-neutral-600">
            {person?.postalCode ?? "Not set"}
          </span>
        </Link>
      </li>
    </ul>
  );
}