import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Env comes from tool-hub/.env.local; only VITE_* reaches the browser.
export default defineConfig({
    plugins: [react()],
    envDir: "..",
    server: { port: 5173 },
});
