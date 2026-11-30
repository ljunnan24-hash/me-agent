import { mountComparison } from "./comparison.js";
import { mountVisit } from "./visit.js";
import { chatWithOwner } from "./public-chat.js";
import { createGame, clockText } from "./game.js";
import { paintPortrait } from "./sprites.js";
import { icon, decorate } from "./icons.js";

const $ = (id) => document.getElementById(id);
mountComparison();
decorate();
paintPortrait($("portrait"));
const response = await fetch("/world.json");
const world = await response.json();
const resident = world.characters.find((c) => c.id === world.resident);
const activities = resident.activities.map((id) => world.activities[id]);
$("resident-name").textContent = resident.name;
$("host-tag").textContent = resident.name;
let sound = false,
  audio,
  game,
  soundText = "",
  visitText = "",
  visitUntil = 0,
  previousIndex = -1;
function chime(first = 392) {
  if (!sound) return;
  try {
    audio ??= new AudioContext();
    void audio.resume();
    [first, first * 1.25].forEach((f, i) => {
      const osc = audio.createOscillator(),
        gain = audio.createGain(),
        t = audio.currentTime + i * 0.07;
      osc.type = "sine";
      osc.frequency.value = f;
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.055, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  } catch {
    /* Audio is optional on browsers that suspend their audio device. */
  }
}
$("sound").onclick = () => {
  sound = !sound;
  soundText = sound ? "音效开" : "音效关";
  $("sound").innerHTML = icon(sound ? "sound" : "mute") + "<span>" + soundText + "</span>";
  $("sound").setAttribute("aria-pressed", sound);
  chime();
};
$("help").onclick = () => $("guide").showModal();
$("close-help").onclick = $("got-it").onclick = () => $("guide").close();
$("guide").addEventListener("click", (e) => {
  if (e.target === $("guide")) {
    const r = $("guide").getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      $("guide").close();
  }
});
function chatFocus() {
  $("question").focus({ preventScroll: true });
  if (
    $("chat").getBoundingClientRect().bottom > innerHeight ||
    $("chat").getBoundingClientRect().top < 0
  ) {
    $("composer").scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      block: "center",
    });
  }
}
$("talk").onclick = chatFocus;
$("zoom").onclick = () => {
  const view = $("viewport"),
    on = view.classList.toggle("zoom");
  $("zoom").textContent = on ? "恢复全景" : "放大视野";
  $("zoom").setAttribute("aria-pressed", on);
  view.scrollLeft = on ? (view.scrollWidth - view.clientWidth) / 2 : 0;
};
for (const [key, room] of Object.entries(world.rooms)) {
  const b = document.createElement("button");
  b.className = "room-label";
  b.textContent = room.name;
  b.title = "前往" + room.name;
  b.style.left = (room.label[0] / 480) * 100 + "%";
  b.style.top = (room.label[1] / 300) * 100 + "%";
  b.onclick = () => {
    chime(330);
    game.visit(key);
  };
  $("labels").append(b);
}
const stations = $("station-labels");
const placed = new Set();
for (const [i, action] of activities.entries()) {
  if (placed.has(action.to)) continue;
  placed.add(action.to);
  const object = world.objects[action.to],
    button = document.createElement("button");
  button.className = "room-label station";
  button.textContent = activities
    .filter((a) => a.to === action.to)
    .map((a) => a.title)
    .join(" / ");
  const [x1, y1, x2, y2] = object.bounds;
  button.style.left = ((x1 + x2) / 2 / 480) * 100 + "%";
  button.style.top = ((y1 + y2) / 2 / 300) * 100 + "%";
  button.onclick = () => game.explore(i);
  stations.append(button);
}
$("stations").onclick = () => {
  stations.hidden = !stations.hidden;
  $("labels").hidden = !stations.hidden;
  $("stations").setAttribute("aria-pressed", !stations.hidden);
};
$("schedule").style.setProperty("--activities", activities.length);
for (const [i, a] of activities.entries()) {
  const b = document.createElement("button");
  b.className = "activity";
  b.innerHTML = icon(a.icon);
  const slot = document.createElement("span"),
    title = document.createElement("span");
  slot.className = "slot";
  slot.textContent = world.objects[a.to].name;
  title.className = "act-title";
  title.textContent = a.title;
  b.append(slot, title);
  b.title = "去" + world.rooms[world.objects[a.to].room].name + "看看" + slot.textContent;
  b.onclick = () => {
    chime(440);
    game.explore(i);
  };
  $("schedule").append(b);
}
let lastLight = null,
  lastPaused = null,
  lastReasonText = null;
function sync(state) {
  const a = activities[state.idx];
  const room = a ? world.rooms[world.objects[a.to].room].name : world.rooms[state.room].name;
  $("clock").textContent = clockText(state.minute);
  const light =
    state.minute < 360
      ? "深夜"
      : state.minute < 480
        ? "清晨"
        : state.minute < 720
          ? "上午"
          : state.minute < 1020
            ? "午后"
            : state.minute < 1140
              ? "傍晚"
              : "夜晚";
  if (light !== lastLight) {
    $("sky").textContent = "模拟 · " + light;
    $("sky-icon").innerHTML = icon(["夜晚", "深夜"].includes(light) ? "moon" : "sun");
    lastLight = light;
  }
  $("resident-status").textContent = a
    ? (state.walking ? "正前往" : "") + room + " · " + a.title
    : room + " · " + (state.failure || "在想下一步");
  $("host-tag").textContent = a
    ? resident.name + " · " + (state.walking ? "去" + world.objects[a.to].name : a.title)
    : resident.name + " · 想一想";
  $("next-choice").disabled = state.thinking || state.walking;
  $("next-choice").textContent = state.thinking ? "正在想…" : state.failure ? "重试" : "让 Leo 再选";
  if (state.reason !== lastReasonText) {
    lastReasonText = state.reason;
    $("ask-reason").hidden = !state.reason;
    const round = $("round-reason");
    round.hidden = !state.reason;
    round.textContent = state.reason ? "本轮理由：" + state.reason : "";
  }
  $("guest-status").textContent =
    performance.now() < visitUntil
      ? visitText
      : state.guestActive
        ? "你在" + world.rooms[state.guestRoom].name
        : "你在院门口";
  $("enter").querySelector("span").textContent =
    !state.guestActive || state.guestRoom === "garden" ? "进屋走走" : "去庭院";
  $("speed").textContent = state.rate + "×";
  $("speed").title = "当前 " + state.rate + " 倍速，点击切换";
  if (state.paused !== lastPaused) {
    $("pause").innerHTML = icon(state.paused ? "play" : "pause");
    const label = state.paused ? "继续模拟时间" : "暂停模拟时间";
    $("pause").setAttribute("aria-label", label);
    $("pause").title = label;
    lastPaused = state.paused;
  }
  if (state.idx !== previousIndex) {
    [...$("schedule").children].forEach((el, i) => {
      el.classList.toggle("active", i === state.idx);
      el.setAttribute("aria-pressed", i === state.idx);
    });
    const bar = $("schedule"),
      active = bar.children[state.idx];
    if (active && bar.scrollWidth > bar.clientWidth) {
      bar.scrollLeft +=
        active.getBoundingClientRect().left -
        bar.getBoundingClientRect().left -
        bar.clientWidth / 2 +
        active.offsetWidth / 2;
    }
    previousIndex = state.idx;
  }
}
let visitTimer, inspectionTimer;
function onInspect(detail) {
  const note = $("inspection");
  note.textContent = detail;
  note.hidden = false;
  clearTimeout(inspectionTimer);
  inspectionTimer = setTimeout(() => {
    note.hidden = true;
  }, 5500);
}

function onVisit(s) {
  $("inspection").hidden = true;
  visitText = s;
  visitUntil = performance.now() + 3700;
  $("guest-status").textContent = s;
  clearTimeout(visitTimer);
  visitTimer = setTimeout(() => sync(game.state()), 3750);
}
const tag = $("host-tag");
tag.onclick = chatFocus;
let lastTag = "";
function onOwner(x, y) {
  const key = x + "," + y;
  if (key !== lastTag) {
    tag.style.left = (x / 480) * 100 + "%";
    tag.style.top = (y / 300) * 100 + "%";
    lastTag = key;
  }
}
game = createGame($("scene"), world, {
  onState: sync,
  onVisit,
  onChat: chatFocus,
  onOwner,
  onInspect,
  onDecision(time, title, reason) {
    const line = document.createElement("li");
    const when = document.createElement("time");
    when.textContent = time;
    const activity = document.createElement("strong");
    activity.textContent = title;
    const note = document.createElement("span");
    note.textContent = reason;
    line.append(when, activity, note);
    const list = $("choices");
    list.prepend(line);
    if (list.children.length > 5) list.lastElementChild.remove();
  },
  onJump() {
    $("choices").replaceChildren();
  },
});
$("next-choice").onclick = () => game.chooseNext();
$("period").onchange = (e) => {
  if (e.target.value) game.jumpTime(e.target.value);
  e.target.value = "";
};
$("enter").onclick = () => {
  chime(330);
  const st = game.state();
  game.visit(!st.guestActive || st.guestRoom === "garden" ? "living" : "garden");
};
$("pause").onclick = () => game.togglePause();
$("speed").onclick = () => game.speed();

const history = [];
let busy = false;
const log = $("messages"),
  field = $("question"),
  form = $("composer");
const greeting = log.firstElementChild.cloneNode(true);
function bubble(text, kind) {
  const el = document.createElement("div");
  el.className = "message " + kind;
  el.textContent = text;
  log.append(el);
  log.scrollTop = log.scrollHeight;
  return el;
}
function composerState() {
  $("send").disabled = busy || !field.value.trim();
  $("reset").disabled = busy || log.children.length <= 1;
  for (const b of document.querySelectorAll("#visit button, #ask-reason")) b.disabled = busy;
}
async function ask(question, retryEl = null, scene = game.state(), intent = "chat") {
  const text = question.trim();
  if (!text || busy) return;
  busy = true;
  if (retryEl) retryEl.remove();
  else bubble(text, "you");
  if (field.value.trim() === text) field.value = "";
  composerState();
  chime(392);
  const pending = bubble("Leo 正在想…", "pending");
  const delay = setTimeout(() => {
    pending.textContent = "Leo 还在想…";
  }, 4500);
  try {
    const result = await chatWithOwner({
      question: text, history, minute: scene.minute,
      room: scene.room, choice: scene.choice, reason: scene.reason, intent,
    });
    const answer = typeof result === "string" ? result : result?.answer;
    if (typeof answer !== "string" || !answer.trim()) throw new Error("Leo 没有回应，请重试。");
    pending.remove();
    const message = bubble(answer, "owner");
    if (Array.isArray(result?.sources) && result.sources.length) {
      const evidence = document.createElement("details");
      const summary = document.createElement("summary");
      summary.textContent = "查看本轮查阅记录";
      evidence.append(summary);
      for (const source of result.sources) {
        const entry = document.createElement("p");
        entry.textContent = source;
        evidence.append(entry);
      }
      message.append(evidence);
    }
    rememberAnswer(text, answer);
    chime(523);
  } catch (err) {
    pending.remove();
    const message =
      err instanceof TypeError || err instanceof SyntaxError || !err?.message
        ? "自由对话服务暂时没有回应，请稍后重试。"
        : err.message;
    const el = bubble(message, "error");
    const retry = document.createElement("button");
    retry.textContent = "重试";
    retry.onclick = () => ask(text, el, scene, intent);
    el.append(retry);
  } finally {
    clearTimeout(delay);
    busy = false;
    composerState();
  }
}

mountVisit(world.visitQuestions, question => void ask(question, null, game.state(), "suggestion"));

field.addEventListener("input", composerState);
field.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
    e.preventDefault();
    if (!busy) form.requestSubmit();
  }
});
form.onsubmit = (e) => {
  e.preventDefault();
  void ask(field.value.trim());
};
function rememberAnswer(question, answer) {
  history.push({ question, answer });
  if (history.length > 8) history.shift();
}

$("ask-reason").onclick = () => {
  const { reason } = game.state();
  if (!reason || busy) return;
  const question = "你为什么选了现在这个活动？";
  bubble(question, "you");
  bubble(reason, "owner");
  rememberAnswer(question, reason);
  composerState();
};
$("reset").onclick = () => {
  history.length = 0;
  log.replaceChildren(greeting.cloneNode(true));
  field.value = "";
  composerState();
  field.focus({ preventScroll: true });
};
