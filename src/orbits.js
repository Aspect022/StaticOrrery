// Where the planets are on a given date, from NASA JPL's "Approximate Positions of the Planets".
// Good to a fraction of a degree between 1800 and 2050. https://ssd.jpl.nasa.gov/planets/approx_pos.html
//
// Each pair is the value on 1 January 2000 and its change per century:
// size of the orbit (AU), eccentricity, inclination, mean longitude, longitude of perihelion, ascending node (degrees).
const ELEMENTS = {
  mercury: [[0.38709927, 0.00000037], [0.20563593, 0.00001906], [7.00497902, -0.00594749], [252.2503235, 149472.67411175], [77.45779628, 0.16047689], [48.33076593, -0.12534081]],
  venus: [[0.72333566, 0.0000039], [0.00677672, -0.00004107], [3.39467605, -0.0007889], [181.9790995, 58517.81538729], [131.60246718, 0.00268329], [76.67984255, -0.27769418]],
  earth: [[1.00000261, 0.00000562], [0.01671123, -0.00004392], [-0.00001531, -0.01294668], [100.46457166, 35999.37244981], [102.93768193, 0.32327364], [0, 0]],
  mars: [[1.52371034, 0.00001847], [0.0933941, 0.00007882], [1.84969142, -0.00813131], [-4.55343205, 19140.30268499], [-23.94362959, 0.44441088], [49.55953891, -0.29257343]],
  jupiter: [[5.202887, -0.00011607], [0.04838624, -0.00013253], [1.30439695, -0.00183714], [34.39644051, 3034.74612775], [14.72847983, 0.21252668], [100.47390909, 0.20469106]],
  saturn: [[9.53667594, -0.0012506], [0.05386179, -0.00050991], [2.48599187, 0.00193609], [49.95424423, 1222.49362201], [92.59887831, -0.41897216], [113.66242448, -0.28867794]],
  uranus: [[19.18916464, -0.00196176], [0.04725744, -0.00004397], [0.77263783, -0.00242939], [313.23810451, 428.48202785], [170.9542763, 0.40805281], [74.01692503, 0.04240589]],
  neptune: [[30.06992276, 0.00026291], [0.00859048, 0.00005105], [1.77004347, 0.00035372], [-55.12002969, 218.45945325], [44.96476227, -0.32241464], [131.78422574, -0.00508664]],
};

export const DAY = 86_400_000;
const J2000 = Date.UTC(2000, 0, 1, 12);
const RADIANS = Math.PI / 180;

export const KM_PER_AU = 149_597_870.7;
export const LIGHT_MINUTES_PER_AU = 8.3167;

function elements(planet, time) {
  const centuries = (time - J2000) / DAY / 36525;
  return ELEMENTS[planet].map(([value, rate]) => value + rate * centuries);
}

/** Solves Kepler's equation, M = E - e sin E, for E. All in radians. */
export function eccentricAnomaly(mean, eccentricity) {
  let anomaly = mean + eccentricity * Math.sin(mean);
  for (let i = 0; i < 10; i++) {
    const step = (anomaly - eccentricity * Math.sin(anomaly) - mean) / (1 - eccentricity * Math.cos(anomaly));
    anomaly -= step;
    if (Math.abs(step) < 1e-9) break;
  }
  return anomaly;
}

function place([size, eccentricity, inclination, , perihelion, node], anomaly) {
  const x = size * (Math.cos(anomaly) - eccentricity);
  const y = size * Math.sqrt(1 - eccentricity ** 2) * Math.sin(anomaly);
  const turn = (perihelion - node) * RADIANS;
  const tilt = inclination * RADIANS;
  const ascending = node * RADIANS;
  // Turn the ellipse within its plane, tilt the plane, then swing it round to the right side.
  const along = x * Math.cos(turn) - y * Math.sin(turn);
  const across = x * Math.sin(turn) + y * Math.cos(turn);
  return {
    x: along * Math.cos(ascending) - across * Math.cos(tilt) * Math.sin(ascending),
    y: along * Math.sin(ascending) + across * Math.cos(tilt) * Math.cos(ascending),
    z: across * Math.sin(tilt),
  };
}

/** Position seen from the Sun in AU. x points to the March equinox, z to the north. */
export function position(planet, time) {
  const values = elements(planet, time);
  const mean = (((values[3] - values[4]) % 360) + 360) % 360;
  return place(values, eccentricAnomaly(mean * RADIANS, values[1]));
}

/** Points around the whole orbit, for drawing it. */
export function orbit(planet, time, count = 256) {
  const values = elements(planet, time);
  return Array.from({ length: count }, (_, i) => place(values, (i / count) * Math.PI * 2));
}

export const length = ({ x, y, z }) => Math.hypot(x, y, z);

export const between = (a, b) => ({ x: b.x - a.x, y: b.y - a.y, z: b.z - a.z });

/** Direction around the Sun in degrees, from 0 to 360. */
export const longitude = ({ x, y }) => (Math.atan2(y, x) / RADIANS + 360) % 360;

/** The Moon's direction from the Earth in degrees. Average motion only, so up to 6 degrees out. */
export const moonLongitude = (time) => (((218.316 + 13.176396 * ((time - J2000) / DAY)) % 360) + 360) % 360;
