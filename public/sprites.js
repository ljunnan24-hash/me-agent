// Original indexed-pixel artwork. The same palette identifies the host in both views.
const ink = {
  x: "#263237",
  h: "#453947",
  H: "#69505a",
  k: "#352d37",
  s: "#e0a578",
  S: "#f4c799",
  l: "#ffe0af",
  r: "#c67c70",
  a: "#c38737",
  A: "#ffc564",
  g: "#386761",
  G: "#549582",
  L: "#82b49a",
  w: "#f7e2b7",
  b: "#455268",
  B: "#354351",
  p: "#9273a7",
  P: "#ba9bc8",
};
function stamp(ctx, rows, x, y, palette = ink) {
  rows.forEach((line, j) =>
    [...line].forEach((c, i) => {
      if (palette[c]) {
        ctx.fillStyle = palette[c];
        ctx.fillRect(x + i, y + j, 1, 1);
      }
    }),
  );
}
const head = [
  ".....xxxxxx.....",
  "...xxHHhhhhxx...",
  "..xhHHhhhHhhkx..",
  ".xhHhhhAAAhhhkx.",
  ".xhkhhAhhHAhhkx.",
  ".xkhkkhSSSSAkkx.",
  ".xAshSSlSSlSAax.",
  ".xAAssxSSxSSAAx.",
  "..xassSSSSrsax..",
  "...xxsSSsrSxx...",
  ".....xsssSx.....",
  "......xwwx......",
];
const backHead = [
  ".....xxxxxx.....",
  "...xxHHhhhhxx...",
  "..xhHhhhhHhhkx..",
  ".xhhhhhAAAhhhkx.",
  ".xhhkhAhhhAhhkx.",
  ".xkkkhkkkkkAkkx.",
  ".xAAhkhkhkkhAax.",
  ".xAAhhhhhhhkAAx.",
  "..xakhkkkkkkax..",
  "...xxkkkkkkxx...",
  ".....xssssx.....",
  "......xwwx......",
];
const coat = [
  "....xGGwwGGx....",
  "...xLGGwwGGLx...",
  "..xGGLGgwGGGGx..",
  "..xGGGGgwGGGGx..",
  "..xsxGGgwGGxsx..",
  "..xSxGGggGGxSx..",
  "...xxGgggGGxx...",
  "....xBBBBBBx....",
];
const guestPalette = {
  ...ink,
  A: "#c3acdc",
  a: "#9879ab",
  G: "#bd8661",
  L: "#e5ad7e",
  g: "#906650",
  H: "#9779ae",
  h: "#896c9f",
  k: "#775885",
};
export function drawPerson(ctx, person, time, guest = false) {
  const walking = person.walking;
  const phase = Math.floor(time * 6) % 4;
  const idleLift = !walking && person.pose === "note" && Math.sin(time * 4) > 0.4;
  const up = (walking && phase % 2 === 1) || idleLift ? -1 : 0;
  const face = person.facing ?? "down";
  const x = Math.round(person.x) - 8,
    y = Math.round(person.y) - 24;
  ctx.fillStyle = "#312d4054";
  ctx.fillRect(x + 2, y + 22, 13, 3);
  ctx.fillRect(x + 4, y + 24, 9, 1);
  const palette = guest || person.appearance === "lavender" ? guestPalette : ink;
  ctx.save();
  if (face === "left") {
    ctx.translate(2 * x + 16, 0);
    ctx.scale(-1, 1);
  }
  const shift = face === "left" || face === "right" ? 1 : 0;
  stamp(ctx, face === "up" ? backHead : head, x + shift, y + up, palette);
  if (face !== "up" && Math.floor(time * 1.7) % 9 === 0) {
    ctx.fillStyle = ink.s;
    ctx.fillRect(x + 6 + shift, y + 7 + up, 1, 1);
    ctx.fillRect(x + 9 + shift, y + 7 + up, 1, 1);
  }
  if (person.pose === "sleep") {
    ctx.fillStyle = ink.k;
    ctx.fillRect(x + 6, y + 8, 2, 1);
    ctx.fillRect(x + 10, y + 8, 2, 1);
    ctx.fillStyle = "#ca8987";
    ctx.fillRect(x + 1, y + 11, 15, 2);
    ctx.restore();
    return;
  }
  stamp(ctx, coat, x, y + 11 + up, palette);
  if (guest && face === "up") {
    ctx.fillStyle = "#ad91bc";
    ctx.fillRect(x + 5, y + 13 + up, 6, 5);
    ctx.fillStyle = "#6f597f";
    ctx.fillRect(x + 6, y + 16 + up, 4, 1);
  }
  if (person.pose === "idea") {
    const nudge = Math.sin(time * 5) > 0.2 ? 1 : 0;
    ctx.fillStyle = ink.s;
    ctx.fillRect(x + 12 + nudge, y + 11, 3, 3);
    ctx.fillStyle = "#f6dca5";
    ctx.fillRect(x + 14 + nudge, y + 7, 1, 5);
  }
  const step = walking ? (phase < 2 ? 1 : -1) : 0;
  for (const [leg, swing] of [
    [5, step],
    [9, -step],
  ]) {
    ctx.fillStyle = ink.B;
    ctx.fillRect(x + leg, y + 19 + up, 3, 4 + swing);
    ctx.fillStyle = ink.x;
    ctx.fillRect(x + leg - 1, y + 22 + up + swing, 4, 2);
    ctx.fillStyle = "#c7a88b";
    ctx.fillRect(x + leg - 1, y + 23 + up + swing, 3, 1);
  }
  ctx.restore();
}
const portrait = [
  "...........xxxxxxxx.............",
  "........xxxHHHHhhhhxxx..........",
  "......xxHHHHHHHHhhhhhxx.........",
  ".....xHHHHHhhhHHHhhhkhhx........",
  "....xHHHHhhhhhhhhAAAakhhx.......",
  "...xHHHhhhhhkhhhAAAAAAhkhx......",
  "...xHHhHHhkkkkkAAhkkAAAhkx......",
  "..xHHhhhkkhhkkAkhhhkkAAAhkx.....",
  "..xhHhhkhhHkAhhkkkSSSkAAhkx.....",
  "..xhhkkhhkkAhkkSSSllSSkAAkx.....",
  "..xkhkkhkhAhkSSSSSSSSShAAkx.....",
  "..xkkhhAkhkSSlSSSlSSSSSAAkx.....",
  "..xkhAAAhkSSSSSSSSSSSSSAaax.....",
  "..xkAAAAsSSSxxSSSSxxSSAAAax.....",
  "...xAAaasSSSxxSSSSxxSSAAAax.....",
  "...xAAaasSSSSSSSSSSSSSAAaax.....",
  "...xAaaasSSSrSSSSSSrrSAaax......",
  "....xaaassSSSSSsSSSSSssxx.......",
  "......xxssSSSSSSSSSSssx.........",
  ".......xsssSSSrssSSssx..........",
  "........xxssSSSSSSsxx...........",
  "..........xsssSSssx.............",
  ".......xxxGxsssssxGxxx..........",
  ".....xxLLGGGxwwwxGGGLLxx........",
  "....xLLGGGGGxwwwxGGGGGLLx.......",
  "...xLLGGGLLGGxwxGGLLGGGLLx......",
  "..xGGGGGLLGGGxwxGGGLLGGGGLx.....",
  ".xGGGGGGGGGGGxwxGGGGGGGGGGLx....",
  ".xGGGGGGGGGGGxwxGGGGGGGGGGLx....",
  "xGGGggGGGGGGGxwxGGGGGggGGGGLx...",
  "xGGgggGGGGGGGxwxGGGGGgggGGGLx...",
  "xGggggGGGGGGGxwxGGGGGggggGGLx...",
];
export function paintPortrait(canvas) {
  canvas.width = canvas.height = 40;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#d1d9ae";
  ctx.fillRect(0, 0, 40, 40);
  ctx.fillStyle = "#c4cda4";
  for (let i = -40; i < 40; i += 6) for (let j = 0; j < 40; j++) ctx.fillRect(i + j, j, 2, 1);
  stamp(ctx, portrait, 5, 8);
}
