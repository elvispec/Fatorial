import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth/AuthForm";

export const metadata: Metadata = { title: "Entrar" };

export default function EntrarPage() {
  return (
    <>
      <h1 className="mb-4 text-lg font-semibold">Entrar</h1>
      <Suspense>
        <AuthForm mode="entrar" />
      </Suspense>
    </>
  );
}
