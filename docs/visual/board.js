/* global document, makeRoad, ease, startStory */

// Draws a story from plain data: boxes, wires between them, and labels that
// travel along the wires. Needs story.js. Used by login.html, metrics.html, ...
//
// boxes: { id: { name, kind, icon, x, y, w, h } }
// wires: { id: { from, to, points: [[x, y], ...] } }
// steps: caption, text, file, code (see story.js) and
//   start:  { boxId: look }   changes at the beginning of the step
//   phases: [{ go: ["wire>label", ...], set: { boxId: look } }]
//           played one after the other; `set` applies when the labels arrive
//     "wire>label" travels from → to, "wire<label" back. Add "!" at the end
//     for a red label, "*" for a green one.
// look = { chips, status, svg, dim }: only the given parts change, and they
//   stay for the next steps.
//   chips:  ["tone|text|0.5", ...] tone: plain, pass, good, bad, ghost;
//           the number draws a bar (time left)
//   status: big text at the bottom, "!" and "*" as above
const ICONS = {
  browser: "M-22-17H22V17H-22ZM-22-7H22",
  phone: "M-13-22H13V22H-13ZM-3 15H3",
  server: "M-22-18H22V-2H-22ZM-22 2H22V18H-22ZM-14-10H-12M-14 10H-12",
  data: "M-18-13V13a18 7 0 0 0 36 0V-13a18 7 0 0 0-36 0a18 7 0 0 0 36 0",
  gate: "M-20 20V-4a20 18 0 0 1 40 0V20M-20 20H-8V-2a8 8 0 0 1 16 0V20H20",
  people: "M-7-10a7 7 0 1 1 14 0a7 7 0 1 1-14 0M-18 18a18 16 0 0 1 36 0Z",
  chart: "M-20-18V18H20M-12 8L-3-4L4 2L17-13",
  clock: "M-19 0a19 19 0 1 1 38 0a19 19 0 1 1-38 0M0-11V0L8 6",
  list: "M-20-14H20M-20 0H20M-20 14H8",
};
const COLORS = {
  browser: "browser",
  gateway: "gateway",
  service: "service",
  mongo: "mongo",
  watch: "watch",
};
const REST_MS = 400; // after each phase
const WAIT_MS = 900; // a phase without labels
const SPEED = 0.42; // drawing units per ms

const tones = { "!": "bad", "*": "good" };
const readTone = (text) =>
  tones[text.at(-1)] ? [text.slice(0, -1), tones[text.at(-1)]] : [text, ""];

function readMove(move) {
  const [, wire, arrow, rest] = move.match(/^([\w-]+)([<>])(.*)$/);
  const [label, tone] = readTone(rest);
  return { wire, back: arrow === "<", label, tone };
}

globalThis.startBoard = function startBoard({ boxes, wires, steps }) {
  const stage = document.getElementById("stage");
  stage.setAttribute("viewBox", "0 0 2080 740");
  stage.innerHTML = `
    <g>${Object.values(wires)
      .map((w) => `<polyline class="road" points="${w.points.join(" ")}" />`)
      .join("")}</g>
    <g>${Object.keys(wires)
      .map((id) => `<polyline class="trail" data-wire="${id}" />`)
      .join("")}</g>
    <g>${Object.entries(boxes)
      .map(
        ([
          id,
          b,
        ]) => `<g class="block" data-box="${id}" style="--c: var(--${COLORS[b.kind]})">
          <rect class="panel" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="16" />
          <path class="icon" transform="translate(${b.x + 46} ${b.y + 40})" d="${ICONS[b.icon]}" />
          <text class="title" x="${b.x + 84}" y="${b.y + 51}">${b.name}</text>
          <g class="body"></g>
        </g>`,
      )
      .join("")}</g>
    <g id="movers"></g>`;

  const roads = {};
  for (const [id, wire] of Object.entries(wires)) {
    roads[id] = makeRoad(wire.points.map(([x, y]) => ["", x, y]));
    stage
      .querySelector(`[data-wire="${id}"]`)
      .setAttribute("points", roads[id].points);
  }

  // ── Boxes ──
  function chip(spec, i, box) {
    const [tone, text, left] = spec.split("|");
    const x = box.x + 20;
    const y = box.y + 76 + i * 60;
    const width = box.w - 40;
    const bar = left
      ? `<rect class="time" x="${x + 16}" y="${y + 40}" width="${(width - 32) * Number(left)}" height="6" rx="3" />`
      : "";
    return `<g class="chip ${tone}"><rect x="${x}" y="${y}" width="${width}" height="52" rx="9" />
      <text x="${x + 16}" y="${y + (left ? 31 : 35)}">${text}</text>${bar}</g>`;
  }

  function drawBoxes(state, active) {
    for (const [id, box] of Object.entries(boxes)) {
      const look = state[id] ?? {};
      const el = stage.querySelector(`[data-box="${id}"]`);
      const [status, tone] = readTone(look.status ?? "");
      el.classList.toggle("dim", Boolean(look.dim));
      el.classList.toggle("on", active.includes(id));
      const html =
        (look.chips ?? []).map((c, i) => chip(c, i, box)).join("") +
        (look.svg
          ? `<g transform="translate(${box.x + 20} ${box.y + 76})">${look.svg}</g>`
          : "") +
        (status
          ? `<text class="status ${tone}" x="${box.x + box.w / 2}" y="${box.y + box.h - 26}">${status}</text>`
          : "");
      // Only when it changed, so CSS animations don't restart.
      if (el.dataset.html !== html) {
        el.dataset.html = html;
        el.querySelector(".body").innerHTML = html;
      }
    }
  }

  const merge = (state, changes = {}) => {
    const next = { ...state };
    for (const [id, look] of Object.entries(changes))
      next[id] = { ...next[id], ...look };
    return next;
  };

  // What the boxes look like when a step begins: all earlier steps applied.
  function stateBefore(index) {
    let state = {};
    for (const step of steps.slice(0, index)) {
      state = merge(state, step.start);
      for (const phase of step.phases ?? []) state = merge(state, phase.set);
    }
    return state;
  }

  // ── Labels on the wires ──
  function prepare(phase) {
    const movers = document.getElementById("movers");
    movers.innerHTML = "";
    const perWire = {};
    const list = (phase.go ?? []).map(readMove).map((move) => {
      const el = document.createElementNS("http://www.w3.org/2000/svg", "g");
      el.setAttribute("class", `mover ${move.tone}`);
      el.innerHTML = `<rect y="-27" height="54" rx="10" /><text y="9">${move.label}</text>`;
      movers.append(el);
      const width = el.querySelector("text").getComputedTextLength() + 32;
      el.querySelector("rect").setAttribute("x", -width / 2);
      el.querySelector("rect").setAttribute("width", width);
      const order = (perWire[move.wire] = (perWire[move.wire] ?? -1) + 1);
      return { ...move, el, width, order };
    });
    const travel = Math.max(
      0,
      ...list.map((m) =>
        Math.max(800, Math.min(1500, roads[m.wire].length / SPEED)),
      ),
    );
    return { list, travel, total: travel ? travel + REST_MS : WAIT_MS };
  }

  function moveAll({ list }, t) {
    for (const m of list) {
      const road = roads[m.wire];
      const edge = m.width / 2 + 8;
      const end = road.length - edge - m.order * (m.width + 10);
      const start = Math.min(edge - m.order * (m.width + 10), end);
      const at = start + (end - start) * ease(t);
      m.el.style.opacity = at < 0 ? 0 : 1;
      const from = m.back ? road.length - Math.max(0, at) : Math.max(0, at);
      const [x, y] = road.pointAt(from);
      m.el.setAttribute("transform", `translate(${x} ${y})`);
      if (m.order) continue; // the first label draws the trail
      const trail = stage.querySelector(`[data-wire="${m.wire}"]`);
      trail.setAttribute("class", `trail shown ${m.tone}`);
      const done = t === 1 ? road.length : at;
      trail.setAttribute(
        "stroke-dasharray",
        m.back
          ? `0 ${road.length - done} ${done} ${road.length}`
          : `${done} ${road.length}`,
      );
    }
  }

  function enter(step, index, animate) {
    const phases = step.phases ?? [];
    let state = merge(stateBefore(index), step.start);
    let active = step.on ?? [];
    let next = 0; // phase that has not begun yet
    let current = null;
    let begins = 0; // when the current phase began

    for (const trail of stage.querySelectorAll(".trail"))
      trail.setAttribute("class", "trail");
    document.getElementById("movers").innerHTML = "";
    drawBoxes(state, active);

    const finish = () => {
      if (!current || current.finished) return;
      current.finished = true;
      moveAll(current, 1);
      state = merge(state, current.set);
      active =
        step.on ??
        current.list.map((m) => wires[m.wire][m.back ? "from" : "to"]);
      drawBoxes(state, active);
    };

    // Measured now, so the length of the whole step is known.
    const plan = phases.map((phase) => prepare(phase).total);
    document.getElementById("movers").innerHTML = "";
    const duration = animate ? plan.reduce((a, b) => a + b, 0) : 0;

    return {
      duration,
      draw(time) {
        const now = time >= duration ? Infinity : time;
        while (
          next < phases.length &&
          (!current || now >= begins + current.total)
        ) {
          finish();
          if (current) begins += current.total;
          current = { ...prepare(phases[next]), set: phases[next].set };
          next += 1;
        }
        if (!current) return;
        const t = current.travel
          ? Math.min(1, (now - begins) / current.travel)
          : now === Infinity
            ? 1
            : 0;
        moveAll(current, t);
        if (t === 1) finish();
      },
    };
  }

  startStory({ steps, enter });
};
