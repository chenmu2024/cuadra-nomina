import { defineConfig } from "vitest/config";

export default defineConfig({
  // Astro conserva JSX; las pruebas que importan componentes necesitan transformarlo.
  oxc: { jsx: { runtime: "automatic" } },
});
