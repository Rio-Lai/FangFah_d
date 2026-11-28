import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (/node_modules\/(?:@deck\.gl|@luma\.gl|@loaders\.gl)\//.test(id)) return "deck-gl";
          if (/node_modules\/(?:maplibre-gl|@maplibre)\//.test(id)) return "maplibre";
          if (id.includes("node_modules/@turf/")) return "turf";
        },
      },
    },
  },
  server: {
    host: "0.0.0.0",
    port: 5173,
    proxy: {
      "/api": "http://localhost:8000",
      "/seed": "http://localhost:8000",
    },
  },
});
