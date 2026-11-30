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

export function lookup({kind, title, genre, exclude_genres, hour, rank, record_id, query, kinds}, scene) {
  if (kind === "search" || Object.hasOwn(data.memory, kind)) return searchMemory(data.memory, {kind, kinds, record_id, query, title});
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

// Seed high-confidence lookups with the current topic before asking the model to respond.
export function conversationEvidence(question, history = [], now = new Date()) {
  if (/小屋|屋里|房间|像素|模拟活动|画面|角色|屏幕/.test(question)) return [];
  const last = history.at(-1);
  const follow = /^(?:那|具体|哪[个款]|什么段位|然后|后来|你说的|这款|那款|它)/.test(question);
  const subject = follow && last ? last.question + " " + last.answer + " " + question : question;
  const owner = data.memory.owner;
  let rows = [];
  if (/云顶|自走棋|TFT|王者荣耀|巅峰赛/i.test(subject) || /(?:玩|打|喜欢)(?:什么|哪些)游戏/.test(question)) {
    rows = owner.filter(row=>row.topic === "游戏与段位");
  } else if (!/^(?:我|我们)/.test(question) && /(?:近[来期]|最近|这阵子|这几天|这段时间|现在|这会儿|这两天).{0,9}(?:在忙[吗嘛]|忙[啥些什么活]|干[嘛啥什么]|做[啥什么]|有什么新进展)|^(?:你)?(?:在干嘛|在忙啥|忙什么)[呢吗？?]*$/.test(question)) {
    const latest = owner.filter(r=>r.date).sort((a,b)=>b.date.localeCompare(a.date))[0];
    if (latest) rows = [latest];
  }
  return rows.map(r => [r.id,r.context,r.text,r.date && now.getTime()-Date.parse(r.date)>30*86400000 ? "这条近况已超过一个月，回答时交代记录时间" : ""].filter(Boolean).join(" · "));
}
