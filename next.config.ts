import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components fica desligado por enquanto: o app é quase todo dinâmico
  // (dados por professor, atrás de login) e isso mantém o modelo de renderização simples.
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
