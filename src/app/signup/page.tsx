import { SignUpForm } from "@/components/auth/sign-up-form";
import { AppHeader } from "@/components/layout/app-header";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function SignUpPage() {
  const config = await prisma.systemConfig.findUnique({ where: { id: 1 } });
  return (
    <div className="mx-auto min-h-dvh w-full max-w-md bg-white">
      <AppHeader title="Sign up" showBack={false} />
      <SignUpForm inviteCodeRequired={config?.inviteCodeRequired ?? false} />
    </div>
  );
}