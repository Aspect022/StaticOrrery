import "@fontsource/marcellus/latin-400.css";
import "@fontsource/alegreya-sans/latin-500.css";
import "@fontsource/alegreya-sans/latin-700.css";
import "./style.css";
import { between, DAY, KM_PER_AU, length, LIGHT_MINUTES_PER_AU, position } from "./orbits.js";
import { PLANETS } from "./planets.js";

const $ = (selector) => document.querySelector(selector);
const FIRST = Date.UTC(1800, 0, 1);
const LAST = Date.UTC(2050, 11, 31);

const still = matchMedia("(prefers-reduced-motion: reduce)");
const list = $(".planets");
const details = $(".details");
const playButton = $("#play");
const dateInput = $("#date");

let time = Date.now();
let playing = !still.matches;
let selected = null;
let orrery;

const long = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const millions = (au) => `${Math.round((au * KM_PER_AU) / 1e6).toLocaleString("en")} million km`;

function lightTime(au) {
  const minutes = au * LIGHT_MINUTES_PER_AU;
  if (minutes < 60) return `${Math.round(minutes)} min`;
  return `${Math.floor(minutes / 60)} h ${Math.round(minutes % 60)} min`;
}

for (const { id, name } of PLANETS) {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.id = id;
  button.setAttribute("aria-pressed", "false");
  button.textContent = name;
  button.addEventListener("click", () => select(selected === id ? null : id));
  list.append(button);

  const label = document.createElement("span");
  label.dataset.id = id;
  label.textContent = name;
  $("#labels").append(label);
}
const labels = Object.fromEntries([...$("#labels").children].map((label) => [label.dataset.id, label]));

function select(id) {
  selected = id;
  for (const button of list.children) button.setAttribute("aria-pressed", String(button.dataset.id === id));
  document.body.classList.toggle("close-up", Boolean(id));
  details.hidden = !id;
  orrery?.select(id, still.matches);
  if (!id) return;

  const { name, note, year, day, diameter } = PLANETS.find((planet) => planet.id === id);
  const earths = diameter / 12756;
  details.innerHTML = `
    <h2>${name}</h2>
    <p>${note}</p>
    <dl>
      <div><dt>From the Sun</dt><dd data-live="sun"></dd></div>
      <div><dt>Sunlight takes</dt><dd data-live="light"></dd></div>
      ${id === "earth" ? "" : `<div><dt>From the Earth</dt><dd data-live="earth"></dd></div>`}
      <div><dt>A year</dt><dd>${year}</dd></div>
      <div><dt>From noon to noon</dt><dd>${day}</dd></div>
      <div><dt>Across</dt><dd>${diameter.toLocaleString("en")} km${id === "earth" ? "" : `, ${earths.toFixed(earths < 2 ? 2 : 1)} Earths`}</dd></div>
    </dl>
    <button type="button">See all the planets</button>`;
  details.querySelector("button").addEventListener("click", () => {
    select(null);
    list.querySelector(`[data-id=${id}]`).focus();
  });
  showDistances();
}

function showDistances() {
  if (!selected) return;
  const here = position(selected, time);
  const fromSun = length(here);
  const live = {
    sun: millions(fromSun),
    light: lightTime(fromSun),
    earth: millions(length(between(position("earth", time), here))),
  };
  for (const item of details.querySelectorAll("[data-live]")) {
    if (item.textContent !== live[item.dataset.live]) item.textContent = live[item.dataset.live];
  }
}

function showDate() {
  const text = long.format(time);
  if ($("#shown").textContent === text) return;
  $("#shown").textContent = text;
  if (document.activeElement !== dateInput) dateInput.value = new Date(time).toISOString().slice(0, 10);
}

function setPlaying(on) {
  playing = on;
  playButton.textContent = on ? "Stop" : "Run";
}

function placeLabels() {
  const taken = [];
  // The Earth first, so its name wins when it's crowded.
  for (const { id, visible, x, y } of orrery.labels().sort((a, b) => (b.id === "earth") - (a.id === "earth"))) {
    // Leave a name out when it would cover another one.
    const free = visible && !selected && taken.every((spot) => Math.abs(spot.x - x) > 62 || Math.abs(spot.y - y) > 18);
    if (free) taken.push({ x, y });
    labels[id].style.opacity = free ? 1 : 0;
    labels[id].style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translateX(-50%)`;
  }
}

let last = performance.now();
function frame(now) {
  const seconds = Math.min((now - last) / 1000, 0.1);
  last = now;
  if (playing) {
    time += seconds * Number($("[name=speed]:checked").value) * DAY;
    if (time >= LAST) {
      time = LAST;
      setPlaying(false);
    }
  }
  orrery.update(time, still.matches ? 0 : seconds);
  showDate();
  showDistances();
  placeLabels();
  requestAnimationFrame(frame);
}

playButton.addEventListener("click", () => setPlaying(!playing));
$("#today").addEventListener("click", () => {
  time = Date.now();
});
dateInput.addEventListener("change", () => {
  const chosen = dateInput.valueAsNumber;
  if (Number.isNaN(chosen)) return;
  time = Math.min(Math.max(chosen, FIRST), LAST);
  setPlaying(false);
});
$("#distances").addEventListener("change", (event) => orrery?.setTrueDistances(event.target.checked));
$(".controls").addEventListener("submit", (event) => event.preventDefault());
addEventListener("keydown", (event) => event.key === "Escape" && selected && select(null));

setPlaying(playing);
showDate();

async function start() {
  // The months are drawn on the dial with this font.
  await document.fonts.load("20px Marcellus").catch(() => {});
  const { Orrery } = await import("./scene.js");
  orrery = new Orrery($("#model"), { onPick: select });
  requestAnimationFrame(frame);
}

start().catch(() => {
  $("#model").innerHTML = `<p>The 3D model needs WebGL, which isn't available in this browser. The date and planet facts still work.</p>`;
  setInterval(showDate, 500);
});
