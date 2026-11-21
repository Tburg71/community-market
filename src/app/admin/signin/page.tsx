import { SignInForm } from "@/components/auth/sign-in-form";
import { AppHeader } from "@/components/layout/app-header";

export default function AdminSignInPage() {
  return (
    <div className="mx-auto min-h-dvh w-full max-w-md bg-white">
      <AppHeader title="Admin sign in" showBack={false} />
      <SignInForm
        redirectTo="/admin"
        title="Admin access"
        signupHref="/signup"
      />
    </div>
  );
}