import { MemberBottomNav } from "@/components/layout/member-bottom-nav";

export default function MemberLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col bg-neutral-50 text-neutral-900">
      {children}
      <MemberBottomNav />
    </div>
  );
}
