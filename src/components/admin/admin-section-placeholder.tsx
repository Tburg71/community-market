export function AdminSectionPlaceholder({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div>
      <h1 className="text-2xl font-bold text-neutral-900">{title}</h1>
      <p className="mt-2 max-w-2xl text-sm text-neutral-700">{description}</p>
    </div>
  );
}