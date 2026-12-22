import Link from "next/link";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-4">
      <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="mb-6 text-center text-2xl font-bold tracking-tight text-indigo-700">Fatorial</p>
        {children}
      </div>
      <Link href="/como-utilizar" className="text-sm text-indigo-700 hover:underline">
        Como utilizar o Fatorial
      </Link>
    </main>
  );
}
