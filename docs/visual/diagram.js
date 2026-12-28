/* global document */

// Draws a diagram from plain data and makes it clickable.
// Used by system.html, code-structure.html and database.html.
//
// view = {
//   size:   [width, height]
//   hint:   { title, text }                 shown while nothing is picked
//   heads:  [{ x, text }]                   numbered column titles
//   groups: [{ id, x, y, w, h, title, kind }]   frames; lines may use the id
//   nodes:  [{ id, x, y, w, h, title, subs, kind, num, icon, text, fields }]
//           subs   = small lines under the title
//           fields = table rows: [name, example, badge | undefined]
//   edges:  [{ from, to, label, sides, rows, many, hidden, covers }]
//           sides  = ["right", "left"]: where the line leaves and arrives
//           rows   = connect these table rows instead of the box edges
//           many   = database relation: writes "1" and "kai" at the ends
//           hidden = no line, but the boxes still light up together
//           covers = boxes inside a group that this line is also about
//   uses:   true adds "Use karta hai / Ise use karte hain" to the text
// }
const ICONS = {
  browser: "M4 8H40V36H4ZM4 16H40M9 12H10M14 12H15",
  phone: "M13 3H31V41H13ZM20 36H24",
  gate: "M22 41V4M22 8H38L42 13L38 18H22M22 22H8L4 27L8 32H22",
  files: "M9 4H27L35 12V40H9ZM27 4V12H35M15 21H29M15 29H29",
  service: "M6 6H38V18H6ZM6 26H38V38H6ZM12 12H13M12 32H13M20 12H32M20 32H32",
  db: "M7 10V34C7 42 37 42 37 34V10C37 2 7 2 7 10C7 18 37 18 37 10M7 22C7 30 37 30 37 22",
  chart: "M5 4V39H40M13 32V24M22 32V12M31 32V18",
  person: "M22 21A8 8 0 1 0 22 5A8 8 0 0 0 22 21M6 40C6 24 38 24 38 40",
};

globalThis.drawDiagram = function drawDiagram(view) {
  const svg = document.getElementById("diagram");
  const info = document.getElementById("info");
  const HEAD = 52;
  const ROW = 38;
  const groups = view.groups ?? [];
  for (const n of view.nodes) {
    if (n.fields) n.h = HEAD + n.fields.length * ROW + 10;
  }
  const byId = Object.fromEntries(
    [...groups, ...view.nodes].map((n) => [n.id, n]),
  );
  const drawn = view.edges.filter((e) => !e.hidden);

  // Several lines on one side of a box share that side evenly, in the order
  // of the boxes they go to, so they don't cross right at the box.
  const ends = drawn.flatMap((e, i) => {
    const [out, into] = e.sides ?? ["right", "left"];
    return [
      { key: `${i}a`, node: byId[e.from], side: out, other: byId[e.to] },
      { key: `${i}b`, node: byId[e.to], side: into, other: byId[e.from] },
    ];
  });
  const ports = {};
  for (const end of ends) {
    const vertical = end.side === "left" || end.side === "right";
    const same = ends
      .filter((o) => o.node === end.node && o.side === end.side)
      .sort((a, b) =>
        vertical ? a.other.y - b.other.y : a.other.x - b.other.x,
      );
    const share = (same.indexOf(end) + 1) / (same.length + 1);
    const { x, y, w, h } = end.node;
    ports[end.key] = {
      left: { x, y: y + h * share, dx: -1, dy: 0 },
      right: { x: x + w, y: y + h * share, dx: 1, dy: 0 },
      top: { x: x + w * share, y, dx: 0, dy: -1 },
      bottom: { x: x + w * share, y: y + h, dx: 0, dy: 1 },
    }[end.side];
  }
  const rowY = (node, row) => node.y + HEAD + row * ROW + ROW / 2 + 4;

  function edgeSvg(e, i) {
    const a = { ...ports[`${i}a`] };
    const b = { ...ports[`${i}b`] };
    if (e.rows) {
      a.y = rowY(byId[e.from], e.rows[0]);
      b.y = rowY(byId[e.to], e.rows[1]);
    }
    const bend = Math.max(30, Math.hypot(b.x - a.x, b.y - a.y) * 0.4);
    const gap = e.many ? 0 : 14; // room for the arrow head
    const end = { x: b.x + b.dx * gap, y: b.y + b.dy * gap };
    const line = `M${a.x} ${a.y}C${a.x + a.dx * bend} ${a.y + a.dy * bend} ${end.x + b.dx * bend} ${end.y + b.dy * bend} ${end.x} ${end.y}`;
    const tip = e.many
      ? `<text class="count" x="${a.x + 20}" y="${a.y - 10}">1</text>
         <text class="count" x="${b.x - 26}" y="${b.y - 10}">kai</text>`
      : `<path class="tip" d="M${b.x} ${b.y}l${b.dx * 20 - b.dy * 10} ${b.dy * 20 - b.dx * 10}l${b.dy * 20} ${b.dx * 20}Z" />`;
    // Middle of the curve
    const mx = (a.x + end.x) / 2 + ((a.dx + b.dx) * bend * 3) / 8;
    const my = (a.y + end.y) / 2 + ((a.dy + b.dy) * bend * 3) / 8;
    const label = e.label
      ? `<text x="${mx}" y="${my + 7}">${e.label}</text>`
      : "";
    return `<g class="edge" data-index="${view.edges.indexOf(e)}"><path class="line" d="${line}" />${tip}${label}</g>`;
  }

  function tableSvg(n) {
    const rows = n.fields.map(([name, example, badge], row) => {
      const y = n.y + HEAD + row * ROW + 4;
      return `${badge ? `<rect class="key" x="${n.x + 6}" y="${y}" width="${n.w - 12}" height="${ROW}" rx="5" />` : ""}
        <text class="field" x="${n.x + 16}" y="${y + 26}">${name}${badge ? `<tspan class="badge" dx="10">${badge}</tspan>` : ""}</text>
        <text class="field example" x="${n.x + n.w - 16}" y="${y + 26}" text-anchor="end">${example}</text>`;
    });
    return `<path class="head" d="M${n.x} ${n.y + HEAD}v-${HEAD - 12}a12 12 0 0 1 12-12h${n.w - 24}a12 12 0 0 1 12 12v${HEAD - 12}Z" />
      <text class="title" x="${n.x + 16}" y="${n.y + 36}">${n.title}</text>
      ${rows.join("")}`;
  }

  function boxSvg(n) {
    const subs = n.subs ?? [];
    const x = n.icon ? n.x + 88 : n.x + n.w / 2;
    const anchor = n.icon ? "start" : "middle";
    // Title and small lines, centred as one block
    const top = n.y + n.h / 2 - (subs.length * 30) / 2 + 9;
    const icon = n.icon
      ? `<path class="icon" transform="translate(${n.x + 24} ${n.y + n.h / 2 - 22})" d="${ICONS[n.icon]}" />`
      : "";
    const num = n.num
      ? `<circle class="num" cx="${n.x + 4}" cy="${n.y + 4}" r="24" /><text class="num-text" x="${n.x + 4}" y="${n.y + 13}">${n.num}</text>`
      : "";
    return `${icon}<text class="title" x="${x}" y="${top}" text-anchor="${anchor}">${n.title}</text>
      ${subs.map((s, i) => `<text class="sub" x="${x}" y="${top + (i + 1) * 30}" text-anchor="${anchor}">${s}</text>`).join("")}
      ${num}`;
  }

  const nodeSvg = (n) =>
    `<g class="node ${n.kind} ${n.fields ? "table" : ""}" data-id="${n.id}" tabindex="0" role="button" aria-label="${n.title}">
      <rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="12" />
      ${n.fields ? tableSvg(n) : boxSvg(n)}
    </g>`;

  svg.setAttribute("viewBox", `0 0 ${view.size.join(" ")}`);
  svg.style.aspectRatio = view.size.join(" / ");
  svg.innerHTML =
    (view.heads ?? [])
      .map(
        (h, i) =>
          `<text class="column" x="${h.x}" y="56"><tspan class="column-num">${i + 1}</tspan> ${h.text}</text>`,
      )
      .join("") +
    groups
      .map(
        (g) => `<g class="group ${g.kind ?? ""}">
          <rect x="${g.x}" y="${g.y}" width="${g.w}" height="${g.h}" rx="18" />
          <text x="${g.x + 22}" y="${g.y + 40}">${g.title ?? ""}</text></g>`,
      )
      .join("") +
    drawn.map(edgeSvg).join("") +
    view.nodes.map(nodeSvg).join("");

  // "Use karta hai: errors, logger. Ise use karte hain: web."
  function usesText(id) {
    const names = (list) => list.map((n) => byId[n].title).join(", ");
    const out = view.edges.filter((e) => e.from === id).map((e) => e.to);
    const into = view.edges.filter((e) => e.to === id).map((e) => e.from);
    return [
      into.length && ` Ise use karte hain: ${names(into)}.`,
      out.length && ` Yeh use karta hai: ${names(out)}.`,
    ]
      .filter(Boolean)
      .join("");
  }

  function pick(id) {
    const near = new Set([id]);
    const lit = new Set();
    view.edges.forEach((e, i) => {
      if (![e.from, e.to, ...(e.covers ?? [])].includes(id)) return;
      lit.add(String(i));
      // From inside a covered group, only the other end lights up.
      const inside = e.covers?.includes(id);
      near.add(e.from).add(e.to);
      if (!inside) e.covers?.forEach((c) => near.add(c));
    });
    for (const el of svg.querySelectorAll(".edge")) {
      el.classList.toggle("near", lit.has(el.dataset.index));
    }
    for (const el of svg.querySelectorAll(".node")) {
      el.classList.toggle("near", near.has(el.dataset.id));
      el.classList.toggle("picked", el.dataset.id === id);
      el.setAttribute("aria-pressed", el.dataset.id === id);
    }
    svg.classList.toggle("picking", !!id);
    const shown = id ? byId[id] : view.hint;
    const title = document.createElement("b");
    title.textContent = shown.path ?? shown.title;
    const text = document.createElement("span");
    text.textContent = shown.text + (id && view.uses ? usesText(id) : "");
    info.replaceChildren(title, text);
  }

  // Click a box to pick it; click it again, or the empty board, to let go.
  const act = (target) => {
    const node = target.closest(".node");
    pick(!node || node.classList.contains("picked") ? null : node.dataset.id);
  };
  svg.onclick = (event) => act(event.target);
  svg.onkeydown = (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    act(event.target);
  };
  pick(null);
};
