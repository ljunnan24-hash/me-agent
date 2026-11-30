import data from "./catalog-data.mjs";

import {searchMemory} from "./memory.mjs";

const songCatalog = new Map();
for (const [name, artist] of [...data.best, ...data.week, ...data.history, ...data.hearts]) {
  const key = name.toLowerCase();
  if (!songCatalog.has(key)) songCatalog.set(key, new Map());
  songCatalog.get(key).set(artist, [name, artist]);
}
const affinity = row => {
  const genres = row.类型.split("/");
  return genres.reduce((sum, genre) => sum + (data.affinity[genre] ?? 4), 0) / genres.length;
};
const movies = [...data.movies].sort((left, right) =>
  (right.评分 ?? 0) - (left.评分 ?? 0) || affinity(right) - affinity(left));

export function lookup({kind, title, genre, exclude_genres, hour, rank, record_id, query}, scene) {
  if (Object.hasOwn(data.memory, kind)) return searchMemory(data.memory, {kind, record_id, query, title});
  const name = String(title ?? "").trim().replace(/^《|》$/g, "").toLowerCase();
  if (kind === "decision" || kind === "diary_choice") {
    const source = kind === "decision" ? "假设委托 · 本人答复" : "日记选择 · 整理记录";
    const entries = data[kind];
    if (!record_id) return {index: entries.map(({id, title}) => ({id, title}))};
    const entry = entries.find(item => item.id === record_id);
    return {source, rows: entry ? [[entry.title, entry.scene, entry.human].filter(Boolean).join("\n")] : []};
  }
  if (kind === "scene") return {source: "小屋当前模拟状态", rows: [scene]};
  if (kind === "hour" && Number.isInteger(hour) && hour >= 0 && hour < 24) {
    const [activity] = Object.entries(data.hours).sort((a,b) => b[1][hour] - a[1][hour])[0];
    return {source:"ActivityWatch 按小时汇总", rows:[hour + " 点，这几类活动中用时最多的是" + data.activities[activity]]};
  }
  if (["film_record", "film_unseen", "film_rewatch"].includes(kind)) {
    let rows;
    if (kind === "film_record") {
      rows = movies.filter(r => name && [r.片名,r.原名].some(t => t?.toLowerCase() === name));
    } else {
      const status = kind === "film_unseen" ? "没看过" : "已看";
      rows = movies.filter(r => {
        const tags = r.类型.split("/");
        return r.状态 === status && (!genre || tags.includes(genre))
          && !tags.some(t => Array.isArray(exclude_genres) && exclude_genres.includes(t));
      });
    }
    return {source:"Leo 的观影记录", rows:rows.slice(0,6).map(r =>
      "《" + r.片名 + "》 · " + r.状态 + (r.评分 == null ? "" : " · " + r.评分 + "/5") + " · " + r.类型)};
  }
  const groups = {music_best:[data.best,"网易云音乐 · best 收藏"], music_week:[data.week,"网易云音乐 · 周榜 " + data.weekDate],
    music_history:[data.history,"网易云音乐 · 历史播放榜"], music_track:[[...(songCatalog.get(name)?.values() ?? [])],"网易云音乐 · 曲目与歌手"]};
  if (Object.hasOwn(groups, kind)) {
    const [rows,source] = groups[kind];
    if (rank !== undefined && (kind === "music_week" || kind === "music_history")) {
      const position = rank === "last" ? rows.length : rank;
      if (!Number.isInteger(position) || position < 1 || position > rows.length) {
        return {source, count: rows.length, rows: [], error: "没有这个名次"};
      }
      const [track, artist] = rows[position - 1];
      return {source, count: rows.length, rows: [`第 ${position} 首：《${track}》 · ${artist}`]};
    }
    return {source, count:rows.length, rows:rows.slice(0,5).map(([t,a]) => "《" + t + "》 · " + a)};
  }
  return {error:"查询条件不完整"};
}
