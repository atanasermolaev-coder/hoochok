import { defineConfig } from "vite";
// Explicitly compile to the oldest browser versions supported by the 1.3 builds.
export default defineConfig({build:{target:["chrome120","firefox128","safari17.4"]}});
