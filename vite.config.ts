import tailwindcss from "@tailwindcss/vite";
import { devtools } from "@tanstack/devtools-vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

import { tanstackRouter } from "@tanstack/router-plugin/vite";
import { fileURLToPath, URL } from "node:url";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  return {
    plugins: [
      devtools(),
      tanstackRouter({
        target: "react",
        autoCodeSplitting: true,
      }),
      viteReact(),
      tailwindcss(),
    ],
    base: env.VITE_BASE_PATH ?? "/",
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url)),
      },
    },
    server: {
      host: true,
      // Só aceita qualquer host em desenvolvimento (útil para ngrok).
      // Em produção não expõe essa permissão.
      ...(mode === "development" && { allowedHosts: true }),
      // Dev same-origin: /api (incl. /api/auth) -> API local, sem rewrite
      // (o backend espera o prefixo /api preservado). No docker dev nativo
      // e no homelab quem faz esse papel é o VITE_API_URL absoluto / o
      // nginx externo, respectivamente.
      proxy: {
        "/api": {
          target: env.VITE_API_PROXY_TARGET || "http://localhost:3333",
          changeOrigin: true,
        },
      },
    },
    preview: {
      proxy: {
        "/api": {
          target: env.VITE_API_PROXY_TARGET || "http://localhost:3333",
          changeOrigin: true,
        },
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            react: ["react", "react-dom"],
            router: ["@tanstack/react-router"],
            query: ["@tanstack/react-query"],
            ui: [
              "@radix-ui/react-dialog",
              "@radix-ui/react-label",
              "@radix-ui/react-select",
              "@radix-ui/react-slot",
              "@radix-ui/react-tooltip",
            ],
          },
        },
      },
      chunkSizeWarningLimit: 600,
    },
  };
});
