import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components fica desligado por enquanto: o app é quase todo dinâmico
  // (dados por professor, atrás de login) e isso mantém o modelo de renderização simples.

  // O Chromium usado no Vercel (@sparticuz/chromium) carrega os binários da pasta "bin" por um
  // caminho calculado em tempo de execução, que o rastreamento de arquivos do Next não detecta.
  // Sem isto, a função do PDF é publicada sem o navegador. Só as rotas que geram PDF (a prova e o
  // relatório da prova) precisam dele.
  outputFileTracingIncludes: {
    "/api/provas/\\[id\\]/pdf": ["./node_modules/@sparticuz/chromium/bin/**"],
    "/api/provas/\\[id\\]/relatorio": ["./node_modules/@sparticuz/chromium/bin/**"],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
