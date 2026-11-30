import { readFile, writeFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";

const at = file => new URL("../" + file, import.meta.url);
const read = file => readFile(at(file), "utf8");
const json = async file => JSON.parse(await read(file));
await writeFile(at("functions/leo/memory.mjs"), await read("skills/me-agent/scripts/memory.mjs"));
await writeFile(at("functions/leo/partner.mjs"), await read("skills/me-agent/scripts/partner.mjs"));
const world = await json("public/world.json");
const music = await json("data/music.json");
const diary = await json("data/diary-excerpts.json");
const chat = await json("data/chat-excerpts.json");

const comparison = await json("public/comparison.json");
const answers = key => comparison.find(group => group.key === key).items.map(
  ({id, title, human, scene}) => ({id, title, human, scene})
);

const referenceRoot = "skills/me-agent/references/";
const manifest = await json(referenceRoot + "memory-index.json");
const memory = {};
for (const group of manifest.groups) {
  const shards = await Promise.all(group.files.map(file => json(referenceRoot + file)));
  memory[group.kind] = shards.flat();
  if (memory[group.kind].length !== group.count) throw Error("记录数量不一致 " + group.kind);
}

const catalog = {
  memory,
  memoryVersion: manifest.version,
  decision: answers("decisions"),
  diary_choice: answers("diary"),
  prompt: [
    (await read("data/persona.md")).trim(),
    manifest.instructions,
    "以下是本人的日记摘句，供判断价值取向。\n" + diary.join("\n"),
    "以下是本人发过的消息，只参考表达习惯。\n" + Object.values(chat).flat().join(" ｜ "),
  ].join("\n\n"),
  tool: await json("functions/leo/lookup-tool.json"),
  voice: await json("data/question-styles.json"),
  movies: await json("data/movies.json"),
  affinity: await json("data/genre-affinity.json"),
  ...music,
  hours: world.hourlyActivity,
  activities: Object.fromEntries(Object.entries(world.activities).map(([id, a]) => [id, a.title])),
  rooms: Object.fromEntries(Object.entries(world.rooms).map(([id, r]) => [id, r.name])),
};

// Keep the whole verified catalogue within the hosting service's bundle limit.
const encoded = gzipSync(JSON.stringify(catalog), {level: 9}).toString("base64");
const moduleSource = [
  'const packed = Uint8Array.from(atob(' + JSON.stringify(encoded) + '), c => c.charCodeAt(0));',
  'const decoded = new Blob([packed]).stream().pipeThrough(new DecompressionStream("gzip"));',
  'export default await new Response(decoded).json();',
].join("\n");
await writeFile(at("functions/leo/catalog-data.mjs"), moduleSource + "\n");
console.log("已生成聊天目录，含 %d 部电影、%d 首红心歌曲。", catalog.movies.length, catalog.hearts.length);
