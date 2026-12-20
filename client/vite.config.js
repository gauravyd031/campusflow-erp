import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          react: ["react", "react-dom", "react-router-dom"],
          motion: ["framer-motion"],
          charts: ["recharts"],
          forms: ["react-hook-form", "@hookform/resolvers/zod", "zod"]
        }
      }
    }
  },
  server: {
    host: "localhost",
    port: 5173,
    strictPort: true,
    proxy: { "/api/v1": { target: "http://127.0.0.1:5000" } }
  }
});
