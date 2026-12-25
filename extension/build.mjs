import {build} from "esbuild";
import {cp,mkdir} from "node:fs/promises";
await mkdir("dist",{recursive:true});
await build({entryPoints:["src/content.ts","src/background.ts","src/popup.ts"],bundle:true,format:"iife",target:"chrome120",outdir:"dist",minify:false});
await cp("manifest.json","dist/manifest.json");await cp("popup.html","dist/popup.html");await cp("popup.css","dist/popup.css");await cp("icons","dist/icons",{recursive:true});
