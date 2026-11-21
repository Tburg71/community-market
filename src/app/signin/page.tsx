import { SignInForm } from "@/components/auth/sign-in-form";
import { AppHeader } from "@/components/layout/app-header";

export default function SignInPage() {
  return (
    <div className="mx-auto min-h-dvh w-full max-w-md bg-white">
      <AppHeader title="Sign in" showBack={false} />
      <SignInForm />
    </div>
  );
}