import { drawScene, furnitureObstacles } from "./scene.js";
import { drawPerson } from "./sprites.js";
import { chooseActivity } from "./policy.js";

const WIDTH = 480,
  HEIGHT = 300,
  GRID = 3;
const COLS = WIDTH / GRID,
  ROWS = HEIGHT / GRID;
function between(n, a, b) {
  return n >= a && n <= b;
}
function walkable(x, y) {
  if (!between(x, 55, 424) || !between(y, 70, 281)) return false;
  if (y >= 238) return between(x, 302, 333) || (y >= 254 && between(x, 199, 339));
  if (y >= 229 && !between(x, 305, 333)) return false;
  if (between(x, 234, 246) && !between(y, 101, 120) && !between(y, 180, 200)) return false;
  if (between(y, 136, 150) && !between(x, 156, 180) && !between(x, 307, 330)) return false;
  return !furnitureObstacles.some(
    ([a, b, w, h]) => between(x, a - 3, a + w + 2) && between(y, b - 1, b + h + 1),
  );
}
const grid = Uint8Array.from({ length: COLS * ROWS }, (_, i) =>
  walkable((i % COLS) * GRID, Math.floor(i / COLS) * GRID),
);
function xy(i) {
  return [(i % COLS) * GRID, Math.floor(i / COLS) * GRID];
}
function nearest(x, y) {
  let best = -1,
    distance = Infinity;
  for (let i = 0; i < grid.length; i++)
    if (grid[i]) {
      const [px, py] = xy(i),
        d = (x - px) ** 2 + (y - py) ** 2;
      if (d < distance) {
        best = i;
        distance = d;
      }
    }
  return best;
}
function clearLine(a, b) {
  const length = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]));
  for (let i = 1; i <= length; i++)
    if (!walkable(a[0] + ((b[0] - a[0]) * i) / length, a[1] + ((b[1] - a[1]) * i) / length))
      return false;
  return true;
}
function getRoute(start, end) {
  const first = nearest(...start),
    last = nearest(...end);
  const parents = new Int32Array(grid.length).fill(-1);
  const queue = [first];
  parents[first] = first;
  for (let j = 0; j < queue.length && parents[last] < 0; j++) {
    const i = queue[j];
    for (const n of [i - 1, i + 1, i - COLS, i + COLS]) {
      if (grid[n] && parents[n] === -1) {
        queue.push(n);
        parents[n] = i;
      }
    }
  }
  if (parents[last] < 0) return [];
  const path = [xy(last)];
  for (let i = last; i !== first; ) {
    i = parents[i];
    path.push(xy(i));
  }
  path.reverse();
  if (walkable(...end)) path.push(end);
  const smooth = [];
  for (let i = 0; i < path.length; ) {
    let next = i;
    while (next + 1 < path.length && clearLine(smooth.at(-1) || start, path[next + 1])) next++;
    smooth.push(path[next]);
    i = next + 1;
  }
  return smooth;
}
function pointPerson(person, target) {
  person.route = getRoute([person.x, person.y], target);
  person.walking = person.route.length > 0;
}
function advance(person, dt, speed) {
  let distance = dt * speed;
  while (person.route.length && distance > 0) {
    const [x, y] = person.route[0],
      dx = x - person.x,
      dy = y - person.y,
      d = Math.hypot(dx, dy);
    if (d > 0.1)
      person.facing =
        Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up";
    if (d <= distance) {
      person.x = x;
      person.y = y;
      person.route.shift();
      distance -= d;
    } else {
      person.x += (dx / d) * distance;
      person.y += (dy / d) * distance;
      distance = 0;
    }
  }
  person.walking = person.route.length > 0;
}
function contains([x1, y1, x2, y2], x, y) {
  return x >= x1 && x < x2 && y >= y1 && y < y2;
}
const minutes = (s) => {
  const [h, m] = s.split(":").map(Number);
  return h * 60 + m;
};
export const clockText = (m) =>
  [Math.floor(m / 60), Math.floor(m % 60)].map((n) => String(n).padStart(2, "0")).join(":");
function spark(ctx, person, time, effect) {
  if (person.walking) return;
  const x = Math.round(person.x) + 9,
    y = Math.round(person.y) - 24 - (Math.floor(time * 2) % 3);
  ctx.fillStyle = "#383d46";
  if (effect === "ball") {
    const bounce = Math.round(Math.abs(Math.sin(time * 3)) * 9);
    ctx.fillStyle = "#674633";
    ctx.fillRect(x, y + 17 - bounce, 6, 6);
    ctx.fillStyle = "#e39750";
    ctx.fillRect(x + 1, y + 18 - bounce, 4, 4);
    ctx.fillStyle = "#925c34";
    ctx.fillRect(x + 3, y + 17 - bounce, 1, 6);
  } else if (effect === "game" || effect === "phone") {
    const phone = effect === "phone";
    const width = phone ? 5 : 10,
      height = phone ? 8 : 5;
    ctx.fillStyle = "#243a3f";
    ctx.fillRect(x - 12, y + 13, width, height);
    ctx.fillStyle = phone
      ? ["#db8490", "#83abba", "#e3ae69"][Math.floor(time / 1.4) % 3]
      : "#97c9b0";
    ctx.fillRect(x - 11, y + 14, width - 2, height - 2);
    ctx.fillStyle = "#eff0b3";
    ctx.fillRect(x - 11 + (Math.floor(time * 2) % (width - 3)), y + 15, 2, 1);
  } else if (effect === "meal") {
    ctx.fillStyle = "#d7ad70";
    ctx.fillRect(x - 8, y + 13, 7, 3);
    ctx.fillStyle = "#ffedce";
    ctx.fillRect(x - 9, y + 12, 9, 2);
    ctx.fillStyle = "#584736";
    ctx.fillRect(x - 4, y + 8, 1, 4);
  } else if (effect === "note" || effect === "sleep") {
    if (effect === "note") {
      ctx.fillRect(x + 2, y - 5, 2, 8);
      ctx.fillRect(x + 4, y - 5, 3, 2);
      ctx.fillRect(x, y + 1, 4, 2);
      ctx.fillStyle = "#ffca6c";
      ctx.fillRect(x + 2, y - 4, 1, 6);
      ctx.fillRect(x, y + 1, 3, 1);
    } else {
      ctx.fillRect(x, y - 3, 5, 1);
      ctx.fillRect(x + 3, y - 2, 1, 1);
      ctx.fillRect(x + 2, y - 1, 1, 1);
      ctx.fillRect(x + 1, y, 1, 1);
      ctx.fillRect(x, y + 1, 5, 1);
    }
  } else if (effect === "steam") {
    ctx.fillStyle = "#fff0cc";
    const sip = Math.sin(time * 1.7) > 0.55 ? -3 : 0;
    ctx.fillRect(x - 4, y + 12 + sip, 5, 3);
    ctx.fillRect(x + 1, y + 12 + sip, 2, 2);
    ctx.fillRect(x, y + 4, 1, 2);
    ctx.fillRect(x + 1, y + 2, 1, 2);
  } else if (effect === "page") {
    ctx.fillStyle = "#92594d";
    ctx.fillRect(x - 9, y + 13, 10, 5);
    ctx.fillStyle = "#f4d899";
    ctx.fillRect(x - 8, y + 12, 3, 4);
    ctx.fillRect(x - 4, y + 12, 4, 4);
  } else if (Math.sin(time * 1.4) > 0.45) {
    ctx.fillStyle = "#f8d789";
    ctx.fillRect(x, y - 2, 1, 5);
    ctx.fillRect(x - 2, y, 5, 1);
  }
}
export function createGame(canvas, world, callbacks) {
  const ctx = canvas.getContext("2d", { alpha: false });
  const resident = world.characters.find((c) => c.id === world.resident);
  const ids = resident.activities;
  const activities = ids.map((id) => world.activities[id]);
  const roomAt = (x, y) =>
    Object.entries(world.rooms).find(([, r]) => r.bounds && contains(r.bounds, x, y))?.[0] ||
    "garden";
  let minute = minutes(world.startTime),
    rate = 1,
    paused = false,
    guestActive = false,
    last = 0,
    visual = 0,
    uiKey = "",
    idx = -1,
    frameId = 0;
  let guestTarget = null,
    offsetX = 0,
    offsetY = 0,
    strollWait = 0,
    strollIndex = 0;
  let travelling = false,
    ownerDraw = { x: 0, y: 0 };

  const person = (x, y) => ({ x, y, route: [], walking: false, facing: "down" });
  const owner = person(...world.rooms.kitchen.entry),
    guest = person(...world.objects.gate.spot);
  let decision = null,
    thinking = false,
    failure = "",
    spent = 0,
    generation = 0;
  let retryAt = 0,
    recent = [];
  const idle = { effect: "idle", to: "table" };
  const state = () => ({
    minute: Math.floor(minute),
    choice: decision?.activity ?? null,
    reason: decision?.reason ?? "",
    thinking,
    failure,
    idx,
    rate,
    paused,
    walking: travelling && owner.walking,
    room: roomAt(owner.x, owner.y),
    guestActive,
    guestRoom: roomAt(guest.x, guest.y),
  });
  function renderState(force = false) {
    const s = state(),
      key = JSON.stringify(s);
    if (force || key !== uiKey) {
      callbacks.onState(s);
      uiKey = key;
    }
  }
  async function chooseNext() {
    if (thinking) return;
    if (decision) {
      recent.push({ choice: decision.activity, spent: Math.min(1440, Math.floor(spent)) });
      recent = recent.slice(-10);
    }
    thinking = true;
    failure = "";
    decision = null;
    idx = -1;
    owner.route = [];
    owner.walking = travelling = false;
    const version = ++generation;
    renderState(true);
    try {
      // A short beat keeps "thinking", arriving and the clock as one readable round.
      await new Promise((resolve) => setTimeout(resolve, 260));
      if (version !== generation) return;
      const next = chooseActivity({ minute: Math.floor(minute), recent, ids, world });
      if (version !== generation) return;
      const nextIndex = ids.indexOf(next.activity);
      if (nextIndex < 0 || !(next.minutes > 0) || !next.reason) throw new Error();
      idx = nextIndex;
      decision = next;
      spent = 0;
      strollWait = 0;
      pointPerson(owner, world.objects[activities[idx].to].spot);
      travelling = owner.walking;
      callbacks.onDecision(clockText(minute), activities[idx].title, next.reason);
    } catch {
      if (version !== generation) return;
      failure = "这一轮没选好，点击重试";
      retryAt = performance.now() + 12000;
    } finally {
      if (version === generation) {
        thinking = false;
        renderState(true);
      }
    }
  }
  function jumpTime(value) {
    generation++;
    minute = minutes(value) % 1440;
    recent = [];
    decision = null;
    thinking = false;
    callbacks.onJump();
    void chooseNext();
  }
  function describe(object) {
    const uses = activities.filter((a) => world.objects[a.to] === object).map((a) => a.title);
    return uses.length
      ? object.name + " · " + uses.join(" / ") + "。 " + object.detail
      : object.detail;
  }
  function walkGuest(end, detail = null) {
    guestActive = true;
    guestTarget = { end, detail };
    pointPerson(guest, end);
    renderState(true);
  }
  function visit(id) {
    walkGuest(world.rooms[id].entry);
    callbacks.onVisit("正前往" + world.rooms[id].name);
  }
  function frame(t) {
    const dt = last ? Math.min((t - last) / 1000, 0.12) : 0;
    last = t;
    visual += dt;
    if (!paused && !thinking) {
      // Crossing one room should take seconds on screen, not hours on the house clock.
      const elapsed = dt * (travelling ? 0.25 : 2 * rate);
      if (decision) {
        minute = (minute + elapsed) % 1440;
        if (!travelling) spent += elapsed;
        if (spent >= decision.minutes) void chooseNext();
      } else if (t >= retryAt) {
        void chooseNext();
      }
    }
    advance(owner, dt, 42 * Math.min(2, Math.sqrt(rate)));
    advance(guest, dt, 58);
    const action = activities[idx] ?? idle;
    const effect = action.effect,
      object = world.objects[action.to];
    const stroll = object.walk;
    if (!owner.walking) {
      travelling = false;
      owner.facing = ["idea", "tft"].includes(effect) ? "up" : "down";
      if (stroll?.length && !paused) {
        strollWait += dt;
        if (strollWait > 2.8) {
          pointPerson(owner, stroll[strollIndex++ % stroll.length]);
          strollWait = 0;
        }
      }
    }
    // Ease into the bed and armchair from walkable interaction points.
    const sit =
      !owner.walking && ["sleep", "page", "game", "phone"].includes(effect) && object.rest;
    const toward = (value, goal) =>
      value + Math.sign(goal - value) * Math.min(Math.abs(goal - value), dt * 78);
    offsetX = toward(offsetX, sit ? object.rest[0] - object.spot[0] : 0);
    offsetY = toward(offsetY, sit ? object.rest[1] - object.spot[1] : 0);
    const settling = sit && Math.abs(owner.x + offsetX - object.rest[0]) > 4;
    ownerDraw = {
      ...owner,
      x: owner.x + offsetX,
      y: owner.y + offsetY,
      appearance: resident.appearance,
      pose: owner.walking || settling ? "" : effect,
    };
    callbacks.onOwner(Math.round(ownerDraw.x), Math.round(ownerDraw.y) - 26);

    if (guestTarget && !guest.walking) {
      callbacks.onVisit("你到了" + world.rooms[roomAt(guest.x, guest.y)].name);
      if (guestTarget.detail) callbacks.onInspect(guestTarget.detail);
      guestTarget = null;
    }
    drawScene(ctx, { minute, time: visual });
    if (!travelling && action.to === "desk") {
      ctx.fillStyle = "#354b4d";
      ctx.fillRect(313, 58, 17, 8);
      const pulse = Math.floor(visual * 2);
      if (effect === "tft") {
        for (let i = 0; i < 6; i++) {
          ctx.fillStyle = i % 2 ? "#e1ac64" : "#93bab9";
          ctx.fillRect(314 + (i % 3) * 5 + ((pulse + i) % 2), 59 + Math.floor(i / 3) * 3, 2, 2);
        }
      } else {
        ctx.fillStyle = "#a6c6b1";
        ctx.fillRect(314, 59, 10, 1);
        ctx.fillRect(314, 61, 5 + (pulse % 7), 1);
        ctx.fillRect(314, 64, 3 + (pulse % 5), 1);
      }
    }
    if (guestTarget && guest.walking) {
      const [tx, ty] = guestTarget.end;
      ctx.strokeStyle = "#ffffc6";
      ctx.lineWidth = 1;
      ctx.strokeRect(Math.round(tx) - 3, Math.round(ty) - 1, 6, 2);
    }
    const people = guestActive
      ? [
          { p: ownerDraw, g: false },
          { p: guest, g: true },
        ].sort((a, b) => a.p.y - b.p.y)
      : [{ p: ownerDraw, g: false }];
    for (const { p, g } of people) {
      drawPerson(ctx, p, visual, g);
      if (!g && idx >= 0) spark(ctx, p, visual, effect);
    }
    renderState();
    frameId = requestAnimationFrame(frame);
  }
  canvas.addEventListener("click", (e) => {
    const r = canvas.getBoundingClientRect(),
      x = ((e.clientX - r.left) * WIDTH) / r.width,
      y = ((e.clientY - r.top) * HEIGHT) / r.height;
    if (Math.abs(x - ownerDraw.x) < 12 && y > ownerDraw.y - 31 && y < ownerDraw.y + 4) {
      callbacks.onChat();
      return;
    }
    const nearby = Object.values(world.objects).filter((o) => o.room === roomAt(x, y));
    const near =
      nearby.find((o) => o.bounds && contains(o.bounds, x, y)) ||
      nearby.find((o) => Math.hypot(o.spot[0] - x, o.spot[1] - y) < 18);
    if (near) {
      const [ox, oy] = near.spot;
      const offset = Math.hypot(ox - owner.x, oy - owner.y) < 18 && walkable(ox + 14, oy + 2);
      walkGuest(offset ? [ox + 14, oy + 2] : near.spot, describe(near));
      callbacks.onVisit("去看看" + near.name);
    } else {
      const dest = xy(nearest(x, y));
      walkGuest(dest);
      callbacks.onVisit("沿着小径走走");
    }
  });
  canvas.addEventListener("keydown", (e) => {
    if (["Enter", " "].includes(e.key)) {
      e.preventDefault();
      callbacks.onChat();
      return;
    }
    const directions = {
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
    };
    if (!directions[e.key]) return;
    e.preventDefault();
    guestActive = true;
    guestTarget = null;
    const [dx, dy] = directions[e.key],
      end = [guest.x + dx * 7, guest.y + dy * 7];
    if (clearLine([guest.x, guest.y], end)) pointPerson(guest, end);
    renderState(true);
  });
  frameId = requestAnimationFrame(frame);
  return {
    state,
    visit,
    chooseNext,
    jumpTime,
    explore(i) {
      const activity = activities[i],
        object = world.objects[activity.to];
      const [x, y] = object.spot;
      const beside = Math.hypot(x - owner.x, y - owner.y) < 18 && walkable(x + 14, y + 2);
      walkGuest(beside ? [x + 14, y + 2] : object.spot, describe(object));
      callbacks.onVisit("去看看" + object.name);
    },
    togglePause() {
      paused = !paused;
      renderState(true);
    },
    speed() {
      rate = rate === 1 ? 4 : rate === 4 ? 12 : 1;
      renderState(true);
    },
    stop() {
      generation++;
      cancelAnimationFrame(frameId);
    },
  };
}
