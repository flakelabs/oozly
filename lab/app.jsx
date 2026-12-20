import React, { memo, useRef, useLayoutEffect, useId } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { Liquid } from "liquid-gooey";
import gooey from "../vendor/gooey-react/index.cjs";
import { bind } from "../src/dom.ts";
import { seed, people, projects, projectIcon } from "./catalog.js";

const Goo = gooey.default;
const glyphs = {
  plus: "M12 4v16M4 12h16",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6",
  sort: "M3 5h11M3 10h8M3 15h5M17 5v14m-4-4 4 4 4-4",
  done: "M4 12l5 5L20 6",
  back: "M20 12H4m7 7-7-7 7-7",
  close: "m5 5 14 14M19 5 5 19",
  select: "M3 3h18v18H3zM7 12l3 3 7-7",
  person:
    "M14 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM3 21v-2a6 5 0 0 1 6-5h2a6 5 0 0 1 6 5v2M20 8v6m-3-3h6",
  message: "M3 4h18v13H9l-6 4z",
  arrow: "M12 20V4m-7 7 7-7 7 7",
  box: "M4 4h16l2 10v6H2v-6zM2 14h6l2 3h4l2-3h6",
};
function Icon({ name }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={glyphs[name]} fill="none" />
    </svg>
  );
}

// The very same two HTML boxes feed each local effect. Keep all icons,
// hit targets and text above the shapes so they remain sharp.
const Pair = memo(function Pair({
  mode,
  x = 0,
  y = 0,
  h = 36,
  a = h,
  b = h,
  gap = 6,
  color = "var(--orange)",
}) {
  const path = useRef(null),
    left = useRef(null),
    right = useRef(null),
    binding = useRef(null);
  const uid = "pair" + useId().replace(/[^a-z0-9]/gi, "");
  useLayoutEffect(() => {
    if (mode !== "Oozly DOM") return;
    const link = bind(path.current, left.current, right.current, {
      radii: [999, 999],
      distance: Math.max(9, h * 0.45),
    });
    binding.current = link;
    return () => {
      link.destroy();
      binding.current = null;
    };
  }, [mode, h]);
  useLayoutEffect(() => binding.current?.refresh(), [x, y, a, b, gap]);
  const items = [a, b].map((width, i) => {
    const item = (
      <div
        key={i}
        className="iq-shape"
        ref={i ? right : left}
        style={{
          width,
          height: h,
          transform: "translate(" + (x + (i ? a + gap : 0)) + "px," + y + "px)",
          background:
            mode === "Oozly DOM" || mode === "Liquid Gooey"
              ? "transparent"
              : color,
        }}
      />
    );
    return mode === "Liquid Gooey" ? (
      <Liquid.Item key={i} observe radius={999}>
        {item}
      </Liquid.Item>
    ) : (
      item
    );
  });
  let content;
  if (mode === "Liquid Gooey")
    content = (
      <Liquid
        style={{ width: "100%", height: "100%" }}
        fill={color}
        blur={h / 6}
      >
        {items}
      </Liquid>
    );
  else if (mode === "gooey-react")
    content = (
      <Goo id={uid} intensity="weak" style={{ width: "100%", height: "100%" }}>
        {items}
      </Goo>
    );
  else if (mode === "Local blur")
    content = (
      <>
        <svg width="0" height="0">
          <defs>
            <filter id={uid} x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation={h / 6} />
              <feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 20 -8" />
            </filter>
          </defs>
        </svg>
        <div
          style={{ width: "100%", height: "100%", filter: "url(#" + uid + ")" }}
        >
          {items}
        </div>
      </>
    );
  else
    content = (
      <>
        {mode === "Oozly DOM" && (
          <svg width="100%" height="100%" fill={color}>
            <path ref={path} />
          </svg>
        )}
        {items}
      </>
    );
  return (
    <div className="iq-pair" aria-hidden="true">
      {content}
    </div>
  );
});
const ease = (n) => (1 - Math.cos(Math.PI * Math.max(0, Math.min(1, n)))) / 2;
const pulse = (n) => Math.sin(Math.PI * Math.max(0, Math.min(1, n)));
function Avatar({ id }) {
  return <img width="34" height="34" src={people[id].src} alt="" />;
}
function Project({ id }) {
  return (
    <span className="iq-project">
      <b data-project={id}>{projectIcon(id)}</b>
      {projects[id]}
    </span>
  );
}

const Ticket = memo(function Ticket({ row, checked, selecting, act }) {
  const { id, title, owner, age, comments, priority, code, project, mine } =
    row;
  return (
    <div className="iq-ticket" data-ticket={id} data-selected={checked}>
      <button
        className="iq-avatar"
        aria-pressed={checked}
        aria-label={(checked ? "Deselect " : "Select ") + code}
        onClick={() => act("check", id)}
      >
        {selecting ? (
          <span>{checked && <Icon name="done" />}</span>
        ) : (
          <Avatar id={owner} />
        )}
      </button>
      <button
        className="iq-content"
        aria-label={(selecting ? "Toggle " : "Open ") + code + " " + title}
        onClick={() => act(selecting ? "check" : "open", id)}
      >
        <span className="iq-meta">
          {people[owner].name}
          <em>·</em>
          <span>{code}</span>
          <time>{age}</time>
        </span>
        <strong>{title}</strong>
        <span className="iq-copy">{comments[0].text}</span>
        <span className="iq-tags">
          <Project id={project} />
          {priority <= 1 && <span className="iq-urgent">High</span>}
          {mine && <span>Mine</span>}
          <span className="iq-count">
            <Icon name="message" />
            {comments.length}
          </span>
        </span>
      </button>
    </div>
  );
});

function Thread({ item, act, s, now }) {
  return (
    <div
      className="iq-thread"
      style={{
        transform:
          "translateX(" + (1 - ease((now - s.entered) / 260)) * 100 + "%)",
      }}
    >
      <div className="iq-thread-top">
        <button aria-label="Back to inbox" onClick={() => act("back")}>
          <Icon name="back" />
        </button>
        <span>{item.code}</span>
        <Project id={item.project} />
      </div>
      <div
        className="iq-comments"
        role="region"
        aria-label="Conversation"
        tabIndex={0}
      >
        <h3>{item.title}</h3>
        <div className="iq-status">
          <button onClick={() => act("assign", [item.id])}>
            <Icon name="person" />
            {item.mine ? "Unassign" : "Assign me"}
          </button>
          <button onClick={() => act("done", [item.id])}>
            <Icon name="done" />
            {item.done ? "Reopen" : "Done"}
          </button>
        </div>
        {item.comments.map(({ text, person }, i) => (
          <div className="iq-post" key={i}>
            <Avatar id={person} />
            <div>
              <strong>{people[person].name}</strong>
              <p>{text}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="iq-compose">
        <input
          value={s.reply}
          aria-label="Write a reply"
          placeholder="Write a reply…"
          onChange={(e) => act("draft", e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) act("send");
          }}
        />
        <button
          aria-label="Post reply"
          disabled={!s.reply.trim()}
          onClick={() => act("send")}
        >
          <Icon name="arrow" />
        </button>
      </div>
    </div>
  );
}

// Toolbar and tab animation should not reconcile every issue on every tick.
const IssueList = memo(function IssueList({
  rows,
  keys,
  limit,
  selected,
  selecting,
  swipe,
  drag,
  act,
}) {
  return (
    <div className="iq-list" aria-label="Issues" role="region" tabIndex={0}>
      {rows.slice(0, limit).map((row) => (
        <div className="iq-slot" key={keys.get(row.id)} data-id={row.id}>
          {swipe === row.id && (
            <div className="iq-swipe">
              <Icon name="done" />
            </div>
          )}
          <div
            style={
              swipe === row.id
                ? { transform: "translateX(" + -drag + "px)" }
                : undefined
            }
          >
            <Ticket
              row={row}
              selecting={selecting}
              checked={selected.has(row.id)}
              act={act}
            />
          </div>
        </div>
      ))}
      {limit < rows.length && (
        <button className="iq-more" onClick={() => act("more")}>
          Show more
        </button>
      )}
      {!rows.length && (
        <p className="iq-empty">No issues here. Try another view or search.</p>
      )}
    </div>
  );
});

function NewIssue({ act }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      className="new-issue"
      ref={ref}
      aria-label="New issue"
      onCancel={() => act("dismiss")}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          act("create", {
            title: f.get("title").trim(),
            project: Number(f.get("project")),
            description: f.get("description").trim(),
          });
        }}
      >
        <h3>New issue</h3>
        <label>
          Title
          <input
            name="title"
            autoFocus
            required
            pattern=".*\S.*"
            maxLength={110}
          />
        </label>
        <label>
          Project
          <select name="project">
            {projects.map((p, i) => (
              <option key={p} value={i}>
                {p}
              </option>
            ))}
          </select>
        </label>
        <label>
          Description
          <textarea name="description" maxLength={1200} />
        </label>
        <div>
          <button type="button" onClick={() => act("dismiss")}>
            Cancel
          </button>
          <button type="submit">Create issue</button>
        </div>
      </form>
    </dialog>
  );
}
function positions(s, now) {
  return [
    s.from + (s.tab - s.from) * ease((now - s.changed) / 280),
    s.tail + (s.tab - s.tail) * ease((now - s.changed - 130) / 310),
  ];
}
function Inbox({ mode, s, act, now, w }) {
  const [lead, trail] = positions(s, now);
  const tab = (w - 32) / 3,
    pill = tab - 6;

  const selection = s.selected.size;
  const mark = selection > 0;
  const dock = Math.min(w - 24, 330);
  const a = (dock - 6) / 2;
  const g = 6 + 18 * pulse((now - s.dock) / 420);
  const item = s.issue;
  return (
    <>
      <div className="iq-board" inert={!!item}>
        <div className="iq-head">
          {s.search ? (
            <input
              type="search"
              aria-label="Search issues"
              placeholder="Title, ID or project"
              value={s.query}
              onChange={(e) => act("query", e.target.value)}
            />
          ) : (
            <div className="iq-brand">
              <small>
                <i /> Flake / Engineering
              </small>
              <strong>
                Issues <span>{s.rows.length}</span>
              </strong>
            </div>
          )}
          <div className="iq-tools">
            <button aria-label="New issue" onClick={() => act("new")}>
              <Icon name="plus" />
            </button>

            <button
              onClick={() => act("search")}
              aria-label={s.search ? "Close search" : "Search inbox"}
            >
              <Icon name={s.search ? "close" : "search"} />
            </button>
            <button
              onClick={() => act("sort")}
              aria-label="Sort by priority"
              aria-pressed={s.sort}
            >
              <Icon name="sort" />
            </button>
          </div>
        </div>
        <div className="iq-tabs" role="group" aria-label="Inbox views">
          <Pair
            mode={mode}
            h={34}
            y={3}
            x={Math.min(lead, trail) * tab + 3}
            a={pill * 0.65}
            b={pill * 0.65}
            gap={Math.abs(lead - trail) * tab - pill * 0.3}
            color="var(--ink)"
          />
          {["Open", "Mine", "Done"].map((v, i) => (
            <button
              key={v}
              aria-pressed={i === s.tab}
              onClick={() => act("tab", i)}
            >
              {v}
            </button>
          ))}
        </div>
        <div className="iq-sub">
          <span>{s.sort ? "Priority first" : "Newest first"}</span>
          <span>
            {s.selecting
              ? selection + " selected"
              : s.tab === 2
                ? "Swipe left to reopen"
                : "Swipe left to finish"}
          </span>
        </div>
        <IssueList
          rows={s.rows}
          keys={s.keys}
          limit={s.limit}
          selected={s.selected}
          selecting={s.selecting}
          swipe={s.swipe}
          drag={s.drag}
          act={act}
        />
        <div className="iq-float">
          {s.toast && (
            <div className="iq-toast" role="status">
              <span>{s.toast}</span>
              <button onClick={() => act("undo")}>Undo</button>
            </div>
          )}
          <div
            className={mark ? "iq-dock selected" : "iq-dock"}
            style={{ width: dock }}
          >
            {mark && (
              <Pair
                mode={mode}
                h={46}
                a={a}
                b={dock - 6 - a}
                gap={g}
                x={-(g - 6) / 2}
                y={4}
              />
            )}
            {mark ? (
              <>
                <button
                  style={{ width: a }}
                  onClick={() => act("assign", [...s.selected])}
                >
                  <Icon name="person" />
                  Assign me
                </button>
                <button onClick={() => act("done", [...s.selected])}>
                  <Icon name="done" />
                  {s.tab === 2 ? "Reopen" : "Done"} ({selection})
                </button>
              </>
            ) : (
              <>
                <button
                  style={{ width: a }}
                  disabled={!s.rows.length}
                  onClick={() => act("first")}
                >
                  <Icon name="box" />
                  Review next
                </button>
                <button onClick={() => act("select")}>
                  <Icon name={s.selecting ? "close" : "select"} />
                  {s.selecting ? "Cancel" : "Select"}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
      {s.creating && <NewIssue act={act} />}
      {item && <Thread {...{ item, act, s, now }} />}
    </>
  );
}
// Each action is dispatched once even if the browser skips a callback.
// Scroll and swipe positions depend on elapsed time, never callback count.
const standard = [
  [420, "tab", 1],
  [940, "sort"],
  [1470, "tab", 0],
  [2050, "search"],
  [2250, "query", "s"],
  [2420, "query", "sea"],
  [2600, "query", "search"],
  [2850, "first"],
  [3310, "assignCurrent"],
  [3700, "draft", "I can reproduce this."],
  [3980, "send"],
  [4490, "back"],
  [4720, "search"],
  [5060, "sort"],
  [5570, "swipeStart"],
  [6130, "swipeEnd"],
  [6540, "undo"],
  [6790, "pick", 0],
  [7090, "pick", 1],
  [7380, "pick", 2],
  [7690, "finish"],
  [8050, "tab", 2],
  [8550, "tab", 0],
];
const rapid = Array.from({ length: 30 }, (_, i) => [
  420 + 160 * i,
  "tab",
  [1, 2, 1, 0][i % 4],
]);
export function mountApp(host, mode, timed, workload = "app") {
  const script = workload === "rapid" ? rapid : standard;
  const root = createRoot(host),
    reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let items = seed(),
    width = host.clientWidth,
    now = 0,
    frame,
    last,
    until = 0,
    step = 0,
    disposed = false;
  let scroll = null,
    scrollReply = false,
    undo,
    hide,
    timer,
    pointer,
    suppress = false;
  const s = {
    rows: items,
    keys: new Map(),
    selected: new Set(),
    selecting: false,
    sort: false,
    tab: 0,
    from: 0,
    tail: 0,
    creating: false,
    search: false,
    query: "",
    issue: null,
    reply: "",
    limit: 64,
    swipe: null,
    drag: 0,
    dock: -500,
    changed: -500,
    entered: -500,
    toast: "",
  };
  // Keep existing issue nodes for small edits. When a filter replaces the
  // whole page, reuse its stateless slots instead of mounting 64 new rows.
  function updateSlots(reset) {
    const visible = s.rows.slice(0, s.limit);
    const free = new Set(s.keys.values());
    const keys = new Map();
    if (!reset)
      for (const { id } of visible) {
        const key = s.keys.get(id);
        if (key !== undefined) {
          keys.set(id, key);
          free.delete(key);
        }
      }
    const leftover = free.values();
    for (const { id } of visible) {
      if (!keys.has(id)) keys.set(id, leftover.next().value ?? nextSlot++);
    }
    s.keys = keys;
  }
  let nextSlot = 0;
  function filter(reset = false) {
    const q = s.query.trim().toLowerCase();
    s.rows = items.filter(
      (row) =>
        row.done === (s.tab === 2) &&
        (s.tab !== 1 || row.mine) &&
        (!q ||
          [
            row.title,
            row.code,
            projects[row.project],
            people[row.owner].name,
          ].some((t) => t.toLowerCase().includes(q))),
    );
    if (items.length > 800)
      s.rows.sort((a, b) => Math.max(799, b.id) - Math.max(799, a.id));
    if (s.sort) s.rows.sort((a, b) => a.priority - b.priority || a.id - b.id);
    if (reset) {
      scroll = 0;
      s.limit = 64;
      s.selected = new Set();
      s.selecting = false;
    }
    updateSlots(reset);
  }
  function stamp() {
    return !timed && reduced.matches ? now - 500 : now;
  }
  function update(ids, field, flag) {
    const changed = new Set(ids);
    const originals = items.filter((t) => changed.has(t.id));
    undo = { originals, field };
    s.toast =
      ids.length +
      " " +
      (ids.length === 1 ? "issue" : "issues") +
      " " +
      (field === "mine"
        ? flag
          ? "assigned"
          : "unassigned"
        : flag
          ? "completed"
          : "reopened");
    hide = now + 2300;
    if (!timed) {
      clearTimeout(timer);
      timer = setTimeout(() => {
        s.toast = "";
        if (!disposed) paint();
      }, 2300);
    }
    items = items.map((row) =>
      changed.has(row.id) ? { ...row, [field]: flag } : row,
    );
    if (s.issue) s.issue = items[s.issue.id];
    s.selected = new Set();
    s.selecting = false;
    s.dock = stamp();
    filter();
  }
  function change(key, value) {
    switch (key) {
      case "new":
        s.creating = true;
        break;
      case "dismiss":
        s.creating = false;
        break;
      case "create": {
        const id = items.length;
        items.push({
          id,
          title: value.title,
          project: value.project,
          owner: 0,
          code: "NEW-" + (id + 1),
          comments: [
            { text: value.description || "No description", person: 0 },
          ],
          priority: 2,
          mine: true,
          done: false,
          age: "now",
        });
        s.creating = false;
        s.search = false;
        s.query = "";
        s.sort = false;
        change("tab", 0);
        break;
      }
      case "search":
        s.search = !s.search;
        s.query = "";
        filter(true);
        break;
      case "sort":
        s.sort = !s.sort;
        filter(true);
        break;
      case "query":
        s.query = value;
        filter(true);
        break;
      case "tab":
        [s.from, s.tail] = positions(s, now);
        s.tab = value;
        s.changed = stamp();
        filter(true);
        break;
      case "select":
        s.selecting = !s.selecting;
        s.selected = new Set();
        s.dock = stamp();
        break;
      case "pick":
        return change("check", s.rows[value].id);
      case "check":
        s.selecting = true;
        s.selected = new Set(s.selected);
        if (s.selected.has(value)) s.selected.delete(value);
        else s.selected.add(value);
        s.dock = stamp();
        break;
      case "finish":
        return change("done", [...s.selected]);
      case "assignCurrent":
        return change("assign", [s.issue.id]);
      case "assign":
        update(value, "mine", s.issue ? !s.issue.mine : true);
        break;
      case "done":
        update(value, "done", s.tab !== 2);
        s.issue = null;
        break;
      case "first":
        if (s.rows.length) change("open", s.rows[0].id);
        break;
      case "open":
        s.issue = items[value];
        s.entered = stamp();
        s.reply = "";
        break;
      case "back":
        s.issue = null;
        break;
      case "draft":
        s.reply = value;
        break;
      case "send": {
        if (!s.reply.trim()) return;
        const row = {
          ...s.issue,
          comments: [...s.issue.comments, { person: 6, text: s.reply.trim() }],
        };
        items[row.id] = row;
        s.issue = row;
        s.reply = "";
        filter();
        scrollReply = true;
        break;
      }
      case "undo": {
        if (!undo) break;
        for (const row of undo.originals)
          items[row.id] = { ...items[row.id], [undo.field]: row[undo.field] };
        undo = null;
        s.toast = "";
        filter();
        s.dock = stamp();
        break;
      }
      case "more":
        s.limit += 64;
        updateSlots(false);
        break;
      case "swipeStart":
        s.swipe = s.rows[0].id;
        s.drag = 0;
        break;
      case "swipeEnd":
        change("done", [s.swipe]);
        s.swipe = null;
        s.drag = 0;
        break;
    }
  }
  function applyScroll() {
    if (scroll === null) return;
    host.querySelector(".iq-list").scrollTop = scroll;
    scroll = null;
  }
  function paint() {
    if (now >= hide) s.toast = "";
    flushSync(() =>
      root.render(<Inbox s={s} act={act} now={now} mode={mode} w={width} />),
    );
    applyScroll();
    if (scrollReply) {
      const thread = host.querySelector(".iq-comments");
      if (thread) thread.scrollTop = thread.scrollHeight;
      scrollReply = false;
    }
  }
  function tick(t) {
    frame = undefined;
    if (disposed) return;
    now += Math.max(0, t - (last ?? t));
    last = t;
    paint();
    if (now < until) frame = window.requestAnimationFrame(tick);
    else last = undefined;
  }
  function act(key, value) {
    if (disposed || timed) return;
    const previous = s.issue;
    change(key, value);
    until = now + (reduced.matches ? 0 : 460);
    paint();
    if (key === "create" || key === "dismiss")
      host.querySelector(".iq-tools button")?.focus({ preventScroll: true });
    if (
      key === "open" ||
      key === "first" ||
      key === "search" ||
      (previous && !s.issue)
    ) {
      const target = s.issue
        ? ".iq-thread-top button"
        : key === "search" && s.search
          ? 'input[type="search"]'
          : previous
            ? '[data-ticket="' + previous.id + '"] .iq-content'
            : ".iq-tools button";
      (
        host.querySelector(target) ||
        host.querySelector(".iq-tabs [aria-pressed=true]")
      )?.focus({ preventScroll: true });
    }
    if (frame === undefined) frame = window.requestAnimationFrame(tick);
  }
  function down(e) {
    suppress = false;
    const row = e.target.closest(".iq-slot");
    if (!row || s.selecting || e.button !== 0 || !e.isPrimary) return;
    pointer = { x: e.clientX, y: e.clientY, id: +row.dataset.id };
  }
  function move(e) {
    if (!pointer || !e.isPrimary) return;
    const dx = pointer.x - e.clientX;
    if (s.swipe === null) {
      if (Math.abs(e.clientY - pointer.y) > 10) {
        pointer = null;
        return;
      }
      if (dx < 9) return;
      host.setPointerCapture(e.pointerId);
      s.swipe = pointer.id;
    }
    s.drag = Math.min(120, Math.max(0, dx));
    paint();
  }
  function end(e) {
    pointer = null;
    if (s.swipe === null) return;
    const id = s.swipe,
      done = e.type === "pointerup" && s.drag >= 74;
    s.swipe = null;
    s.drag = 0;
    suppress = true;
    if (done) act("done", [id]);
    else paint();
  }
  function click(e) {
    if (suppress && e.detail) {
      e.preventDefault();
      e.stopPropagation();
      suppress = false;
    }
  }
  const listeners = {
    pointerdown: down,
    pointermove: move,
    pointerup: end,
    pointercancel: end,
    click,
  };
  if (!timed)
    for (const [type, fn] of Object.entries(listeners))
      host.addEventListener(type, fn, true);
  const ro = new ResizeObserver(() => {
    if (!disposed && width !== host.clientWidth) {
      width = host.clientWidth;
      paint();
    }
  });
  ro.observe(host);
  filter();
  paint();
  return {
    draw(time) {
      if (!timed) return;
      const cursor = step;
      const previous = now;
      while (step < script.length && script[step][0] <= time) {
        const [t, key, value] = script[step++];
        now = t;
        change(key, value);
      }
      now = time;
      if (script === standard && time >= 980 && time < 1470)
        scroll = Math.round(684 * ease((time - 980) / 490));
      if (script === standard && time >= 1550 && time < 2050)
        scroll = Math.round(470 * ease((time - 1550) / 500));
      if (s.swipe !== null) s.drag = 118 * ease((time - 5570) / 560);
      if (script === standard && time >= 8130 && time < 8550)
        scroll = Math.round(348 * ease((time - 8130) / 420));
      // Scroll directly between UI changes. Commit the first settled
      // frame too, even if the browser skipped past the transition.
      const movingUntil = Math.max(
        s.changed + 440,
        s.dock + 420,

        s.entered + 260,
      );
      if (
        cursor !== step ||
        previous < movingUntil ||
        s.swipe !== null ||
        (s.toast && time >= hide)
      )
        paint();
      else applyScroll();
    },
    destroy() {
      disposed = true;
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      ro.disconnect();
      for (const [type, fn] of Object.entries(listeners))
        host.removeEventListener(type, fn, true);
      root.unmount();
    },
  };
}
