// Browser-local, explainable house policy. Every pick comes from the resident's
// real activity list and carries the exact reason shown to visitors.
const ANCHORS = [
  [7 * 60, "早饭"],
  [12 * 60, "午饭"],
  [18 * 60, "晚饭"],
  [24 * 60, "夜里休息"],
  [7 * 60 + 1440, "明早"],
];
const MEALS = [7 * 60 + 30, 12 * 60, 18 * 60 + 30];

function mealPull(minute) {
  let nearest = 1440;
  for (const meal of MEALS) {
    const gap = Math.abs(minute - meal);
    nearest = Math.min(nearest, gap, 1440 - gap);
  }
  return nearest <= 40 ? 4 : nearest <= 80 ? 2 : 0;
}
function allowedAt(id, minute) {
  if (id === "ball") return minute >= 7 * 60 && minute <= 19 * 60;
  if (id === "sleep") return minute >= 23 * 60 + 30 || minute < 7 * 60 + 30;
  return true;
}
function baseScore(id, minute, rhythm) {
  const evening = minute >= 17 * 60 && minute < 23 * 60;
  const night = minute >= 22 * 60 || minute < 6 * 60;
  const work =
    (minute >= 9 * 60 + 10 && minute < 12 * 60) ||
    (minute >= 14 * 60 && minute < 18 * 60 + 30);
  const hour = Math.floor(minute / 60);
  const series = rhythm?.[id];
  if (series && series.length === 24) {
    const observed = series[hour];
    const peak = Math.max(...series, 0.1);
    // Relative prominence within an activity, plus a compressed absolute frequency.
    // Heavy phone use can coexist with desk work; the two devices are separate samples.
    const signal = 2.3 * observed / peak + 0.65 * Math.log1p(observed);
    const desk = id === "ai" || id === "product";
    return 0.7 + signal + (desk && work ? 1.9 : 0) - (desk && night ? 1.2 : 0);
  }
  switch (id) {
    case "sleep":
      return minute < 90 ? 4.3 : minute < 450 ? 25 : 3.2;
    case "meal":
      return 1 + mealPull(minute);
    case "product":
      return 2.4 + (work ? 2 : 0) - (night ? 1.6 : 0);
    case "ai":
      return 2.2 + (work ? 2 : 0) - (night ? 1.6 : 0);
    case "tft":
      return 1.3 + (evening ? 1.4 : 0) - (night ? 0.6 : 0);
    case "scroll":
      return 1.7 - (night ? 0.8 : 0);
    case "game":
      return 1.8 + (evening ? 1.2 : 0) - (night ? 1 : 0);
    case "music":
      return 2.2 + (evening ? 0.5 : 0);
    case "book":
      return 2.1 + (evening ? 1 : 0) + (night ? 0.4 : 0);
    case "ball":
      return 2.5;
    default:
      return 1;
  }
}
function afterMeal(last, id) {
  if (last !== "meal") return 0;
  if (["scroll", "music", "book", "game", "tft"].includes(id)) return 1.1;
  return id === "product" || id === "ai" ? -0.6 : 0;
}
function recencyPenalty(id, recent) {
  let penalty = 0;
  let repeats = 0;
  for (let i = 0; i < recent.length; i++) {
    if (recent[i]?.choice !== id) continue;
    repeats++;
    const age = recent.length - 1 - i;
    penalty += age === 0 ? 3.6 : age === 1 ? 1.9 : age === 2 ? 0.9 : 0.35;
  }
  if (repeats > 1) penalty += 0.6 * (repeats - 1);
  return penalty;
}
function jitter(id, minute, recent) {
  const seed = minute + "|" + recent.map((r) => r?.choice || "").join(",") + "|" + id;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) hash = Math.imul(hash ^ seed.charCodeAt(i), 16777619);
  return (((hash >>> 0) % 1000) / 1000) * 0.9;
}
function nextAnchor(minute) {
  return ANCHORS.find(([at]) => at > minute) || ANCHORS[ANCHORS.length - 1];
}
function explain(id, minute, last, world) {
  if (id === "sleep") return "有点晚了，先睡。早上七点半左右再起来。";
  if (id === "meal") return "先吃饭吧，手头的事吃完再接着弄。";
  if (id === "scroll") {
    if (last === "meal") return "刚吃完，想在沙发上刷会儿抖音。给我一会儿再开工。";
    return minute < 180 || minute >= 1320
      ? "已经挺晚了，还是想拿手机刷一会儿，再去睡。"
      : "这会儿想歇一下，坐沙发上刷几条。";
  }
  if (id === "ai") return "有个需求还没想透，先和 AI 聊一轮，看看哪一步值得先试。";
  if (id === "product") return "想法光在脑子里转也没用。我去书桌前把能试的那一小步做出来。";
  if (id === "music") return "想换个节奏，放首歌听听。";
  if (id === "game" || id === "tft") return "有点想玩了，先" + world.activities[id].title + "，打一局再说。";
  if (id === "book") return "这会儿想安静一下，去窗边翻几页书。";
  if (id === "ball") return "坐得有点久了，出去活动一下，投几个篮。";
  return "我想先" + world.activities[id].title + "。";
}
export function chooseActivity({ minute, recent = [], ids, world }) {
  const current = ((Math.floor(minute) % 1440) + 1440) % 1440;
  const picks = ids.filter((id) => {
    const activity = world.activities[id];
    return activity?.minutes > 0 && world.objects[activity.to];
  });
  if (!picks.length) throw new Error("没有可执行的活动");
  const open = picks.filter((id) => allowedAt(id, current));
  const pool = open.length ? open : picks;
  const [anchorAt] = nextAnchor(current);
  const windowMinutes = anchorAt - current;
  const last = recent.at(-1)?.choice || "";
  let best = null;
  for (const id of pool) {
    const activity = world.activities[id];
    let score = baseScore(id, current, world.hourlyActivity) + afterMeal(last, id) - recencyPenalty(id, recent);
    if (id === "meal" && recent.slice(-2).some((entry) => entry.choice === "meal")) score -= 5;
    if (id === "sleep") {
      score += last === "scroll" && current < 120 ? 3 : 0;
    } else if (activity.minutes <= windowMinutes) {
      score += 1.6 + (windowMinutes - activity.minutes <= 15 ? 0.6 : 0);
    } else {
      score -= 2.4;
    }
    score += jitter(id, current, recent);
    if (!best || score > best.score) best = { id, score };
  }
  const activity = world.activities[best.id];
  return {
    activity: best.id,
    minutes: best.id === "sleep" ? (450 - current + 1440) % 1440 || 450 : activity.minutes,
    reason: explain(best.id, current, last, world),
  };
}
