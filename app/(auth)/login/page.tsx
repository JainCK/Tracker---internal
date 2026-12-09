import { LoginForm } from "@/components/login-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ inactive?: string }>;
}) {
  const params = await searchParams;
  const isInactiveRedirect = params.inactive === "1";

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-8">
      <LoginForm isInactiveRedirect={isInactiveRedirect} />
    </main>
  );
}
