import { AdminSignInForm } from "@/components/auth/admin-sign-in-form";
import { AppHeader } from "@/components/layout/app-header";

export default function AdminSignInPage() {
  return (
    <div className="mx-auto min-h-dvh w-full max-w-md bg-white lg:max-w-lg">
      <AppHeader title="Admin sign in" showBack={false} />
      <AdminSignInForm redirectTo="/admin" />
    </div>
  );
}