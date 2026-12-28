/* global document, location, history, matchMedia, addEventListener, requestAnimationFrame, cancelAnimationFrame */

// Shared by every animated story (product-list.html, gateway.html, ...).
// A page has <main> with its drawing in <svg id="stage">, a STEPS list and an
// enter() function; startStory() adds the caption, buttons and code panel.
//
// step = { caption, text, file, code, ... }  (the rest belongs to the page)
//   caption: the only text on screen; the rest is behind "Code dekho"
//   code:    real lines from `file`; a line starting with "»" is marked
// enter(step, index, animate) sets the scene and returns
//   { duration, draw(time) }: draw runs on every frame until duration (ms).
const PAUSE_MS = 2200; // Play: rest after each step
const PAUSE_DETAIL_MS = 9000; // longer when the code is open

const byId = (id) => document.getElementById(id);

globalThis.ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

// ── The road and the parcel ──
// list = [[name, x, y], ...]: the corners of the road; named ones are stops.
globalThis.makeRoad = function makeRoad(list) {
  let sum = 0;
  const corners = list.map(([name, x, y], i) => {
    if (i) sum += Math.hypot(x - list[i - 1][1], y - list[i - 1][2]);
    return { name, x, y, at: sum };
  });
  return {
    length: sum,
    points: corners.map((p) => `${p.x},${p.y}`).join(" "),
    distanceTo: (stop) => corners.find((p) => p.name === stop).at,
    pointAt(distance) {
      const next = corners.findIndex((p) => p.at >= distance);
      const i = next < 0 ? corners.length - 1 : Math.max(1, next);
      const a = corners[i - 1];
      const b = corners[i];
      const t = Math.min(1, (distance - a.at) / (b.at - a.at));
      return [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t];
    },
  };
};

// Puts the parcel on the road and colours the travelled part. On the way
// back (answer) that is the part from the far end to the parcel.
globalThis.moveParcel = function moveParcel(
  road,
  position,
  answer,
  farEnd = road.length,
) {
  const [x, y] = road.pointAt(position);
  byId("parcel").setAttribute("transform", `translate(${x} ${y}) scale(1.3)`);
  // Dashes as "line, gap, line, ...".
  byId("trail").setAttribute(
    "stroke-dasharray",
    answer
      ? `0 ${position} ${farEnd - position} ${road.length}`
      : `${position} ${road.length}`,
  );
};

// The dark label next to the parcel; above it on request.
globalThis.setBubble = function setBubble(text, above) {
  const bubble = byId("bubble");
  const [box, label] = bubble.children;
  label.textContent = text ?? "";
  if (!text) return;
  const width = label.getComputedTextLength() + 36;
  const left = above ? -50 : -width - 42;
  box.setAttribute("x", left);
  box.setAttribute("width", width);
  label.setAttribute("x", left + width / 2);
  bubble.setAttribute("transform", above ? "translate(0 -74)" : "");
};

// ── Caption, buttons, code panel ──
globalThis.startStory = function startStory({ steps, enter }) {
  const main = document.querySelector("main");
  main.insertAdjacentHTML(
    "afterbegin",
    `<h1 id="caption" aria-live="polite"></h1>`,
  );
  main.insertAdjacentHTML(
    "beforeend",
    `<div class="controls">
      <div class="buttons">
        <button id="back">Back</button>
        <button id="next">Next</button>
        <button id="play">Play</button>
      </div>
      <div id="dots"></div>
      <button id="toggle" aria-expanded="false" aria-controls="detail">Code dekho</button>
    </div>`,
  );
  main.insertAdjacentHTML(
    "afterend",
    `<aside id="detail" hidden>
      <div id="text"></div>
      <code id="path"></code>
      <pre id="code" tabindex="0" aria-label="Code"></pre>
      <a id="open">VS Code mein kholo</a>
    </aside>`,
  );

  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  // Opened as a local file, the repo folder is known from the address,
  // so every step can link to its source file in VS Code.
  const repo =
    location.protocol === "file:"
      ? location.pathname.replace(/\/docs\/visual\/.*$/, "")
      : null;

  let current = 0;
  let frame = 0;
  let playing = false;
  let playTimer = 0;

  function show(index) {
    cancelAnimationFrame(frame);
    clearTimeout(playTimer);
    current = Math.max(0, Math.min(steps.length - 1, index));
    const step = steps[current];

    byId("caption").textContent = step.caption;
    byId("text").innerHTML = step.text;
    byId("path").textContent = step.file;
    showCode(step.code);
    byId("open").hidden = !repo;
    if (repo) byId("open").href = `vscode://file${repo}/${step.file}`;
    [...byId("dots").children].forEach((dot, i) => {
      dot.classList.toggle("done", i < current);
      dot.classList.toggle("now", i === current);
      if (i === current) dot.setAttribute("aria-current", "step");
      else dot.removeAttribute("aria-current");
    });
    byId("back").disabled = current === 0;
    byId("next").textContent =
      current === steps.length - 1 ? "Phir se" : "Next";
    history.replaceState(null, "", `#${current + 1}`);

    const scene = enter(step, current, !reducedMotion.matches);
    const start = performance.now();
    const tick = (now) => {
      const time = Math.max(0, now - start);
      scene.draw(Math.min(time, scene.duration));
      if (time < scene.duration) frame = requestAnimationFrame(tick);
      else if (playing) queueNext();
    };
    tick(start);
  }

  function queueNext() {
    if (current === steps.length - 1) return setPlaying(false);
    playTimer = setTimeout(
      () => show(current + 1),
      byId("detail").hidden ? PAUSE_MS : PAUSE_DETAIL_MS,
    );
  }

  function setPlaying(value) {
    playing = value;
    clearTimeout(playTimer);
    byId("play").textContent = value ? "Pause" : "Play";
  }

  function showCode(text) {
    byId("code").replaceChildren(
      ...text.split("\n").map((line) => {
        const el = document.createElement("span");
        if (line.startsWith("»")) el.className = "mark";
        el.textContent = line.replace("»", "") || " ";
        return el;
      }),
    );
    byId("code").scrollLeft = 0;
  }

  const jump = (index) => {
    setPlaying(false);
    show(index);
  };
  byId("dots").append(
    ...steps.map((step, i) => {
      const dot = document.createElement("button");
      dot.title = step.caption;
      dot.setAttribute("aria-label", `Step ${i + 1}: ${step.caption}`);
      dot.onclick = () => jump(i);
      return dot;
    }),
  );
  byId("next").onclick = () => jump((current + 1) % steps.length);
  byId("back").onclick = () => jump(current - 1);
  byId("play").onclick = () => {
    if (playing) return setPlaying(false);
    setPlaying(true);
    show((current + 1) % steps.length);
  };
  byId("toggle").onclick = () => {
    const open = byId("detail").toggleAttribute("hidden") === false;
    byId("toggle").setAttribute("aria-expanded", open);
    byId("toggle").textContent = open ? "Code chhupao" : "Code dekho";
  };
  addEventListener("keydown", (event) => {
    if (event.target.id === "code") return; // arrows scroll the code
    if (event.key === "ArrowRight") byId("next").click();
    if (event.key === "ArrowLeft" && current > 0) byId("back").click();
  });

  // #6 in the address opens step 6, so a reload keeps your place.
  show((Number(location.hash.slice(1)) || 1) - 1);
};
