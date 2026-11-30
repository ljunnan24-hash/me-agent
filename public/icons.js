const paths = {
  house: "M2 9h2V7h2V5h2V3h4v2h2v2h2v2h2v2h-3v7H5v-7H2z M8 12v6h4v-6z",
  sun: "M9 1h2v3H9z M9 16h2v3H9z M1 9h3v2H1z M16 9h3v2h-3z M3 3h2v2H3z M15 3h2v2h-2z M3 15h2v2H3z M15 15h2v2h-2z M7 6h6v1h1v6h-1v1H7v-1H6V7h1z",
  moon: "M9 2H6v2H4v3H3v5h1v3h3v2h6v-1h3v-2h2v-3h-2v2h-5v-1H9v-2H7V6h1V4h1z",
  cup: "M3 7h11v1h3v1h1v4h-2v1h-3v2h-2v1H6v-1H4v-2H3z M14 10v2h2v-2z M2 18h14v1H2z M6 2h2v3H6z M10 1h2v3h-2z",
  ball: "M6 2h8v2h2v2h2v8h-2v2h-2v2H6v-2H4v-2H2V6h2V4h2z M9 4v5H5v2h4v5h2v-5h4V9h-4V4z",
  phone: "M5 1h10v2h1v14h-1v2H5v-2H4V3h1z M6 4v11h8V4z M9 16v1h2v-1z",
  desk: "M2 3h16v11h-7v2h4v2H5v-2h4v-2H2z M4 5v7h12V5z",
  leaf: "M15 2h3v5h-1v4h-2v2h-3v2H8v-1H7v2H5v2H3v-3h2v-2h2v-2h2V9h2V7H9v2H7v2H5V7h2V5h3V3h5z",
  disc: "M7 2h6v1h3v2h2v3h1v5h-2v3h-2v2h-3v1H7v-2H4v-2H2v-4H1V8h2V5h2V3h2z M8 8v5h5V8z M10 10h1v1h-1z",
  book: "M2 4h5v1h3v1h1V5h2V4h5v12h-5v1h-2v1H9v-1H7v-1H2z M4 6v8h4v1h1V7H7V6z M12 7v8h1v-1h3V6h-3v1z",
  play: "M5 3h2v1h2v2h3v2h3v1h2v2h-2v1h-3v2H9v2H7v1H5z",
  pause: "M4 4h4v12H4z M12 4h4v12h-4z",
  chat: "M2 3h16v11h-7l-5 4v-4H2z M5 7v2h2V7z M9 7v2h2V7z M13 7v2h2V7z",
  send: "M2 2l17 8-17 8 2-7 8-1-8-1z",
  sound: "M2 8h4l5-5v14l-5-5H2z M13 7h2v6h-2z M16 5h2v10h-2z",
  mute: "M2 8h4l5-5v14l-5-5H2z M13 8h2v1h1V8h2v2h-2v1h2v2h-2v-1h-1v1h-2v-2h2v-1h-2z",
  help: "M4 2h12v2h2v12h-2v2H4v-2H2V4h2z M4 4v12h12V4z M7 6h6v4h-2v2H9V9h2V8H7z M9 13h2v2H9z",
  pin: "M6 2h8v2h2v7h-2v3h-2v3h-2v2H9v-3H7v-3H5v-2H4V5h2z M8 6v4h4V6z",
  walk: "M10 1h3v3h-3z M8 5h5v4h2v2h3v2h-4v-1h-2v-2h-1v3h2v2h1v4h-3v-4H9v-1H8v3H7v2H4v-3h2v-4h2V8H7v2H5v2H3V9h2V7h2V5z",
  clock:
    "M5 2h10v2h2v2h1v8h-2v2h-2v2H6v-2H4v-2H2V6h2V4h1z M6 5v1H5v8h2v1h6v-1h2V6h-2V5z M9 6h2v4h3v2H9z",
  close: "M3 4l1-1 6 6 6-6 1 1-6 6 6 6-1 1-6-6-6 6-1-1 6-6z",
  flag: "M3 2h2v1h12v8H5v7H3z",
  enter: "M3 9h9V4h2v2h2v2h2v4h-2v2h-2v2h-2v-5H3z",
  compare:
    "M2 2h7v16H2z M4 4v12h3V4z M5 7h1v1H5z M5 10h1v1H5z M11 2h7v16h-7z M13 4v12h3V4z M14 7h1v1h-1z M14 10h1v1h-1z",
};
export function icon(name) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" fill-rule="evenodd"><path d="' +
    (paths[name] || paths.house) +
    '"/></svg>'
  );
}
export function decorate(root = document) {
  root.querySelectorAll("[data-icon]").forEach((el) => {
    el.innerHTML = icon(el.dataset.icon);
  });
}
