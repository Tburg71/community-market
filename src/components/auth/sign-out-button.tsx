import { signOutAction } from "@/app/actions/auth";

type SignOutButtonProps = {
  className?: string;
  variant?: "member" | "admin";
};

export function SignOutButton({
  className = "",
  variant = "member",
}: SignOutButtonProps) {
  const base =
    "flex h-11 min-h-11 w-full items-center justify-center rounded-md px-4 text-base font-semibold";
  const styles =
    variant === "admin"
      ? `${base} border border-neutral-200 bg-white text-neutral-900 hover:bg-neutral-100`
      : `${base} border border-neutral-200 bg-white text-neutral-900`;

  return (
    <form action={signOutAction} className={className}>
      <button type="submit" className={styles}>
        Sign out
      </button>
    </form>
  );
}