import {readFile} from "node:fs/promises";
import {partnerAnswer} from "./partner.mjs";
import {searchMemory} from "./memory.mjs";
const load = async path=>JSON.parse(await readFile(new URL("../references/"+path,import.meta.url),"utf8"));
const [scope, ...rest]=process.argv.slice(2);
const query=rest.join(" ").trim();
if(!scope || !query) {console.error("node search.mjs 资料类别或all 关键词或编号");process.exit(2);}
const manifest=await load("memory-index.json");
const kinds=scope==="all"?manifest.groups.map(g=>g.kind):scope.split(",");
const records={};
for(const k of kinds) {
  const group=manifest.groups.find(g=>g.kind===k);
  if(!group) throw new Error("未知资料类别 "+k);
  records[k]=(await Promise.all(group.files.map(load))).flat();
}
const id=/^(?:[A-Z]{1,2}\d{2,8}|[A-Z][a-f0-9]{12})$/u.test(query);
console.log(JSON.stringify((!id && partnerAnswer(records,query)) || searchMemory(records,{kind:"search",kinds,...(id?{record_id:query}:{query})}),null,2));
