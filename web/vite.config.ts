import { defineConfig } from "vite";
import pkg from "./package.json";
// Explicitly compile to the oldest browser versions supported by the 1.3 builds.
// Fonts stay separate files: the server CSP does not allow data: fonts.
export default defineConfig({define:{__APP_VERSION__:JSON.stringify(pkg.version)},build:{assetsInlineLimit:0,target:["chrome120","firefox128","safari17.4"]}});
