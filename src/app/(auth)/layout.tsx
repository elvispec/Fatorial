export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="mb-6 text-center text-2xl font-bold tracking-tight text-indigo-700">Fatorial</p>
        {children}
      </div>
    </main>
  );
}
