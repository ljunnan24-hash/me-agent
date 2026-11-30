import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {lookup} from "../functions/leo/catalog.mjs";
import {handle} from "../functions/leo/service.mjs";

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url), "utf8"));
const music = await read("../data/music.json");
for (const [kind, tracks] of [["music_history", music.history], ["music_week", music.week]]) {
  for (const rank of [1, 6, tracks.length, "last"]) {
    const index = rank === "last" ? tracks.length - 1 : rank - 1;
    const [title, artist] = tracks[index];
    assert.deepEqual(lookup({kind, rank}).rows, [`第 ${index+1} 首：《${title}》 · ${artist}`]);
  }
  for (const rank of [0, -1, tracks.length + 1]) assert.deepEqual(lookup({kind, rank}).rows, []);
}

const groups = await read("../public/comparison.json");
for (const [kind, key] of [["decision", "decisions"], ["diary_choice", "diary"]]) {
  const entries = groups.find(g => g.key === key).items;
  assert.deepEqual(lookup({kind}).index, entries.map(({id,title}) => ({id,title})));
  for (const entry of entries) {
    const source = lookup({kind, record_id: entry.id});
    assert.deepEqual(source.rows, [[entry.title, entry.scene, entry.human].filter(Boolean).join("\n")]);
  }

  // Exercise both lookup rounds and the evidence returned to the visitor.
  const item = entries[0];
  let calls = 0;
  const transport = async (_url, options) => {
    const {messages} = JSON.parse(options.body);
    const round = calls++;
    if (round === 2) {
      assert.ok(JSON.parse(messages.at(-1).content).rows[0].includes(item.human));
      return Response.json({choices: [{finish_reason:"stop", message:{content:item.human}}]});
    }
    if (round === 1) assert.equal(JSON.parse(messages.at(-1).content).index[0].id, item.id);
    const args = round === 0 ? {kind} : {kind, record_id: item.id};
    return Response.json({choices: [{finish_reason:"tool_calls", message:{tool_calls:[
      {id:"call"+round, type:"function", function:{name:"lookup", arguments:JSON.stringify(args)}}
    ]}}]});
  };
  const req = new Request("http://localhost/functions/v1/app", {method:"POST",
    headers:{"content-type":"application/json"}, body:JSON.stringify({question:item.title + " 这条的出处？", room:"garden", minute:600})});
  const response = await handle(req, () => "test", transport);
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.answer, item.human);
  assert.equal(result.sources.length, 1);
  assert.ok(result.sources[0].includes(item.human));
}
console.log("Verified all 22 choice records, both chat lookup rounds, and chart rank boundaries.");
