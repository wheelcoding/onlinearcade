import * as T from "three";
import { createRaceAtmosphere } from "./race-atmosphere";
import {
  projectToTrack,
  trackPose,
  ghostPose,
  cornerSpeed,
  type RaceSimulation,
  type GhostFrame,
} from "@onlinearcade/core";
import { createRacingWorld } from "./racing-world";
import { createCanvasRace, type RaceView } from "./race-canvas";
export type RaceQuality = "balanced" | "high" | "lightweight";

function chassisGeometry() {
  const positions: number[] = [],
    faces: number[] = [];
  // Cross-sections taper from the sidepods to the nose.
  const sections = [
    [-1.58, 0.79, 0.71],
    [-0.98, 0.98, 0.84],
    [0.12, 0.94, 0.88],
    [0.96, 0.58, 0.7],
    [1.64, 0.44, 0.43],
  ];
  sections.forEach(([z, w, top], i) => {
    positions.push(
      -w,
      0.29,
      z,
      w,
      0.29,
      z,
      w * 0.88,
      top,
      z,
      -w * 0.88,
      top,
      z,
    );
    if (i === 0) return;
    for (let side = 0; side < 4; side++) {
      const a = (i - 1) * 4 + side,
        b = (i - 1) * 4 + ((side + 1) % 4);
      faces.push(a, b, a + 4, b, b + 4, a + 4);
    }
  });
  faces.push(0, 3, 2, 0, 2, 1, 16, 17, 18, 16, 18, 19);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(faces);
  const flat = geometry.toNonIndexed();
  geometry.dispose();
  flat.computeVertexNormals();
  return flat;
}

function buildKart(color: string, ghost = false) {
  const group = new T.Group(),
    wheels: { pivot: T.Group; tire: T.Mesh; front: boolean }[] = [];
  const material = (color: string, metalness = 0.15) =>
    new T.MeshStandardMaterial({
      color,
      metalness,
      roughness: 0.4,
      transparent: ghost,
      opacity: ghost ? 0.25 : 1,
      depthWrite: !ghost,
    });
  const body = material(color, 0.35),
    rubber = material("#161c24"),
    trim = material("#f4e9d2", 0.4),
    seat = material("#283540", 0.25);
  const part = (
    geo: T.BufferGeometry,
    mat: T.Material,
    x: number,
    y: number,
    z: number,
  ) => {
    const mesh = new T.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = !ghost;
    group.add(mesh);
    return mesh;
  };
  part(chassisGeometry(), body, 0, 0, 0);
  part(new T.BoxGeometry(0.86, 0.18, 1), seat, 0, 0.86, -0.29);
  part(new T.BoxGeometry(0.21, 0.055, 1.16), trim, 0, 0.66, 1.06).rotation.x =
    0.27;
  part(new T.BoxGeometry(2.12, 0.12, 0.47), body, 0, 1.18, -1.51);
  part(new T.BoxGeometry(2, 0.1, 0.37), seat, 0, 0.29, 1.51);
  part(new T.BoxGeometry(0.83, 0.45, 0.27), seat, 0, 0.93, -1.28);
  part(new T.SphereGeometry(0.32, 12, 8), trim, 0, 1.33, -0.48);
  part(new T.BoxGeometry(0.52, 0.17, 0.13), seat, 0, 1.33, -0.205);
  const tireGeo = new T.CylinderGeometry(0.43, 0.43, 0.38, 14).rotateZ(
      Math.PI / 2,
    ),
    hubGeo = new T.CylinderGeometry(0.22, 0.22, 0.39, 8).rotateZ(Math.PI / 2);
  for (const x of [-1.04, 1.04])
    for (const z of [-1, 1]) {
      const pivot = new T.Group();
      pivot.position.set(x, 0.44, z);
      group.add(pivot);
      const tire = new T.Mesh(tireGeo, rubber);
      tire.castShadow = !ghost;
      pivot.add(tire);
      tire.add(new T.Mesh(hubGeo, trim));
      wheels.push({ pivot, tire, front: z > 0 });
    }
  const tail = part(
    new T.BoxGeometry(1.2, 0.13, 0.07),
    new T.MeshStandardMaterial({
      color: "#f96b59",
      emissive: "#e34a38",
      emissiveIntensity: 1.5,
      transparent: ghost,
      opacity: ghost ? 0.25 : 1,
    }),
    0,
    0.7,
    -1.62,
  );
  const flame = part(
    new T.ConeGeometry(0.24, 1.2, 8),
    new T.MeshBasicMaterial({
      color: "#9ce9ee",
      transparent: true,
      opacity: 0.8,
    }),
    0,
    0.6,
    -2,
  );
  flame.rotation.x = -Math.PI / 2;
  flame.visible = false;
  return { group, wheels, tail, flame };
}
export function createRaceView(
  target: HTMLElement,
  sim: RaceSimulation,
  quality: RaceQuality,
): RaceView {
  if (quality === "lightweight") return createCanvasRace(target, sim);
  const high = quality === "high";
  let renderer: T.WebGLRenderer;
  try {
    renderer = new T.WebGLRenderer({
      antialias: high,
      powerPreference: high ? "high-performance" : "default",
    });
  } catch {
    return createCanvasRace(target, sim);
  }
  renderer.shadowMap.enabled = high;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  target.appendChild(renderer.domElement);
  const world = createRacingWorld(sim.track, sim.samples, high),
    { scene } = world;
  world.sun.shadow.mapSize.set(1536, 1536);
  world.gate.visible = false;
  const atmosphere = createRaceAtmosphere(scene, sim.track.biome);
  const camera = new T.PerspectiveCamera(66, 16 / 9, 0.1, 650),
    desired = new T.Vector3(),
    look = new T.Vector3(),
    models = sim.cars.map((c) => buildKart(c.color)),
    ghost = buildKart("#a6e8ef", true);
  models.forEach((m) => scene.add(m.group));
  scene.add(ghost.group);
  ghost.group.visible = false;
  if (high && sim.track.biome === "city") {
    const light = new T.SpotLight("#e5f6db", 50, 35, Math.PI / 5, 0.6, 1.4);
    light.position.set(0, 1.1, 1.7);
    const aim = new T.Object3D();
    aim.position.set(0, 0.1, 14);
    models[sim.playerId].group.add(aim, light);
    light.target = aim;
  }
  const arrowGeometry = new T.BufferGeometry();
  arrowGeometry.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      [-0.5, 0.02, -0.7, 0, 0.02, 0.6, 0.5, 0.02, -0.7, 0, 0.02, -0.35],
      3,
    ),
  );
  arrowGeometry.setIndex([0, 1, 3, 1, 2, 3]);
  arrowGeometry.computeVertexNormals();
  const line = new T.InstancedMesh(
    arrowGeometry,
    new T.MeshBasicMaterial({
      color: "#a9ddc3",
      transparent: true,
      opacity: 0.55,
      side: T.DoubleSide,
      depthWrite: false,
    }),
    28,
  );
  line.instanceMatrix.setUsage(T.DynamicDrawUsage);
  line.frustumCulled = false;
  scene.add(line);
  const skidPositions = new Float32Array(420 * 6),
    skidGeometry = new T.BufferGeometry();
  skidGeometry.setAttribute(
    "position",
    new T.BufferAttribute(skidPositions, 3),
  );
  skidGeometry.setDrawRange(0, 0);
  const skidMaterial = new T.LineBasicMaterial({
      color: "#1a2330",
      transparent: true,
      opacity: 0.65,
    }),
    skids = new T.LineSegments(skidGeometry, skidMaterial);
  skids.frustumCulled = false;
  scene.add(skids);
  let skidIndex = 0,
    skidCount = 0,
    lastSkid: { x: number; z: number }[] | null = null,
    lastTick = -1,
    cameraYaw = sim.player.heading;
  const sparkPositions = new Float32Array(48 * 3),
    sparkLife = new Float32Array(48),
    sparkVelocity = new Float32Array(48 * 3);
  const sparkGeometry = new T.BufferGeometry();
  sparkGeometry.setAttribute(
    "position",
    new T.BufferAttribute(sparkPositions, 3),
  );
  const sparkMaterial = new T.PointsMaterial({
    color: "#ffbd75",
    size: 0.2,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const sparks = new T.Points(sparkGeometry, sparkMaterial);
  sparks.frustumCulled = false;
  scene.add(sparks);
  sparkPositions.fill(-1000);
  let sparkIndex = 0;
  const safeColor = new T.Color("#9bd9bd"),
    brakeColor = new T.Color("#ee9d7e");
  const contact = new T.InstancedMesh(
    new T.PlaneGeometry(4.2, 5.25).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 corner;
        void main() {
          corner = uv * 2.0 - 1.0;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `varying vec2 corner;
        void main() {
          float fade = 1.0 - smoothstep(0.15, 1.0, dot(corner, corner));
          gl_FragColor = vec4(0.035, 0.04, 0.05, fade * 0.64);
        }`,
    }),
    sim.cars.length,
  );
  contact.frustumCulled = false;
  contact.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(contact);
  const dummy = new T.Object3D();
  let resolution = 1,
    workloadTime = 0,
    frameAverage = 1 / 60;
  const resize = () => {
    const w = target.clientWidth,
      h = target.clientHeight;
    if (!w || !h) return;
    const budget = high ? 2_450_000 : 1_250_000;
    renderer.setPixelRatio(
      resolution *
        Math.min(
          devicePixelRatio,
          high ? 1.5 : 1.05,
          Math.sqrt(budget / (w * h)),
        ),
    );
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  const p = sim.player,
    start = projectToTrack(sim.samples, p.x, p.z);
  camera.position.set(
    p.x - Math.sin(p.heading) * 10,
    start.y + 5,
    p.z - Math.cos(p.heading) * 10,
  );
  return {
    mode: "3d",
    resize,
    draw: (state, dt, replay, racingLine) => {
      if (!high && dt > 0) {
        frameAverage += (dt - frameAverage) * (1 - Math.exp(-dt * 1.8));
        workloadTime += dt;
        if (workloadTime > 2.4 && frameAverage > 0.031 && resolution > 0.68) {
          resolution = Math.max(0.68, resolution * 0.86);
          workloadTime = 0;
          resize();
        }
      }
      const player = state.player;
      let playerRoad = start;
      for (let i = 0; i < state.cars.length; i++) {
        const car = state.cars[i],
          m = models[i],
          road = projectToTrack(state.samples, car.x, car.z);
        m.group.position.set(car.x, road.y + 0.05, car.z);
        if (i === state.playerId) playerRoad = road;
        m.group.rotation.set(
          -Math.atan(
            road.slope * Math.cos(car.heading - Math.atan2(road.tx, road.tz)),
          ),
          car.heading,
          car.steer * Math.min(Math.abs(car.speed) * 0.002, 0.07),
        );
        dummy.position.set(car.x, road.y + 0.11, car.z);
        dummy.rotation.copy(m.group.rotation);
        dummy.rotation.z = 0;
        dummy.updateMatrix();
        contact.setMatrixAt(i, dummy.matrix);
        m.tail.visible = car.lastInput.brake > 0.1;
        m.flame.visible = car.boosting || car.turbo > 0;
        m.flame.scale.y = 0.8 + Math.sin(state.tick * 0.8) * 0.2;
        for (const wheel of m.wheels) {
          wheel.tire.rotation.x += (car.speed * dt) / 0.43;
          if (wheel.front) wheel.pivot.rotation.y = -car.steer * 0.4;
        }
      }
      contact.instanceMatrix.needsUpdate = true;
      const pose = replay
        ? ghostPose(replay, state.time + player.penalty)
        : null;
      ghost.group.visible = !!pose;
      if (pose) {
        const road = projectToTrack(state.samples, pose.x, pose.z);
        ghost.group.position.set(pose.x, road.y + 0.12, pose.z);
        ghost.group.rotation.y = pose.heading;
      }
      line.visible = racingLine;
      if (racingLine) {
        for (let i = 0; i < 28; i++) {
          const t = player.progress + ((i + 1) * 3.7) / state.length,
            point = trackPose(state.samples, t),
            safe = cornerSpeed(state.samples, t, state.length, 16);
          dummy.position.set(point.x, point.y + 0.16, point.z);
          dummy.rotation.set(0, Math.atan2(point.tx, point.tz), 0);
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          line.setMatrixAt(i, dummy.matrix);
          line.setColorAt(
            i,
            Math.abs(player.speed) > safe + 4 ? brakeColor : safeColor,
          );
        }
        line.instanceMatrix.needsUpdate = true;
        if (line.instanceColor) line.instanceColor.needsUpdate = true;
      }
      if (state.tick < lastTick) {
        lastSkid = null;
        skidCount = 0;
        skidIndex = 0;
        skidGeometry.setDrawRange(0, 0);
        sparkLife.fill(0);
        sparkPositions.fill(-1000);
      }
      const sparkDt = Math.min(dt, 0.05);
      for (let i = 0; i < 48; i++)
        if (sparkLife[i] > 0) {
          sparkLife[i] -= sparkDt;
          const j = i * 3;
          if (sparkLife[i] <= 0) sparkPositions[j + 1] = -1000;
          else {
            sparkVelocity[j + 1] -= 6 * sparkDt;
            for (let k = 0; k < 3; k++)
              sparkPositions[j + k] += sparkVelocity[j + k] * sparkDt;
          }
        }
      if (
        player.drifting &&
        player.driftCharge > 0.3 &&
        lastTick !== state.tick
      ) {
        const y = playerRoad.y;
        for (const side of [-1, 1]) {
          const i = sparkIndex,
            j = i * 3;
          sparkIndex = (sparkIndex + 1) % 48;
          sparkLife[i] = 0.3;
          sparkPositions.set(
            [
              player.x -
                Math.sin(player.heading) +
                Math.cos(player.heading) * side,
              y + 0.3,
              player.z -
                Math.cos(player.heading) -
                Math.sin(player.heading) * side,
            ],
            j,
          );
          sparkVelocity.set(
            [-player.vx * 0.15 + side * 2, 1.5, -player.vz * 0.15],
            j,
          );
        }
      }
      sparkMaterial.color.set(
        player.driftCharge >= 2.3
          ? "#d8a5ff"
          : player.driftCharge >= 1.1
            ? "#ffc16e"
            : "#9fe8ed",
      );
      sparkGeometry.attributes.position.needsUpdate = true;
      if (lastTick !== state.tick) {
        lastTick = state.tick;
        if (player.drifting) {
          const road = playerRoad,
            positions = [-1, 1].map((side) => ({
              x:
                player.x -
                Math.sin(player.heading) +
                Math.cos(player.heading) * side,
              z:
                player.z -
                Math.cos(player.heading) -
                Math.sin(player.heading) * side,
            }));
          if (lastSkid)
            for (let side = 0; side < 2; side++) {
              const a = lastSkid[side],
                b = positions[side];
              skidPositions.set(
                [a.x, road.y + 0.17, a.z, b.x, road.y + 0.17, b.z],
                skidIndex * 6,
              );
              skidIndex = (skidIndex + 1) % 420;
              skidCount = Math.min(420, skidCount + 1);
            }
          lastSkid = positions;
          skidGeometry.attributes.position.needsUpdate = true;
          skidGeometry.setDrawRange(0, skidCount * 2);
        } else lastSkid = null;
      }
      const road = playerRoad,
        v = Math.hypot(player.vx, player.vz),
        direction = v > 5 ? Math.atan2(player.vx, player.vz) : player.heading;
      cameraYaw +=
        Math.atan2(
          Math.sin(direction - cameraYaw),
          Math.cos(direction - cameraYaw),
        ) *
        (1 - Math.exp(-dt * 5));
      const portrait = Math.max(0, 1 - camera.aspect);
      const distance = 9 + v * 0.1 + portrait * 6;
      desired.set(
        player.x - Math.sin(cameraYaw) * distance,
        road.y + 4.9 + v * 0.015 + portrait * 4,
        player.z - Math.cos(cameraYaw) * distance,
      );
      camera.position.lerp(desired, 1 - Math.exp(-dt * 7));
      look.set(
        player.x + Math.sin(cameraYaw) * 6,
        road.y + 1.05,
        player.z + Math.cos(cameraYaw) * 6,
      );
      camera.lookAt(look);
      const targetFov =
        64 +
        v * 0.13 +
        portrait * 16 +
        (player.boosting || player.turbo > 0 ? 5 : 0);
      if (Math.abs(camera.fov - targetFov) > 0.02) {
        camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-dt * 4));
        camera.updateProjectionMatrix();
      }
      atmosphere.update(state.time, player.x, road.y, player.z);
      world.update(state.time, camera.position);
      renderer.render(scene, camera);
    },
    dispose: () => {
      atmosphere.dispose();
      sparkGeometry.dispose();
      sparkMaterial.dispose();
      skidGeometry.dispose();
      skidMaterial.dispose();
      world.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
