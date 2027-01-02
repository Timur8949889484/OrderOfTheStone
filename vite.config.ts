import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vite.dev/config/
export default defineConfig({
  base: "/OrderOfTheStone/",
  plugins: [react()],
  worker: {
    format: "es",
  },
  server: {
    host: true, // <-- открывает доступ для всех устройств в сети
  },
  preview: {
    host: true,
  },
});
