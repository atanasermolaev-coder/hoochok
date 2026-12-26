import {build} from "esbuild";
import {cp,mkdir,readFile,writeFile,rm} from "node:fs/promises";
const manifest=JSON.parse(await readFile("manifest.json","utf8"));
const portableHosts=["http://127.0.0.1/*","http://localhost/*"];
// Панель сбоку есть только у Chrome и похожих. У Firefox своя, в Safari её нет совсем.
const {side_panel,...common}=manifest,portable={...common,permissions:manifest.permissions.filter(p=>p!=="sidePanel"),host_permissions:portableHosts,background:{scripts:["background.js"],persistent:false}};
const variants=[
 {dir:"dist",target:"chrome120",manifest},
 {dir:"dist-safari",target:"safari17.4",manifest:{...portable,browser_specific_settings:{safari:{strict_min_version:"17.4"}}}},
 {dir:"dist-firefox",target:"firefox128",manifest:{...portable,sidebar_action:{default_panel:side_panel.default_path,default_title:"Крючок",default_icon:"icons/icon32.png",open_at_install:false},browser_specific_settings:{gecko:{id:"kruchok-local@example.org",strict_min_version:"128.0"}}}},
];
for(const variant of variants){
 await rm(variant.dir,{recursive:true,force:true});await mkdir(variant.dir,{recursive:true});
 await build({entryPoints:["src/content.ts","src/background.ts","src/popup.ts"],bundle:true,format:"iife",target:variant.target,outdir:variant.dir,minify:false});
 await writeFile(`${variant.dir}/manifest.json`,JSON.stringify(variant.manifest,null,2)+"\n");
 for(const name of ["popup.html","popup.css","server.json","icons","fonts","lures"])await cp(name,`${variant.dir}/${name}`,{recursive:true});
}
