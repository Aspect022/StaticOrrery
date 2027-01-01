# StaticOrrery

A brass orrery in the browser. Pick any day between 1800 and 2050, and the planets stand where the real ones are.

**[Open the orrery](https://aspect022.github.io/StaticOrrery/)**

[![Watch the demo](docs/cover.webp)](https://github.com/Aspect022/StaticOrrery/releases/tag/demo-video)

![A brass model of the solar system on 1 January 2027, with a ring of months around it](docs/orrery.webp)

- Let time run at a day, a month or a year per second, or click the date to jump to another one.
- Choose a planet to fly to it and see how far it is from the Sun and the Earth on that date.
- The outer ring shows the month. The blue bead on it follows the Earth.
- "True distances" shows the real gaps between the orbits, and how close to the Sun the first four planets are.

There are also two small games: a space shooter and a sliding puzzle.

## How accurate it is

The positions come from NASA JPL's [approximate orbital elements](https://ssd.jpl.nasa.gov/planets/approx_pos.html) and are right to a fraction of a degree. [`src/orbits.js`](src/orbits.js) solves Kepler's equation for each planet and turns the result into a position around the Sun.

The [tests](test/orbits.test.js) compare it with events that really happened:

| Event | Check |
| --- | --- |
| 27 August 2003, Mars at its closest in 60,000 years | 0.3727 AU from the Earth |
| 21 December 2020, great conjunction | Jupiter and Saturn within 0.2° in the sky |
| 6 June 2012, transit of Venus | Venus in line with the Earth and the Sun |
| 11 November 2019, transit of Mercury | Mercury in line with the Earth and the Sun |

The planets themselves are drawn far too large, because at the right size you wouldn't see them. The Moon follows its average motion only.

## Run it

You need Node.js 22 or newer.

```bash
npm install
npm run dev
npm test
npm run build
```

The build in `dist` is a static site. Every push to `main` is tested and published to GitHub Pages, and Vercel can deploy it without any settings.

| Path | What it does |
| --- | --- |
| `src/orbits.js` | Positions of the planets and the Moon |
| `src/scene.js` | The 3D model, made with three.js |
| `src/main.js` | Date, controls and planet facts |
| `public/games` | The two games |

## Team

Made for the NASA Space Apps Challenge 2024 by team JAAS'zzz Code:

- **R L Jayesh**, 3D animation and the solar system models
- **Ayesha**, web pages and features for the models
- **Sanjana B Kulkarni**, development and integration of the animations
- **Amogh A Kashyap**, scale, spacing and orbital motion
- **Shravya**, research and writing about the planets

## License

[MIT](LICENSE)
