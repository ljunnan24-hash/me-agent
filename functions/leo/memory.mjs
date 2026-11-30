// The Skill distribution and both house runtimes use the same record IDs.
function terms(text) {
  const original = String(text ?? "").toLowerCase();
  const aliases = [
    [/字数|好多字|多字|字太多|密密麻麻/g, "文字太多"],
    [/拖延|没有动力|不太想做|开始不了|没动手|启动困难|轻松的活/g, "启动困难"],
    [/没空|有点忙|不来了|下次再约|来不了/g, "临时改约"],
  ];
  const expanded = original + " " + aliases.filter(([pattern]) => original.search(pattern) >= 0).map(pair => pair[1]).join(" ");
  const words = expanded.match(/[a-z0-9]+|[\p{Script=Han}]+/gu) ?? [];
  return new Set(words.flatMap(word => {
    if (!/\p{Script=Han}/u.test(word) || word.length === 1) return [word];
    return Array.from({length: word.length - 1}, (_, i) => word.slice(i, i + 2));
  }));
}

export function searchMemory(records, {kind, record_id, query, title}) {
  const pool = records[kind];
  if (!Array.isArray(pool)) return {source:kind, rows:[]};
  let hits;
  if (record_id) {
    hits = pool.filter(row => row.id === record_id);
  } else {
    const phrase = String(query || title || "").trim();
    if (!phrase) return {source:kind, rows:[], topics:[...new Set(pool.map(r => r.topic))]};
    const search = terms(phrase);
    hits = pool.map(row => {
      const body = terms(row.topic + " " + row.text + " " + (row.context || ""));
      const score = [...search].filter(word => body.has(word)).length +
        (row.text.includes(phrase) ? 6 : 0) + (row.topic === phrase ? 3 : 0);
      return {row, score};
    }).filter(hit => hit.score > 0).sort((a,b) => b.score - a.score).slice(0,4).map(hit => hit.row);
  }
  return {source:kind, rows:hits.map(r => [r.id, r.topic, r.form, r.context, r.text].filter(Boolean).join(" · "))};
}
