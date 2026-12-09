import Link from "next/link";

export default function OfflinePage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-sm rounded-lg border border-border bg-white p-6 text-center shadow-sm">
        <h1 className="text-lg font-semibold text-slate-900">
          You&apos;re offline. Changes won&apos;t save.
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Reconnect to the internet to load and save your leads.
        </p>
        <Link
          href="/today"
          className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white hover:bg-indigo-700"
        >
          Try again
        </Link>
      </div>
    </main>
  );
}
