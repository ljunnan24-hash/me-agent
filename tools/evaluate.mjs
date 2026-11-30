import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");
const groups = JSON.parse(await read("public/comparison.json"));
const approved = await read("skills/me-agent/references/self-report.md");
const values = groups.find(g => g.key === "values");
const publicRows = approved.split("\n").filter(line => /^\| .* \| (对|不对) \|$/.test(line));
assert.equal(values.items.length, 100);
assert.deepEqual(new Set(values.items.map(r => `| ${r.theme} | ${r.title} | ${r.human} |`)), new Set(publicRows));
assert.deepEqual([values.hits, values.controlHits, values.examTotal], [74,71,100]);
for (const g of groups) {
  assert.equal(new Set(g.items.map(r => r.id)).size, g.items.length);
  if (g.items.length === g.examTotal) {
    assert.equal(g.hits, g.items.filter(r => r.verdict === "一致").length);
    assert.equal(g.controlHits, g.items.filter(r => r.controlVerdict === "一致").length);
  }
  console.log(`${g.title}：历史成绩 ${g.hits}/${g.examTotal}，公开明细 ${g.items.length} 题`);
}
