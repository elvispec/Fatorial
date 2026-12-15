import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth/AuthForm";

export const metadata: Metadata = { title: "Criar conta" };

export default function CadastrarPage() {
  return (
    <>
      <h1 className="mb-4 text-lg font-semibold">Criar conta</h1>
      <Suspense>
        <AuthForm mode="cadastrar" />
      </Suspense>
    </>
  );
}
