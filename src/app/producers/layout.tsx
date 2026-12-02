export default function ProducersPublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col bg-neutral-50 pb-8 text-neutral-900">
      {children}
    </div>
  );
}