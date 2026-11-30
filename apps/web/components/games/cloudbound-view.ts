import * as T from "three";
import { CLOUD_PLATFORMS, type CloudSimulation } from "@onlinearcade/core";
export type CloudView = {
  mode: "3d" | "2d";
  resize: () => void;
  draw: (sim: CloudSimulation, dt: number) => void;
  dispose: () => void;
};
const PALETTES = [
  { top: 0x9dc9ae, rock: 0x9b8a86, leaf: 0xf0b58d },
  { top: 0xb3d7e5, rock: 0x7e8da6, leaf: 0x8ac7c2 },
  { top: 0xc3b4de, rock: 0x817999, leaf: 0xd8b5ce },
];
export function createCloudView(
  target: HTMLElement,
  sim: CloudSimulation,
): CloudView {
  let renderer: T.WebGLRenderer;
  try {
    renderer = new T.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
  } catch {
    return createCloudCanvas(target);
  }
  const scene = new T.Scene();
  scene.background = new T.Color(0xc3d6df);
  scene.fog = new T.FogExp2(0xc3d6df, 0.012);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = target.clientWidth >= 650;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  target.appendChild(renderer.domElement);
  const camera = new T.PerspectiveCamera(52, 1, 0.1, 220);
  scene.add(new T.HemisphereLight(0xffe8c9, 0x7183a7, 2.5));
  const sun = new T.DirectionalLight(0xffdfb4, 3.1);
  sun.position.set(-20, 40, -10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -22;
  sun.shadow.camera.right = 22;
  sun.shadow.camera.top = 22;
  sun.shadow.camera.bottom = -22;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);
  const mat = (color: number, roughness = 0.8) =>
    new T.MeshStandardMaterial({ color, roughness });
  const add = (
    geo: T.BufferGeometry,
    material: T.Material,
    parent: T.Object3D,
    x = 0,
    y = 0,
    z = 0,
  ) => {
    const m = new T.Mesh(geo, material);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const islands = CLOUD_PLATFORMS.map((p) => {
    const group = new T.Group(),
      theme = PALETTES[Math.min(2, Math.floor(p.id / 10))],
      stone = mat(theme.rock),
      top = mat(
        p.kind === "checkpoint" || p.kind === "goal" ? 0xf2d6a0 : theme.top,
      );
    const pose = sim.pose(p);
    group.position.set(pose.x, p.y, p.z);
    scene.add(group);
    add(new T.BoxGeometry(p.w, 0.5, p.d), top, group, 0, -0.25);
    add(
      new T.CylinderGeometry(p.w * 0.53, 0.2, 3.8, 5),
      stone,
      group,
      0,
      -2.3,
    ).rotation.y = p.id * 0.7;
    const rim = new T.LineSegments(
      new T.EdgesGeometry(new T.BoxGeometry(p.w, 0.5, p.d)),
      new T.LineBasicMaterial({ color: 0xf4dfb4 }),
    );
    rim.position.y = -0.25;
    group.add(rim);
    if (p.kind === "crumble") {
      const line = new T.LineSegments(
        new T.EdgesGeometry(new T.BoxGeometry(p.w, 0.52, p.d)),
        new T.LineBasicMaterial({ color: 0xd77e6a }),
      );
      line.position.y = -0.24;
      group.add(line);
      for (let j = 0; j < 3; j++) {
        const crack = add(
          new T.BoxGeometry(0.045, 0.02, p.d * 0.5),
          mat(0x6e677d),
          group,
          -1 + j,
          0.02,
        );
        crack.rotation.y = 0.5 * j;
      }
    }
    for (let k = 0; k < 3; k++) {
      const vine = add(
        new T.CylinderGeometry(0.035, 0.02, 1.5 + k * 0.4, 4),
        mat(0x6c9785),
        group,
        p.w * 0.46,
        -1 - k * 0.1,
        (k - 1) * p.d * 0.3,
      );
      vine.rotation.z = 0.1 * Math.sin(k + p.id);
    }
    if (p.id % 10 === 0) {
      for (const side of [-1, 1]) {
        add(
          new T.CylinderGeometry(0.18, 0.3, 2.2, 7),
          mat(0xd5c6af),
          group,
          side * (p.w / 2 - 0.6),
          1.1,
          1.4,
        );
        add(
          new T.SphereGeometry(0.95, 6, 5),
          mat(theme.leaf),
          group,
          side * (p.w / 2 - 0.6),
          2.7,
          1.4,
        );
      }
      const ring = add(
        new T.TorusGeometry(1.35, 0.07, 8, 40),
        new T.MeshStandardMaterial({
          color: 0xffd383,
          emissive: 0xd5a85c,
          emissiveIntensity: 0.7,
        }),
        group,
        0,
        0.12,
        0,
      );
      ring.rotation.x = -Math.PI / 2;
    } else if (p.id % 3 === 0) {
      for (const side of [-1, 1]) {
        const grass = add(
          new T.ConeGeometry(0.2, 0.65, 4),
          mat(theme.leaf),
          group,
          side * p.w * 0.38,
          0.32,
          p.d * 0.35,
        );
        grass.rotation.z = side * 0.25;
      }
    }
    if (p.id >= 10 && p.id < 20 && p.id % 2 === 0) {
      add(
        new T.CylinderGeometry(0.3, 0.38, 2.1, 6),
        mat(0xd2d7e3),
        group,
        -p.w * 0.38,
        1.05,
        p.d * 0.35,
      );
      add(
        new T.BoxGeometry(0.8, 0.18, 0.7),
        mat(0xe6dfce),
        group,
        -p.w * 0.38,
        2.15,
        p.d * 0.35,
      );
    }
    return group;
  });
  const crystals = CLOUD_PLATFORMS.map((p) => {
    const m = add(
      new T.OctahedronGeometry(0.29),
      new T.MeshStandardMaterial({
        color: 0xffdb90,
        emissive: 0xe6ad56,
        emissiveIntensity: 0.55,
        metalness: 0.4,
        roughness: 0.3,
      }),
      scene,
    );
    return m;
  });
  const portal = new T.Group();
  portal.position.set(
    CLOUD_PLATFORMS[30].x,
    CLOUD_PLATFORMS[30].y + 2,
    CLOUD_PLATFORMS[30].z,
  );
  scene.add(portal);
  add(new T.TorusGeometry(1.7, 0.18, 12, 48), mat(0xf1d9a6), portal);
  const portalGlow = add(
    new T.CircleGeometry(1.5, 48),
    new T.MeshBasicMaterial({
      color: 0xd5f5f1,
      transparent: true,
      opacity: 0.32,
      side: T.DoubleSide,
    }),
    portal,
  );
  portalGlow.castShadow = false;
  const player = new T.Group();
  scene.add(player);
  const body = mat(0xf5dcb7),
    orange = mat(0xe89a6d),
    dark = mat(0x344763),
    visor = mat(0x6ba7b5, 0.25);
  add(new T.CapsuleGeometry(0.34, 0.45, 4, 8), body, player, 0, 0.85);
  add(new T.SphereGeometry(0.36, 12, 8), body, player, 0, 1.35);
  add(new T.BoxGeometry(0.58, 0.2, 0.22), visor, player, 0, 1.36, 0.26);
  add(new T.BoxGeometry(0.48, 0.5, 0.22), orange, player, 0, 0.9, -0.35);
  const legs = [-1, 1].map((side) => {
    const pivot = new T.Group();
    pivot.position.set(side * 0.19, 0.45, 0);
    player.add(pivot);
    add(new T.CapsuleGeometry(0.12, 0.28, 3, 6), dark, pivot, 0, -0.13);
    add(new T.BoxGeometry(0.25, 0.13, 0.4), orange, pivot, 0, -0.38, 0.05);
    return pivot;
  });
  const arms = [-1, 1].map((side) => {
    const arm = new T.Group();
    arm.position.set(side * 0.4, 1.05, 0);
    player.add(arm);
    add(new T.CapsuleGeometry(0.09, 0.28, 3, 6), orange, arm, 0, -0.12);
    return arm;
  });
  const scarf = add(
    new T.BoxGeometry(0.2, 0.055, 0.75),
    orange,
    player,
    0.13,
    1.2,
    -0.55,
  );
  const shadow = add(
    new T.CircleGeometry(0.5, 32),
    new T.MeshBasicMaterial({
      color: 0x344153,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
    }),
    scene,
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.castShadow = false;
  const landing = add(
    new T.RingGeometry(0.38, 0.46, 32),
    new T.MeshBasicMaterial({
      color: 0xffe8b1,
      transparent: true,
      opacity: 0.8,
      side: T.DoubleSide,
    }),
    scene,
  );
  landing.rotation.x = -Math.PI / 2;
  landing.castShadow = false;
  const clouds = new T.Group();
  scene.add(clouds);
  const cloudMat = new T.MeshStandardMaterial({
    color: 0xfff4e6,
    roughness: 1,
    transparent: true,
    opacity: 0.78,
  });
  for (let i = 0; i < 45; i++) {
    const x = Math.sin(i * 17) * 24,
      z = i * 4.4 - 12,
      y = Math.cos(i * 7) * 3 - 8;
    for (let k = 0; k < 3; k++) {
      const c = add(
        new T.SphereGeometry(1, 7, 5),
        cloudMat,
        clouds,
        x + k * 1.8,
        y,
        z,
      );
      c.scale.set(3, 1.1 + k * 0.15, 2);
      c.castShadow = false;
      c.receiveShadow = false;
    }
  }
  const particles = new T.BufferGeometry(),
    positions = new Float32Array(100 * 3);
  for (let i = 0; i < 100; i++) {
    positions[i * 3] = Math.sin(i * 4) * 20;
    positions[i * 3 + 1] = Math.cos(i * 13) * 12;
    positions[i * 3 + 2] = i * 2;
  }
  particles.setAttribute("position", new T.BufferAttribute(positions, 3));
  const dust = new T.Points(
    particles,
    new T.PointsMaterial({
      color: 0xffebbd,
      size: 0.07,
      transparent: true,
      opacity: 0.8,
    }),
  );
  scene.add(dust);
  const nextRing = add(
    new T.TorusGeometry(1, 0.035, 8, 48),
    new T.MeshBasicMaterial({
      color: 0xd2fff2,
      transparent: true,
      opacity: 0.83,
    }),
    scene,
  );
  nextRing.castShadow = false;
  nextRing.rotation.x = -Math.PI / 2;
  const cameraTarget = new T.Vector3(),
    desired = new T.Vector3();
  camera.position.set(sim.x, sim.y + 10, sim.z - 14);
  const resize = () => {
    camera.aspect =
      Math.max(1, target.clientWidth) / Math.max(1, target.clientHeight);
    camera.fov = 52 + Math.max(0, 1 - camera.aspect) * 21;
    camera.updateProjectionMatrix();
    renderer.setSize(target.clientWidth, target.clientHeight);
  };
  resize();
  const skyColors = [
      new T.Color(0xc3d6df),
      new T.Color(0x9fbdd4),
      new T.Color(0x9c9fca),
    ],
    color = new T.Color();
  return {
    mode: "3d",
    resize,
    draw(s, dt) {
      const region = Math.max(0, Math.min(2, s.z / 58)),
        index = Math.floor(region);
      color
        .copy(skyColors[index])
        .lerp(skyColors[Math.min(2, index + 1)], region - index);
      (scene.background as T.Color).copy(color);
      (scene.fog as T.FogExp2).color.copy(color);
      CLOUD_PLATFORMS.forEach((p, i) => {
        const v = s.pose(p),
          g = islands[i];
        g.position.x = v.x;
        g.visible = s.visible(p);
        const c = s.crumble.get(p.id);
        g.rotation.z =
          c && c.left > 0 ? Math.sin(s.time * 45) * (0.02 * (1.3 - c.left)) : 0;
        crystals[i].visible = p.id >= s.startAt && !s.crystals.has(p.id);
        crystals[i].position.set(
          v.x,
          p.y + 1.8 + Math.sin(s.time * 2 + i) * 0.12,
          p.z,
        );
        crystals[i].rotation.y = s.time * 1.8;
      });
      player.position.set(s.x, s.y, s.z);
      if (Math.hypot(s.vx, s.vz) > 0.3) {
        const heading = Math.atan2(s.vx, s.vz),
          d = Math.atan2(
            Math.sin(heading - player.rotation.y),
            Math.cos(heading - player.rotation.y),
          );
        player.rotation.y += d * (1 - Math.exp(-dt * 12));
      }
      const run =
        s.standing !== null
          ? Math.sin(s.time * 13) *
            Math.min(1, Math.hypot(s.vx, s.vz) / 5) *
            0.6
          : 0;
      legs[0].rotation.x = run;
      legs[1].rotation.x = -run;
      arms.forEach(
        (a, i) => (a.rotation.x = s.standing === null ? -1.1 : i ? run : -run),
      );
      scarf.rotation.x = 0.15 + Math.sin(s.time * 8) * 0.12;
      player.scale.set(
        1 + s.landPulse * 0.04,
        1 - s.landPulse * 0.06,
        1 + s.landPulse * 0.04,
      );
      const below = CLOUD_PLATFORMS.filter(
        (p) =>
          s.visible(p) &&
          p.y <= s.y + 0.05 &&
          Math.abs(s.x - s.pose(p).x) <= p.w / 2 &&
          Math.abs(s.z - p.z) <= p.d / 2,
      ).sort((a, b) => b.y - a.y)[0];
      shadow.visible = landing.visible = !!below;
      if (below) {
        shadow.position.set(s.x, below.y + 0.06, s.z);
        landing.position.copy(shadow.position);
        shadow.scale.setScalar(Math.max(0.5, 1 - (s.y - below.y) * 0.05));
        landing.visible = s.standing === null;
      }
      const next = CLOUD_PLATFORMS[s.reached + 1];
      nextRing.visible = !!next && s.visible(next);
      if (next && nextRing.visible) {
        const pose = s.pose(next);
        nextRing.position.set(pose.x, pose.y + 0.08, pose.z);
        nextRing.scale.setScalar(1.23 + Math.sin(s.time * 5) * 0.12);
      }
      const portrait = Math.max(0, 1 - camera.aspect);
      desired.set(s.x, s.y + 9.5 + portrait * 2.8, s.z - 13.5 - portrait * 3.4);
      camera.position.lerp(desired, 1 - Math.exp(-dt * 6));
      cameraTarget.set(s.x, s.y + 1.1, s.z + 4.5);
      camera.lookAt(cameraTarget);
      sun.position.set(s.x - 14, s.y + 28, s.z - 12);
      sun.target.position.set(s.x, s.y, s.z + 5);
      sun.target.updateMatrixWorld();
      portal.rotation.z = Math.sin(s.time * 0.7) * 0.06;
      dust.position.x = Math.sin(s.time * 0.2);
      renderer.render(scene, camera);
    },
    dispose() {
      const geometries = new Set<T.BufferGeometry>(),
        materials = new Set<T.Material>();
      scene.traverse((o) => {
        const m = o as T.Mesh;
        if (m.geometry) geometries.add(m.geometry);
        if (m.material)
          (Array.isArray(m.material) ? m.material : [m.material]).forEach((a) =>
            materials.add(a),
          );
      });
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      sun.shadow.map?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}

const CANVAS_THEMES = [
  {
    sky: ["#29365d", "#7b9aaf", "#f8c8a6"],
    surface: ["#bdd6a0", "#769c7b"],
    leaf: "#e2a980",
  },
  {
    sky: ["#1d3159", "#669ab5", "#c6e3dc"],
    surface: ["#b7d8d6", "#7399a5"],
    leaf: "#78b7af",
  },
  {
    sky: ["#211f48", "#63567f", "#dec0bf"],
    surface: ["#d7bad8", "#9180b0"],
    leaf: "#d897bc",
  },
] as const;

function createCloudCanvas(target: HTMLElement): CloudView {
  const canvas = document.createElement("canvas"),
    backdrop = document.createElement("canvas"),
    g = canvas.getContext("2d"),
    bg = backdrop.getContext("2d");
  if (!g || !bg) throw new Error("Canvas unavailable");
  canvas.setAttribute("aria-label", "Cloudbound floating islands");
  target.appendChild(canvas);
  let w = 960,
    h = 540,
    lastTheme = -1;
  let follow: { x: number; y: number; z: number } | null = null;
  const resize = () => {
    w = Math.max(1, target.clientWidth);
    h = Math.max(1, target.clientHeight);
    const ratio = Math.min(devicePixelRatio, 1.5);
    canvas.width = w * ratio;
    canvas.height = h * ratio;
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    backdrop.width = w;
    backdrop.height = h;
    lastTheme = -1;
  };
  const drawSky = (region: number) => {
    const theme = CANVAS_THEMES[region];
    const sky = bg.createLinearGradient(0, 0, 0, h);
    theme.sky.forEach((color, index) => sky.addColorStop(index / 2, color));
    bg.fillStyle = sky;
    bg.fillRect(0, 0, w, h);
    const sx = w * 0.81,
      sy = h * 0.22,
      radius = Math.min(w, h) * 0.17;
    const light = bg.createRadialGradient(sx, sy, 0, sx, sy, radius);
    light.addColorStop(0, "#ffe4bba1");
    light.addColorStop(1, "#ffe4bb00");
    bg.fillStyle = light;
    bg.fillRect(sx - radius, sy - radius, radius * 2, radius * 2);
    bg.fillStyle = "#fff1cebc";
    bg.beginPath();
    bg.arc(sx, sy, radius * 0.3, 0, Math.PI * 2);
    bg.fill();
    if (region === 2) {
      for (let i = 0; i < 68; i++) {
        bg.globalAlpha = 0.24 + (i % 5) * 0.11;
        bg.beginPath();
        bg.arc(
          (((i * 97) % 719) / 719) * w,
          (((i * 43) % 271) / 271) * h * 0.5,
          0.7 + (i % 4) * 0.35,
          0,
          Math.PI * 2,
        );
        bg.fill();
      }
      bg.globalAlpha = 1;
    }
    for (let band = 0; band < 3; band++) {
      bg.fillStyle = ["#f9e1cd2c", "#ffe9d243", "#fff3e364"][band];
      for (let i = 0; i < 9; i++) {
        const x = (((i * 107 + band * 43) % 809) / 808) * w;
        const y = h * (0.33 + band * 0.25 + Math.sin(i * 7 + band) * 0.11);
        const width = w * (0.07 + (i % 4) * 0.025 + band * 0.024);
        const height = h * (0.012 + band * 0.012);
        bg.beginPath();
        bg.ellipse(x, y, width, height, 0, 0, Math.PI * 2);
        bg.ellipse(
          x - width * 0.29,
          y - height * 0.48,
          width * 0.42,
          height * 0.93,
          0,
          0,
          Math.PI * 2,
        );
        bg.ellipse(
          x + width * 0.19,
          y - height * 0.6,
          width * 0.48,
          height * 0.85,
          0,
          0,
          Math.PI * 2,
        );
        bg.fill();
      }
    }
  };
  const poly = (points: { x: number; y: number }[], fill: string) => {
    g.fillStyle = fill;
    g.beginPath();
    points.forEach((point, i) =>
      i ? g.lineTo(point.x, point.y) : g.moveTo(point.x, point.y),
    );
    g.closePath();
    g.fill();
  };
  resize();
  return {
    mode: "2d",
    resize,
    draw(s, dt) {
      if (!follow || s.respawnPulse > 0.94) follow = { x: s.x, y: s.y, z: s.z };
      const blend = 1 - Math.exp(-dt * 9);
      follow.x += (s.x - follow.x) * blend;
      follow.y += (s.y - follow.y) * blend;
      follow.z += (s.z - follow.z) * blend;
      const camera = follow;
      const scale = Math.min(w / (w < h ? 18 : 23), h / 15);
      const project = (x: number, y: number, z: number) => ({
        x: w / 2 - (x - camera.x) * scale,
        y: h * 0.65 - (z - camera.z) * scale * 0.5 - (y - camera.y) * scale,
      });
      g.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
      const region = Math.min(2, Math.floor(s.reached / 10));
      if (region !== lastTheme) {
        drawSky(region);
        lastTheme = region;
      }
      g.drawImage(backdrop, 0, 0);
      for (let i = CLOUD_PLATFORMS.length - 1; i >= 0; i--) {
        const p = CLOUD_PLATFORMS[i];
        if (p.z < s.z - 10 || p.z > s.z + 50 || !s.visible(p)) continue;
        const v = s.pose(p),
          center = project(v.x, p.y, p.z),
          width = p.w * scale,
          depth = p.d * scale * 0.5,
          left = center.x - width / 2,
          top = center.y - depth / 2,
          base = top + depth,
          right = left + width;
        if (base + 3.7 * scale < 0 || top - 2 * scale > h) continue;
        const theme = CANVAS_THEMES[Math.min(2, Math.floor(p.id / 10))];
        const tip = {
          x: center.x + Math.sin(p.id * 3.7) * width * 0.13,
          y: base + scale * 3.5,
        };
        const shoulder = { x: right - width * 0.12, y: base + scale * 0.68 };
        const darkFace = { x: left + width * 0.29, y: base + scale * 1.85 };
        poly(
          [
            { x: left, y: base },
            { x: right, y: base },
            shoulder,
            tip,
            darkFace,
            { x: left + width * 0.09, y: base + scale * 0.8 },
          ],
          "#665871",
        );
        poly(
          [
            { x: left + width * 0.28, y: base },
            { x: center.x + width * 0.09, y: base },
            tip,
            darkFace,
          ],
          "#504959",
        );
        poly(
          [
            { x: center.x + width * 0.09, y: base },
            { x: right, y: base },
            shoulder,
            tip,
          ],
          "#8b7585",
        );
        g.strokeStyle = "#e9bda745";
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(left + width * 0.1, base + scale * 0.8);
        g.lineTo(left + width * 0.54, base + scale * 0.91);
        g.lineTo(right - width * 0.13, base + scale * 0.72);
        g.stroke();
        const landmark = p.kind === "checkpoint" || p.kind === "goal";
        const shade = g.createLinearGradient(left, top, right, base);
        shade.addColorStop(0, landmark ? "#f2dbac" : theme.surface[0]);
        shade.addColorStop(1, landmark ? "#cba781" : theme.surface[1]);
        g.fillStyle = shade;
        g.fillRect(left, top, width, depth);
        g.strokeStyle = landmark ? "#ffe2a7" : "#f8eed9a8";
        g.lineWidth = landmark ? 2.2 : 1.4;
        g.strokeRect(left, top, width, depth);
        g.fillStyle = "#3b394321";
        const bands = Math.ceil(p.w / 1.35);
        for (let col = 1; col < bands; col++) {
          g.fillRect(left + (col / bands) * width, top + 2, 1, depth - 4);
        }
        g.fillRect(left + 2, top + depth * 0.3, width - 4, 1);
        g.fillRect(left + 2, top + depth * 0.72, width - 4, 1);
        if (p.kind === "crumble") {
          g.strokeStyle = "#57394ec4";
          g.lineWidth = 1.7;
          g.beginPath();
          g.moveTo(left + width * 0.25, top + 1);
          g.lineTo(left + width * 0.45, top + depth * 0.36);
          g.lineTo(left + width * 0.36, top + depth * 0.62);
          g.lineTo(left + width * 0.55, base - 1);
          g.stroke();
        }
        for (const side of [-1, 1]) {
          const x = center.x + side * width * 0.38;
          const y = top + depth * 0.23;
          g.fillStyle = "#333c3e38";
          g.beginPath();
          g.ellipse(
            x + scale * 0.1,
            y + 1,
            scale * 0.43,
            scale * 0.14,
            0,
            0,
            Math.PI * 2,
          );
          g.fill();
          if (landmark || p.id % 3 === 0) {
            const trunk = scale * (landmark ? 0.85 : 0.36);
            g.fillStyle = "#63505e";
            g.fillRect(x - scale * 0.07, y - trunk, scale * 0.14, trunk);
            g.fillStyle = theme.leaf;
            g.beginPath();
            g.ellipse(
              x - trunk * 0.2,
              y - trunk,
              trunk * 0.57,
              trunk * 0.34,
              -0.2,
              0,
              Math.PI * 2,
            );
            g.ellipse(
              x + trunk * 0.14,
              y - trunk * 1.24,
              trunk * 0.44,
              trunk * 0.3,
              0.1,
              0,
              Math.PI * 2,
            );
            g.fill();
          }
        }
        if (p.kind === "checkpoint" || p.kind === "goal") {
          g.strokeStyle = "#fff3c2";
          g.lineWidth = 3;
          g.beginPath();
          g.ellipse(
            center.x,
            center.y,
            scale * 1.25,
            scale * 0.4,
            0,
            0,
            Math.PI * 2,
          );
          g.stroke();
        }
        if (p.kind === "goal") {
          g.strokeStyle = "#ffe6a4";
          g.lineWidth = 7;
          g.beginPath();
          g.ellipse(
            center.x,
            center.y - scale * 1.8,
            scale * 1.3,
            scale * 1.7,
            0,
            0,
            Math.PI * 2,
          );
          g.stroke();
        }
        if (p.id >= s.startAt && !s.crystals.has(p.id)) {
          const cr = project(
            v.x,
            p.y + 1.6 + Math.sin(s.time * 3.7 + p.id) * 0.13,
            p.z,
          );
          const size = Math.max(5, scale * 0.16);
          g.fillStyle = "#ffe6ad42";
          g.beginPath();
          g.arc(cr.x, cr.y, size * 1.6, 0, Math.PI * 2);
          g.fill();
          poly(
            [
              { x: cr.x, y: cr.y - size },
              { x: cr.x + size * 0.62, y: cr.y },
              { x: cr.x, y: cr.y + size },
              { x: cr.x - size * 0.62, y: cr.y },
            ],
            "#ffdc91",
          );
          poly(
            [
              { x: cr.x, y: cr.y - size },
              { x: cr.x, y: cr.y + size },
              { x: cr.x - size * 0.62, y: cr.y },
            ],
            "#fff4d3",
          );
        }
        if (p.id === s.reached + 1) {
          const pulse = scale * (1.35 + Math.sin(s.time * 5) * 0.12);
          g.strokeStyle = "#f6fff0";
          g.lineWidth = 3;
          g.beginPath();
          g.ellipse(center.x, center.y, pulse, pulse * 0.32, 0, 0, Math.PI * 2);
          g.stroke();
          g.fillStyle = "#292942";
          g.font = "bold 13px system-ui";
          g.textAlign = "center";
          g.fillText("NEXT", center.x, center.y - scale * 0.4);
        }
      }
      const below = CLOUD_PLATFORMS.filter(
        (p) =>
          s.visible(p) &&
          p.y <= s.y + 0.05 &&
          Math.abs(s.x - s.pose(p).x) < p.w / 2 &&
          Math.abs(s.z - p.z) < p.d / 2,
      ).sort((a, b) => b.y - a.y)[0];
      if (below && s.standing === null) {
        const mark = project(s.x, below.y, s.z);
        g.strokeStyle = "#fff1c3";
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(mark.x, mark.y, scale * 0.5, scale * 0.2, 0, 0, Math.PI * 2);
        g.stroke();
      }
      const pos = project(s.x, s.y, s.z),
        size = scale * 0.35;
      g.fillStyle = "#3f485644";
      g.beginPath();
      g.ellipse(pos.x, pos.y + 4, size * 1.1, size * 0.35, 0, 0, Math.PI * 2);
      g.fill();
      g.save();
      g.translate(pos.x, pos.y);
      g.scale(size, size);
      const stride =
        Math.sin(s.time * 16) * Math.min(0.25, Math.hypot(s.vx, s.vz) * 0.04);
      g.fillStyle = "#35405f";
      g.fillRect(-0.77, -0.98 - stride, 0.57, 0.95);
      g.fillRect(0.2, -0.98 + stride, 0.57, 0.95);
      g.fillStyle = "#f7c497";
      g.fillRect(-0.81, -0.3 - stride, 0.68, 0.3);
      g.fillRect(0.14, -0.3 + stride, 0.68, 0.3);
      g.fillStyle = "#d77759";
      g.beginPath();
      g.ellipse(0, -1.8, 0.94, 1.16, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#f6ad7d";
      g.beginPath();
      g.ellipse(-0.19, -1.81, 0.68, 0.96, -0.16, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#ffedd2";
      g.beginPath();
      g.ellipse(0, -3.11, 0.85, 0.88, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#29455e";
      g.fillRect(-0.67, -3.34, 1.34, 0.56);
      g.fillStyle = "#8dd7df";
      g.fillRect(-0.55, -3.3, 0.88, 0.17);
      g.fillStyle = "#ffc98d";
      g.fillRect(-0.42, -1.79, 0.61, 0.14);
      g.restore();
    },
    dispose() {
      canvas.remove();
    },
  };
}
