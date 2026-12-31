import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { longitude, moonLongitude, orbit, position } from "./orbits.js";
import { PLANETS } from "./planets.js";

const EDGE = 100; // Neptune's distance from the Sun in the model
const FARTHEST = 30.07; // and in AU
const DIAL = { inner: 107, outer: 119 };
const FLOOR = -17;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const up = new THREE.Vector3(0, 1, 0);

export class Orrery {
  /** onPick is called with a planet's id, or null for a click on nothing. */
  constructor(container, { onPick }) {
    this.container = container;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(36, 1, 0.5, 2500);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    container.append(this.renderer.domElement);

    const room = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = room.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.42;
    room.dispose();

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    Object.assign(this.controls, { enableDamping: true, enablePan: false, minDistance: 6, maxDistance: 420, maxPolarAngle: 1.52 });

    this.brass = new THREE.MeshStandardMaterial({ color: "#c99a4b", metalness: 0.95, roughness: 0.32 });
    this.dark = new THREE.MeshStandardMaterial({ color: "#6d4d22", metalness: 0.9, roughness: 0.45 });
    this.spread = 0; // 0: spaced to be seen, 1: true distances
    this.spreadTarget = 0;
    this.selected = null;

    this.buildSun();
    this.buildFrame();
    this.buildDial();
    this.planets = PLANETS.map((planet, index) => this.buildPlanet(planet, index));
    this.listenForPicks(onPick);
    this.resize();
    new ResizeObserver(() => this.resize()).observe(container);
    this.goHome(true);
  }

  texture(name) {
    const map = new THREE.TextureLoader().load(`./textures/${name}`);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    return map;
  }

  buildSun() {
    const light = new THREE.PointLight("#fff1d6", 3.4, 0, 0);
    this.sun = new THREE.Group();
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(5.4, 64, 32),
      new THREE.MeshBasicMaterial({ map: this.texture("sun.webp"), color: "#ffd9a0", toneMapped: false }),
    );
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const context = canvas.getContext("2d");
    const fade = context.createRadialGradient(128, 128, 40, 128, 128, 128);
    fade.addColorStop(0, "rgba(255,196,104,.62)");
    fade.addColorStop(0.4, "rgba(255,160,70,.16)");
    fade.addColorStop(1, "rgba(255,140,60,0)");
    context.fillStyle = fade;
    context.fillRect(0, 0, 256, 256);
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    glow.scale.setScalar(30);
    this.sun.add(ball, glow);
    this.sunBall = ball;
    this.scene.add(light, this.sun);
  }

  buildFrame() {
    const add = (geometry, material, y) => {
      const part = new THREE.Mesh(geometry, material);
      part.position.y = y;
      this.scene.add(part);
      return part;
    };
    add(new THREE.CylinderGeometry(0.7, 0.9, 17, 24), this.brass, -8.5);
    add(new THREE.CylinderGeometry(4.6, 6.2, 1.6, 64), this.dark, FLOOR - 1);
    add(new THREE.CylinderGeometry(6.8, 7.4, 1, 64), this.brass, FLOOR - 2.2);
  }

  // The ring around the edge shows the month: it's where the Earth stands during that part of the year.
  buildDial() {
    const { inner, outer } = DIAL;
    const plate = new THREE.Mesh(
      new THREE.RingGeometry(inner, outer, 240),
      new THREE.MeshStandardMaterial({ color: "#a87c39", metalness: 0.85, roughness: 0.42, side: THREE.DoubleSide }),
    );
    plate.rotation.x = -Math.PI / 2;
    plate.position.y = FLOOR;
    this.scene.add(plate);
    for (const radius of [inner, outer]) {
      const edge = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.38, 12, 240), this.brass);
      edge.rotation.x = Math.PI / 2;
      edge.position.y = FLOOR;
      this.scene.add(edge);
    }

    const ink = new THREE.MeshBasicMaterial({ color: "#20160a" });
    const angleOn = (month, day) => THREE.MathUtils.degToRad(longitude(position("earth", Date.UTC(2027, month, day))));
    const marks = [];
    for (let time = Date.UTC(2027, 0, 1); time < Date.UTC(2028, 0, 1); time += 86_400_000) {
      const date = new Date(time);
      const day = date.getUTCDate();
      const size = day === 1 ? DIAL.outer - DIAL.inner : day % 10 === 1 && day < 31 ? 2.6 : day % 5 === 1 && day < 31 ? 1.7 : 0;
      if (size) marks.push({ size, angle: angleOn(date.getUTCMonth(), day), thick: day === 1 ? 0.34 : 0.2 });
    }
    const ticks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.1, 1), ink, marks.length);
    const helper = new THREE.Object3D();
    marks.forEach(({ size, angle, thick }, index) => {
      const radius = inner + size / 2;
      helper.position.set(Math.cos(angle) * radius, FLOOR + 0.08, -Math.sin(angle) * radius);
      helper.rotation.y = angle;
      helper.scale.set(size, 1, thick);
      helper.updateMatrix();
      ticks.setMatrixAt(index, helper.matrix);
    });
    this.scene.add(ticks);

    MONTHS.forEach((name, month) => {
      const angle = angleOn(month, 16);
      const canvas = document.createElement("canvas");
      canvas.width = 1024;
      canvas.height = 160;
      const context = canvas.getContext("2d");
      context.font = "118px Marcellus";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillStyle = "#20160a";
      context.fillText(name, 512, 84);
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 8;
      const text = new THREE.Mesh(
        new THREE.PlaneGeometry(46, 7.2),
        new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
      );
      const radius = (inner + outer) / 2 + 1.2;
      text.position.set(Math.cos(angle) * radius, FLOOR + 0.12, -Math.sin(angle) * radius);
      text.rotation.set(-Math.PI / 2, 0, angle + Math.PI / 2, "XYZ");
      this.scene.add(text);
    });

    this.pointer = new THREE.Mesh(new THREE.SphereGeometry(1.5, 32, 16), new THREE.MeshStandardMaterial({ color: "#5d9fd0", roughness: 0.3 }));
    this.scene.add(this.pointer);
  }

  buildPlanet(planet, index) {
    const body = new THREE.Group();
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(planet.radius, 64, 32),
      new THREE.MeshStandardMaterial({ map: this.texture(`${planet.id}.webp`), roughness: 0.85, metalness: 0, envMapIntensity: 0.22 }),
    );
    const axis = new THREE.Group();
    axis.rotation.z = -THREE.MathUtils.degToRad(planet.tilt);
    axis.add(ball);
    body.add(axis);

    if (planet.id === "saturn") {
      const ring = new THREE.RingGeometry(planet.radius * 1.24, planet.radius * 2.27, 128);
      // Lay the strip of ring texture out from the inside to the outside.
      const { position: points, uv } = ring.attributes;
      for (let i = 0; i < points.count; i++) {
        const radius = Math.hypot(points.getX(i), points.getY(i)) / planet.radius;
        uv.setXY(i, (radius - 1.24) / 1.03, 0.5);
      }
      const rings = new THREE.Mesh(
        ring,
        new THREE.MeshStandardMaterial({ map: this.texture("saturn-ring.png"), transparent: true, side: THREE.DoubleSide, roughness: 1, emissive: "#6b5a40", emissiveIntensity: 0.35, depthWrite: false }),
      );
      rings.rotation.x = -Math.PI / 2;
      axis.add(rings);
    }

    let moon = null;
    if (planet.id === "earth") {
      moon = new THREE.Mesh(
        new THREE.SphereGeometry(0.42, 32, 16),
        new THREE.MeshStandardMaterial({ map: this.texture("moon.webp"), roughness: 0.9, envMapIntensity: 0.22 }),
      );
      body.add(moon);
    }

    // A bigger invisible ball, so small planets are easy to click.
    const target = new THREE.Mesh(new THREE.SphereGeometry(Math.max(planet.radius * 1.25, 3), 12, 8), new THREE.MeshBasicMaterial());
    target.visible = false;
    target.userData.id = planet.id;
    body.add(target);

    const path = new THREE.LineLoop(
      new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(256 * 3), 3)),
      new THREE.LineBasicMaterial({ color: "#d8ab5c", transparent: true, opacity: 0.55 }),
    );
    path.frustumCulled = false;

    const height = -4.6 - index * 1.35;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.32, 1, 12).rotateZ(-Math.PI / 2).translate(0.5, 0, 0), this.brass);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1, 12).translate(0, 0.5, 0), this.brass);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.8, 32), this.dark);
    const joint = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), this.brass);
    arm.position.y = hub.position.y = height;

    this.scene.add(body, path, arm, post, hub, joint);
    return { ...planet, body, ball, moon, target, path, arm, post, joint, height };
  }

  /** Turns AU into model units. The outer planets are so far out that true distances hide the inner ones. */
  toModel({ x, y, z }) {
    const distance = Math.hypot(x, y, z);
    const near = Math.sqrt(distance / FARTHEST) * EDGE;
    const real = (distance / FARTHEST) * EDGE;
    const scale = (near + (real - near) * this.spread) / distance;
    return new THREE.Vector3(x * scale, z * scale, -y * scale);
  }

  drawOrbits(time) {
    for (const { id, path } of this.planets) {
      const points = path.geometry.attributes.position;
      orbit(id, time, points.count).forEach((point, i) => points.setXYZ(i, ...this.toModel(point).toArray()));
      points.needsUpdate = true;
    }
    this.orbitsDrawn = { time, spread: this.spread };
  }

  /** Puts everything where it is at this moment. */
  update(time, seconds) {
    const change = this.spreadTarget - this.spread;
    this.spread = Math.abs(change) < 0.001 || !seconds ? this.spreadTarget : this.spread + change * (1 - Math.exp(-seconds * 4));
    const size = 1 - this.spread * 0.85;
    const followed = this.planets.find(({ id }) => id === this.selected);
    const before = followed?.body.position.clone();

    // Orbits change very slowly, so once per ten years is plenty.
    const drawn = this.orbitsDrawn;
    if (!drawn || drawn.spread !== this.spread || Math.abs(drawn.time - time) > 3.2e11) this.drawOrbits(time);

    this.sun.scale.setScalar(size);
    this.sunBall.rotation.y += seconds * 0.05;
    for (const planet of this.planets) {
      const { body, ball, moon, arm, post, joint, height, id } = planet;
      const point = this.toModel(position(id, time));
      body.position.copy(point);
      body.scale.setScalar(size);
      ball.rotation.y += seconds * 0.25;
      const reach = Math.hypot(point.x, point.z);
      arm.scale.set(reach, 1, 1);
      arm.rotation.y = Math.atan2(-point.z, point.x);
      post.position.set(point.x, height, point.z);
      post.scale.y = Math.max(point.y - height - planet.radius * size * 0.9, 0.01);
      joint.position.set(point.x, height, point.z);
      if (moon) {
        const angle = THREE.MathUtils.degToRad(moonLongitude(time));
        moon.position.set(Math.cos(angle) * 2.9, 0, -Math.sin(angle) * 2.9);
      }
    }

    const angle = THREE.MathUtils.degToRad(longitude(position("earth", time)));
    this.pointer.position.set(Math.cos(angle) * DIAL.outer, FLOOR + 0.6, -Math.sin(angle) * DIAL.outer);

    if (followed) {
      const moved = followed.body.position.clone().sub(before);
      this.camera.position.add(moved);
      this.controls.target.add(moved);
      if (this.flight) {
        this.flight.target = followed.body.position.clone();
        this.flight.from.add(moved);
        this.flight.look.add(moved);
      }
    }
    this.fly(seconds);
    this.lift(seconds);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  fly(seconds) {
    if (!this.flight) return;
    const flight = this.flight;
    flight.progress = flight.instant ? 1 : Math.min(flight.progress + seconds / 1.6, 1);
    const ease = flight.progress < 0.5 ? 4 * flight.progress ** 3 : 1 - (-2 * flight.progress + 2) ** 3 / 2;
    this.controls.target.lerpVectors(flight.look, flight.target, ease);
    this.camera.position.lerpVectors(flight.from, flight.target.clone().add(flight.offset), ease);
    if (flight.progress === 1) this.flight = null;
  }

  /** Moves the picture up a little, so the controls and a phone's fact sheet don't cover it. */
  lift(seconds) {
    const { clientWidth: width, clientHeight: height } = this.container;
    const wanted = this.camera.aspect > 0.9 ? 0.03 : this.selected ? 0.235 : 0;
    this.raised = this.raised === undefined || !seconds ? wanted : this.raised + (wanted - this.raised) * (1 - Math.exp(-seconds * 4));
    this.camera.setViewOffset(width, height, 0, this.raised * height, width, height);
  }

  startFlight(target, offset, instant) {
    this.flight = { from: this.camera.position.clone(), look: this.controls.target.clone(), target, offset, progress: 0, instant };
  }

  goHome(instant) {
    this.selected = null;
    // Step back far enough for the whole dial to fit, also on a narrow phone.
    const { aspect } = this.camera;
    const distance = Math.max(338, 385 / aspect);
    // On a tall screen, look more from above to use the height.
    const direction = aspect < 0.9 ? new THREE.Vector3(0.12, 0.86, 0.5) : new THREE.Vector3(0.26, 0.68, 0.74);
    this.startFlight(new THREE.Vector3(0, aspect < 0.9 ? -20 : -24, 0), direction.normalize().multiplyScalar(distance), instant);
    this.controls.minDistance = 6;
    this.controls.maxDistance = Math.max(460, distance * 1.2);
  }

  select(id, instant) {
    if (!id) return this.goHome(instant);
    this.selected = id;
    const { body, radius } = this.planets.find((planet) => planet.id === id);
    // Look from the sunny side, a little above.
    const toSun = body.position.clone().multiplyScalar(-1).setY(0).normalize();
    const offset = toSun.applyAxisAngle(up, 1.15).setY(0.3).normalize();
    const wide = id === "saturn" ? 2 : id === "earth" ? 1.7 : 1.25;
    this.startFlight(body.position.clone(), offset.multiplyScalar(radius * body.scale.x * 6 * wide * Math.max(1, 1.05 / this.camera.aspect)), instant);
    this.controls.minDistance = radius * body.scale.x * 1.6;
  }

  setTrueDistances(on) {
    this.spreadTarget = on ? 1 : 0;
  }

  /** Where each planet's name goes on the screen, in pixels. */
  labels() {
    const { clientWidth: width, clientHeight: height } = this.container;
    return this.planets.map(({ id, body, radius }) => {
      const point = body.position.clone();
      const distance = this.camera.position.distanceTo(point);
      const below = (radius * body.scale.x * height) / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * distance);
      point.project(this.camera);
      return { id, visible: point.z < 1, x: ((point.x + 1) / 2) * width, y: ((1 - point.y) / 2) * height + below + 4 };
    });
  }

  listenForPicks(onPick) {
    const canvas = this.renderer.domElement;
    const caster = new THREE.Raycaster();
    const hit = (event) => {
      const box = canvas.getBoundingClientRect();
      caster.setFromCamera(
        new THREE.Vector2(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2),
        this.camera,
      );
      return caster.intersectObjects(this.planets.map(({ target }) => target))[0]?.object.userData.id ?? null;
    };
    let start = null;
    canvas.addEventListener("pointerdown", (event) => {
      start = [event.clientX, event.clientY];
      this.flight = null;
    });
    canvas.addEventListener("pointerup", (event) => {
      // Turning the model isn't a click.
      if (start && Math.hypot(event.clientX - start[0], event.clientY - start[1]) < 6) onPick(hit(event));
      start = null;
    });
    canvas.addEventListener("pointermove", (event) => {
      if (event.pointerType === "mouse" && !event.buttons) canvas.style.cursor = hit(event) ? "pointer" : "grab";
    });
  }

  resize() {
    const { clientWidth: width, clientHeight: height } = this.container;
    if (!width || !height) return;
    this.renderer.setSize(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    if (!this.selected && this.flight === null) this.goHome(true);
  }
}
