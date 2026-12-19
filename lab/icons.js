export const marks = {
  crop: "M6 2v16h16M2 6h16v16",
  layers: "M12 3 2 8l10 5 10-5ZM2 12l10 5 10-5M2 16l10 5 10-5",
  share: "M12 15V2m-5 5 5-5 5 5M5 11H3v10h18V11h-2",
  split:
    "M8 6H6a6 6 0 0 0 0 12h3a6 6 0 1 0 0-12ZM21 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  menu: "M4 5h16M4 12h12M4 19h8",
  tabs: "M3 5h18v14H3zM9 5v14M15 5v14",
  cards: "M3 4h13v14H3zM19 7h2v14H8",
  moon: "M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z",
  sun: "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2",
  copy: "M9 9h12v12H9zM15 5V3H3v12h2",
  reset: "M4 11a8 8 0 1 1 1 6M4 5v6h6",
  nodes: "M3 16v5h5v-5zM16 3v5h5V3ZM6 16C6 9 10 6 16 6M6 16V5M4 4h4",
  play: "M6 4v16l13-8Z",
  wave: "M2 12h5l3-8 4 16 3-8h5",
  close: "M5 5l14 14M5 19 19 5",
  Select: "M4 3l16 9-7 1-3 7Z",
  Frame: "M8 3 6 21M18 3l-2 18M3 8h18M3 16h18",
  Shape: "M4 4h16v16H4z",
  Pen: "M3 3l5 15 7 1 4-4-1-7ZM3 3l8 8m3 1a2 2 0 1 1-4 0 2 2 0 1 1 4 0M14 21l7-7",
  Text: "M4 7V4h16v3M12 4v16M9 20h6",
  plus: "M12 4v16M4 12h16",
  down: "M6 9l6 6 6-6",
  Order: "M3 6h18M3 12h12M3 18h6",
  Date: "M3 5h18v16H3zM3 10h18M8 3v4m8-4v4",
  Name: "M3 19 9 5l6 14M5 14h8M16 6h5l-5 6h5",
};
export function icon(key) {
  return (
    '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="' +
    marks[key] +
    '"/></svg>'
  );
}
export function mountIcons() {
  document
    .querySelectorAll("[data-icon]")
    .forEach((b) => b.insertAdjacentHTML("afterbegin", icon(b.dataset.icon)));
}
