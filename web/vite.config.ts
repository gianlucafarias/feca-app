import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/v1": {
        changeOrigin: true,
        secure: true,
        target: "https://api.feca.cc",
      },
    },
  },
  build: {
    outDir: "dist",
    sourcemap: false,
  },
});
