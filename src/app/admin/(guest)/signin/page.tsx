import { AdminSignInForm } from "@/components/auth/admin-sign-in-form";
import { AppHeader } from "@/components/layout/app-header";
import { safeRelativeRedirectPath } from "@/lib/security/safe-redirect";

type AdminSignInPageProps = {
  searchParams: Promise<{ callbackUrl?: string }>;
};

export default async function AdminSignInPage({
  searchParams,
}: AdminSignInPageProps) {
  const { callbackUrl } = await searchParams;
  const redirectTo = safeRelativeRedirectPath(callbackUrl, "/admin");

  return (
    <div className="mx-auto min-h-dvh w-full max-w-md bg-white lg:max-w-lg">
      <AppHeader title="Admin sign in" showBack={false} />
      <AdminSignInForm redirectTo={redirectTo} />
    </div>
  );
}