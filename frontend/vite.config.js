import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
export default defineConfig(({ mode }) => ({
  resolve: {
    alias:
      mode === "demo"
        ? ["api", "checkout", "session", "Auth"].map((name) => ({
            find: new RegExp("^\\./" + name + "$"),
            replacement: fileURLToPath(
              new URL("./demo/" + (name==="Auth" ? "Auth.jsx" : name==="session" ? "previewSession.js" : name+".js"), import.meta.url),
            ),
          }))
        : [],
  },
  plugins: [tailwindcss()],
  server: {
    proxy: {
      "/api": "http://127.0.0.1:8080",
      "/actuator": "http://127.0.0.1:8080",
    },
  },
}));
