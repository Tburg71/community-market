import { ProducerBottomNav } from "@/components/layout/producer-bottom-nav";

export default function ProducerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col bg-neutral-50 text-neutral-900">
      {children}
      <ProducerBottomNav />
    </div>
  );
}