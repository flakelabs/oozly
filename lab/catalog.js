// Synthetic tasks and comments. All illustrations live in this file.
export const projects = ["Mobile", "Billing", "Editor", "Website", "Platform"];
const topics = [
  [
    "Invite link expires on first use",
    "A fresh invite takes me to the expired link screen. It only happens when I open it from Mail.",
    0,
  ],
  [
    "Refunds missing from invoices",
    "Can we show the credit below the original payment? The balance already updates.",
    1,
  ],
  [
    "Keep comments anchored on paste",
    "Pasting a new frame shifts every comment to the top left.",
    2,
  ],
  [
    "Search loses focus on mobile",
    "The keyboard closes after the first character. I can reproduce it on the pricing page.",
    3,
  ],
  [
    "Retry failed webhook deliveries",
    "The events page shows a failure but there is no way to retry.",
    4,
  ],
  [
    "Restore the last workspace",
    "Switching accounts sends me back to the first workspace.",
    0,
  ],
  [
    "Round totals after tax",
    "The PDF and the payment screen differ by one cent on a monthly plan.",
    1,
  ],
  [
    "Export selected layers",
    "The export button includes hidden layers even with a selection.",
    2,
  ],
  [
    "Update social preview images",
    "Shared changelog links still show last season’s artwork.",
    3,
  ],
  [
    "Show API usage by project",
    "We need a breakdown of requests before changing the limit.",
    4,
  ],
  [
    "Fix search in archived projects",
    "Matches open a blank view if the project was archived.",
    2,
  ],
  [
    "Improve offline status",
    "The app says saved while the device is still offline.",
    0,
  ],
  [
    "Prevent duplicate receipts",
    "We send a second receipt when the billing address changes.",
    1,
  ],
  [
    "Add a keyboard shortcut for search",
    "Could we focus the search box without leaving the current document?",
    2,
  ],
  [
    "Reduce homepage image size",
    "The hero takes several seconds on a slow connection.",
    3,
  ],
  [
    "Search results are out of order",
    "The latest update appears below older matches.",
    4,
  ],
  [
    "Long titles hide the share button",
    "There isn’t enough room for the action on small screens.",
    0,
  ],
  [
    "CSV export drops trial accounts",
    "The table and the download show different totals.",
    1,
  ],
  [
    "Move guides with the artboard",
    "Guides stay behind after moving the frame.",
    2,
  ],
  [
    "Fix the broken preview link",
    "The link in the welcome message points to an older page.",
    3,
  ],
];
const names = [
  "Mira Chen",
  "Jon Bell",
  "Sam Reed",
  "Imani West",
  "Leo Kim",
  "Priya Rao",
  "You",
];
const colors = [
  "#f7ac76",
  "#98bafe",
  "#c3b2fc",
  "#f9acc7",
  "#b2d884",
  "#dbbb88",
  "#deded8",
];
export const people = names.map((name, i) => {
  const ink = [
    "#321c18",
    "#17233a",
    "#372245",
    "#271815",
    "#1f311e",
    "#3e2316",
    "#1a1a1a",
  ][i];
  const skin = [
    "#f9d8ae",
    "#ffddc7",
    "#e89b62",
    "#a36245",
    "#ffd1a6",
    "#c5804e",
    "#eed1bb",
  ][i];
  const hair = [
    "M8 30Q6 2 20 4Q36 3 32 31L28 19 25 12Q19 20 11 17L12 30Z",
    "M10 20Q4 11 13 7Q20 0 31 8L30 16 28 21 26 13 11 15Z",
    "M9 21Q1 17 7 10Q5 4 13 5Q20 -2 26 5Q36 2 33 13Q37 20 29 21L26 14 13 15Z",
  ][i % 3];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 40 40"><rect width="40" height="40" fill="${colors[i]}"/><ellipse cx="20" cy="42" rx="17" ry="13" fill="${ink}"/><path d="M17 26h6v6l-3 3-3-3Z" fill="${skin}"/><ellipse cx="20" cy="18" rx="10" ry="11" fill="${skin}"/><path fill="${ink}" d="${hair}"/><g fill="#201914"><circle cx="16" cy="19" r="1.1"/><circle cx="24" cy="19" r="1.1"/></g><path d="M18 24q2 2 4 0" fill="none" stroke="#4b271f" stroke-linecap="round"/></svg>`;
  return { name, src: "data:image/svg+xml," + encodeURIComponent(svg) };
});
export function projectIcon(i) {
  return ["◩", "◈", "✳", "◒", "▲"][i];
}
export function seed() {
  return Array.from({ length: 800 }, (_, id) => {
    const [name, body, project] = topics[id % topics.length];
    const version = Math.floor(id / topics.length);
    const title = version ? name + " · v" + (40 - version) : name;
    const owner = id % 6;
    const comments = [
      body,
      "I’ll check the latest build and add the steps here.",
      "Please include this in the next review.",
    ]
      .slice(0, 1 + ((id + 1) % 3))
      .map((text, j) => ({ text, person: (owner + j) % 6 }));
    return {
      id,
      title,
      project,
      comments,
      owner,
      code: ["IOS", "PAY", "ED", "WEB", "API"][project] + "-" + (953 - id),
      priority: (id * 7 + 1) % 5,
      done: id % 11 === 8,
      mine: id % 4 === 1,
      age:
        id < 10
          ? id * 5 + 2 + "m"
          : id < 51
            ? Math.floor(id / 3) + "h"
            : Math.floor(id / 24) + "d",
    };
  });
}
