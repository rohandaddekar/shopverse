/* global document */

// Draws a folder tree from left to right. Click a folder to open it; the
// other folder on that level closes, so the tree always fits in one frame.
// Used by code-structure.html.
//
// node = { name, sub, text, kind, children }
//   name: real path from its parent, e.g. "src/app.ts" (kind is inherited)
//   sub:  small line in the box, text: the sentence below the drawing
const TREE_SIZE = [1840, 800];
const FOLDER = "M2 6H12L16 10H30V28H2Z";
const FILE = "M6 2H18L26 10V30H6ZM18 2V10H26";
const isFile = (n) => !n.children && /\.\w+$|Dockerfile$/.test(n.name);

globalThis.drawTree = function drawTree(root, startPath) {
  const svg = document.getElementById("diagram");
  const info = document.getElementById("info");
  const [width, height] = TREE_SIZE;
  let open = startPath; // indexes of the opened nodes, level by level
  let shown = null; // last level that was already on screen

  const nodeAt = (path) => path.reduce((n, i) => n.children[i], root);

  function render(picked) {
    // One column per level: the root, then the children of each opened node.
    const columns = [{ nodes: [root], parent: null }];
    for (let level = 0; level <= open.length; level++) {
      const node = nodeAt(open.slice(0, level));
      if (!node.children) break;
      columns.push({ nodes: node.children, parent: open.slice(0, level) });
    }
    const boxWidth = (n) =>
      Math.max(n.name.length * 13, (n.sub ?? "").length * 10.5) + 92;
    for (const c of columns) c.w = Math.max(...c.nodes.map(boxWidth));
    const boxes = columns.reduce((sum, c) => sum + c.w, 0);
    const gap = Math.min(90, (width - 60 - boxes) / (columns.length - 1));
    let x = (width - boxes - gap * (columns.length - 1)) / 2;
    let parentY = height / 2;

    const lines = [];
    const cards = [];
    let kind = "";
    columns.forEach((column, level) => {
      const count = column.nodes.length;
      const step = Math.min(84, (height - 30) / count);
      const h = Math.min(64, step - 8);
      // Centred next to the parent, but never outside the frame.
      const half = (step * count) / 2;
      const middle = Math.min(Math.max(parentY, half + 15), height - half - 15);
      const openIndex = level === 0 ? 0 : open[level - 1];
      const fresh = shown !== null && level > shown ? "fresh" : "";
      let nextY = parentY;

      column.nodes.forEach((n, i) => {
        const y = middle - half + step * (i + 0.5);
        const path = level === 0 ? [] : [...column.parent, i];
        const isOpen = i === openIndex;
        if (isOpen) nextY = y;
        const color = n.kind ?? kind;
        if (level > 0) {
          const bend = x - gap / 2;
          lines.push({
            on: isOpen,
            svg: `<g class="edge ${isOpen ? "near" : ""} ${fresh}"><path class="line" d="M${x - gap} ${parentY}H${bend}V${y}H${x}" /></g>`,
          });
        }
        const mark = n.children
          ? `<text class="toggle" x="${x + column.w - 26}" y="${y + 9}">${isOpen && level <= open.length ? "−" : "+"}</text>`
          : "";
        cards.push(`<g class="node ${color} ${fresh} ${isOpen ? "open" : ""} ${path.join() === picked?.join() ? "picked" : ""}"
            data-path="${path.join()}" tabindex="0" role="button" ${n.children ? `aria-expanded="${isOpen}"` : ""} aria-label="${n.name}">
          <rect x="${x}" y="${y - h / 2}" width="${column.w}" height="${h}" rx="10" />
          <path class="icon" transform="translate(${x + 14} ${y - 16})" d="${isFile(n) ? FILE : FOLDER}" />
          <text class="tree-name" x="${x + 58}" y="${y + (n.sub ? -3 : 8)}">${n.name}</text>
          ${n.sub ? `<text class="tree-sub" x="${x + 58}" y="${y + 20}">${n.sub}</text>` : ""}
          ${mark}</g>`);
      });

      if (openIndex !== undefined) kind = column.nodes[openIndex].kind ?? kind;
      parentY = nextY;
      x += column.w + gap;
    });
    shown = columns.length - 1;

    // Yellow lines last, so grey ones don't cover them.
    lines.sort((a, b) => a.on - b.on);
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.style.aspectRatio = `${width} / ${height}`;
    svg.classList.remove("picking");
    svg.innerHTML = lines.map((l) => l.svg).join("") + cards.join("");

    const title = document.createElement("b");
    const text = document.createElement("span");
    const names = (picked ?? []).map(
      (_, i) => nodeAt(picked.slice(0, i + 1)).name,
    );
    title.textContent = picked?.length ? names.join("/") : root.name;
    text.textContent = (picked ? nodeAt(picked) : root).text;
    info.replaceChildren(title, text);
  }

  function act(target) {
    const card = target.closest(".node");
    if (!card) return;
    const key = card.dataset.path;
    const path = key === "" ? [] : key.split(",").map(Number);
    const level = path.length;
    const alreadyOpen = path.every((p, i) => open[i] === p);
    const before = Math.min(open.length, level);
    if (level === 0) open = [];
    else if (nodeAt(path).children && alreadyOpen) open = path.slice(0, -1);
    else open = path;
    shown = Math.min(shown, before, level);
    render(path);
    svg.querySelector(`[data-path="${key}"]`).focus({ preventScroll: true });
  }
  svg.onclick = (event) => act(event.target);
  svg.onkeydown = (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    act(event.target);
  };
  render(null);
};
