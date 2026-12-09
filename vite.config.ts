import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  define: {
    "process.env.NODE_ENV": JSON.stringify(process.env.NODE_ENV || "development"),
    "process.env.NEXT_PUBLIC_API_BASE_URL": JSON.stringify(process.env.VITE_API_BASE_URL || "https://api.sheep.market/api/"),
    "process.env.NEXT_PUBLIC_ENABLE_MOCK_API": JSON.stringify(process.env.VITE_ENABLE_MOCK_API || "false"),
  },
  server: {
    port: 3000,
  },
});
