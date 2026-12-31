import assert from "node:assert/strict";
import test from "node:test";
import { between, eccentricAnomaly, length, longitude, moonLongitude, orbit, position } from "../src/orbits.js";

const on = (date) => Date.parse(`${date}Z`);
const distance = (a, b, time) => length(between(position(a, time), position(b, time)));
const near = (actual, expected, margin) =>
  assert.ok(Math.abs(actual - expected) <= margin, `${actual} is not within ${margin} of ${expected}`);
const apart = (a, b) => Math.abs(((a - b + 540) % 360) - 180);

// The angle between two planets in the sky, seen from Earth.
function separation(a, b, time) {
  const earth = position("earth", time);
  const [p, q] = [a, b].map((name) => between(earth, position(name, time)));
  return (Math.acos((p.x * q.x + p.y * q.y + p.z * q.z) / length(p) / length(q)) * 180) / Math.PI;
}

test("Kepler's equation is solved, even for a stretched orbit", () => {
  for (const eccentricity of [0, 0.2, 0.7]) {
    const anomaly = eccentricAnomaly(1.3, eccentricity);
    near(anomaly - eccentricity * Math.sin(anomaly), 1.3, 1e-9);
  }
});

test("Mars came closer than it had in 60,000 years on 27 August 2003", () => {
  near(distance("earth", "mars", on("2003-08-27T09:51")), 0.37272, 0.0005);
});

test("Jupiter and Saturn met in the sky on 21 December 2020", () => {
  assert.ok(separation("jupiter", "saturn", on("2020-12-21T18:20")) < 0.2);
  assert.ok(separation("jupiter", "saturn", on("2020-11-21T18:20")) > 2);
});

test("Venus and Mercury passed in front of the Sun when they really did", () => {
  for (const [planet, date] of [["venus", "2012-06-06T01:30"], ["mercury", "2019-11-11T15:20"]]) {
    const time = on(date);
    assert.ok(apart(longitude(position(planet, time)), longitude(position("earth", time))) < 0.1, planet);
  }
});

test("Earth is at 180 degrees at the March equinox and closest to the Sun in early January", () => {
  // The axes are fixed to the year 2000, and the equinox drifts by 0.014 degrees a year.
  near(longitude(position("earth", on("2024-03-20T03:06"))), 180 - 24.2 * 0.01397, 0.05);
  near(length(position("earth", on("2024-01-03T00:39"))), 0.9833, 0.0001);
  near(length(position("earth", on("2024-07-05T05:06"))), 1.0167, 0.0001);
});

test("the Moon was opposite the Sun at the eclipse of 14 March 2025", () => {
  const time = on("2025-03-14T06:59");
  assert.ok(apart(moonLongitude(time), longitude(position("earth", time))) < 7);
});

test("the drawn orbit goes through the planet", () => {
  const time = on("2026-05-01T00:00");
  for (const planet of ["mercury", "mars", "neptune"]) {
    const here = position(planet, time);
    const gap = Math.min(...orbit(planet, time, 2000).map((point) => length(between(point, here))));
    assert.ok(gap < length(here) * 0.002, planet);
  }
});
