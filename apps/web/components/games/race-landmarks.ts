import * as T from "three";
import {
  projectToTrack,
  trackLength,
  trackPose,
  type Point3,
  type TrackDefinition,
} from "@onlinearcade/core";

type Shape = "box" | "column" | "roof" | "beacon" | "light";
type Anchor = Point3 & { heading: number };
type Span = readonly [number, number, number];
type Piece = {
  color: string;
  matrix: T.Matrix4;
};
type SceneBuilder = ReturnType<typeof createBuilder>;
type LandmarkBuilder = ReturnType<SceneBuilder["at"]>;

// Each course uses at most five instanced draws, plus the Canyon arch.
function createBuilder(scene: T.Scene) {
  const batches = new Map<Shape, Piece[]>();
  const dummy = new T.Object3D();
  const first = new T.Vector3();
  const second = new T.Vector3();
  const direction = new T.Vector3();
  const up = new T.Vector3(0, 1, 0);
  const paint = new T.Color();
  function add(shape: Shape, color: string) {
    dummy.updateMatrix();
    const pieces = batches.get(shape) ?? [];
    if (!batches.has(shape)) batches.set(shape, pieces);
    pieces.push({ color, matrix: dummy.matrix.clone() });
  }
  return {
    at(anchor: Anchor) {
      const sine = Math.sin(anchor.heading);
      const cosine = Math.cos(anchor.heading);
      const position = (target: T.Vector3, x: number, y: number, z: number) =>
        target.set(
          anchor.x + x * cosine + z * sine,
          anchor.y + y,
          anchor.z - x * sine + z * cosine,
        );
      return {
        piece(
          shape: Shape,
          color: string,
          x: number,
          y: number,
          z: number,
          width: number,
          height: number,
          depth: number,
          rotation = 0,
          roll = 0,
        ) {
          position(dummy.position, x, y, z);
          dummy.rotation.set(0, anchor.heading + rotation, roll);
          dummy.scale.set(width, height, depth);
          add(shape, color);
        },
        span(color: string, from: Span, to: Span, width: number) {
          position(first, ...from);
          position(second, ...to);
          direction.subVectors(second, first);
          dummy.position.addVectors(first, second).multiplyScalar(0.5);
          dummy.scale.set(width, direction.length(), width);
          dummy.quaternion.setFromUnitVectors(up, direction.normalize());
          add("column", color);
        },
      };
    },
    flush() {
      const solid = new T.MeshStandardMaterial({
        color: "#ffffff",
        roughness: 0.84,
      });
      const lit =
        batches.has("light") || batches.has("beacon")
          ? new T.MeshBasicMaterial({ color: "#ffffff" })
          : null;
      for (const [shape, pieces] of batches) {
        const geometry =
          shape === "column"
            ? new T.CylinderGeometry(0.5, 0.5, 1, 8)
            : shape === "roof"
              ? new T.CylinderGeometry(1, 1, 1, 3)
                  .rotateX(-Math.PI / 2)
                  .scale(1 / Math.sqrt(3), 2 / 3, 1)
                  .translate(0, -1 / 6, 0)
              : shape === "beacon"
                ? new T.OctahedronGeometry(0.5)
                : new T.BoxGeometry(1, 1, 1);
        const glow = shape === "beacon" || shape === "light";
        const mesh = new T.InstancedMesh(
          geometry,
          glow && lit ? lit : solid,
          pieces.length,
        );
        mesh.name = `Circuit landmarks · ${shape}`;
        pieces.forEach(({ matrix, color }, index) => {
          mesh.setMatrixAt(index, matrix);
          mesh.setColorAt(index, paint.set(color));
        });
        mesh.computeBoundingSphere();
        scene.add(mesh);
      }
    },
  };
}

function waterfront(build: LandmarkBuilder) {
  const { piece } = build;
  piece("column", "#645d53", 0, 0.1, 0, 18, 6.4, 17, 0.2);
  piece("column", "#a9987f", 0, 3.1, 0, 14, 1.4, 13, 0.2);
  piece("column", "#f2dbb5", 0, 5.65, 0, 8.7, 4.8, 8.7);
  for (let i = 0; i < 7; i++) {
    const width = 7.8 - i * 0.46;
    piece(
      "column",
      i === 2 || i === 5 ? "#bc644f" : "#e4d5b7",
      0,
      8.3 + i * 2.65,
      0,
      width,
      2.67,
      width,
    );
  }
  piece("column", "#254456", 0, 26.3, 0, 7.3, 0.95, 7.3);
  piece("column", "#546d78", 0, 28.35, 0, 4.3, 3.3, 4.3);
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const x = Math.cos(angle);
    const z = Math.sin(angle);
    piece("column", "#c6b391", x * 3.4, 27, z * 3.4, 0.22, 1.3, 0.22);
    piece(
      "light",
      i % 2 ? "#ffd27d" : "#ffcc94",
      x * 2,
      28.4,
      z * 2,
      0.2,
      1.6,
      0.67,
      -angle,
    );
    piece("column", "#2e4752", x * 2.3, 28.5, z * 2.3, 0.18, 3.3, 0.18);
  }
  piece("column", "#375564", 0, 30.2, 0, 5.6, 0.65, 5.6);
  piece("beacon", "#ffd6a0", 0, 30.8, 0, 1.2, 1.4, 1.2);
  piece("box", "#284553", 0, 5.45, -4.32, 1.5, 2.6, 0.16);
}

function coastalVillage(build: LandmarkBuilder) {
  const { piece } = build;
  const paint = ["#dfaf8f", "#efccb0", "#d9ba8e", "#c9a1a1", "#e4d7b4"];
  piece("box", "#957762", 0, 0, 0, 30.2, 2.4, 18);
  for (let i = 0; i < paint.length; i++) {
    const x = (i - 2) * 5.8;
    const height = [6, 9.2, 8, 10.7, 6.8][i];
    const z = i % 2 ? 1.4 : 0;
    piece("box", paint[i], x, 1.2 + height / 2, z, 5.6, height, 8);
    piece(
      "roof",
      i % 2 ? "#975448" : "#ac6556",
      x,
      1.2 + height + 0.51,
      z,
      6.1,
      1.65,
      8.45,
    );
    piece("box", "#cbad93", x - 1.5, height + 2.25, z + 1.1, 0.64, 1.3, 0.63);
    piece("box", "#254650", x, 2.35, z - 4.06, 1.16, 2.25, 0.15);
    for (let floor = 0; floor < (height > 8 ? 3 : 2); floor++) {
      for (const column of [-1, 1]) {
        const y = 3.15 + floor * 2.3;
        const pane = x + column * 1.62;
        piece("box", "#364d53", pane, y, z - 4.01, 1.22, 1.6, 0.16);
        piece(
          "light",
          i % 2 ? "#dec9a6" : "#7eaeaa",
          pane,
          y,
          z - 4.1,
          0.7,
          1.24,
          0.025,
        );
        piece("box", "#795a4c", pane, y - 0.85, z - 4.17, 1.46, 0.15, 0.31);
      }
    }
    for (let stripe = 0; stripe < 5; stripe++) {
      piece(
        "box",
        stripe % 2 ? "#aa5d51" : "#ebdaae",
        x + (stripe - 2) * 0.5,
        3.18,
        z - 4.55,
        0.51,
        0.13,
        1.1,
      );
    }
  }
}

function alpineLodge(build: LandmarkBuilder) {
  const { piece, span } = build;
  piece("box", "#6e756e", 0, -0.35, 0, 24, 3.4, 16);
  piece("box", "#805d50", 0, 4.1, 0, 21, 6.7, 13.2);
  piece("box", "#c8aa87", 0, 5.85, 0, 21.1, 3.1, 13.3);
  piece("roof", "#425969", 0, 8.03, 0, 23.5, 4.8, 14.6);
  piece("roof", "#dbe8e8", 0, 8.52, -0.15, 23.8, 4.4, 14.7);
  piece("box", "#5c625c", 6.5, 10, -2.7, 1.3, 4.2, 1.2);
  piece("box", "#edf2eb", 6.5, 12.05, -2.7, 1.45, 0.22, 1.36);
  piece("box", "#704d42", 0, 2.75, -6.66, 2.4, 3.5, 0.24);
  for (const floor of [3.4, 6.05]) {
    for (const x of [-7.4, -3.8, 3.8, 7.4]) {
      piece("box", "#614f48", x, floor, -6.69, 2.2, 1.75, 0.22);
      piece("light", "#e8be7e", x, floor, -6.82, 1.8, 1.33, 0.08);
      piece("box", "#694d42", x, floor, -6.88, 0.17, 1.33, 0.08);
      piece("box", "#f0e4d0", x, floor - 0.89, -6.88, 2.44, 0.18, 0.38);
    }
  }
  piece("box", "#6c5048", 0, 4.88, -7.25, 21.4, 0.34, 1.4);
  for (let i = 0; i <= 12; i++) {
    const x = i * 1.7 - 10.2;
    piece("column", "#d0b292", x, 5.42, -7.9, 0.14, 1.1, 0.14);
  }
  span("#b6a294", [-10.27, 6, -7.9], [10.27, 6, -7.9], 0.2);
}

function snowGallery(
  build: LandmarkBuilder,
  halfWidth: number,
  length: number,
) {
  const { piece, span } = build;
  const side = halfWidth + 2.95;
  for (const x of [-side, side]) {
    piece("box", "#85928b", x, 3.3, 0, 1.28, 14.4, 1.27);
    piece("box", "#c5d7d6", x, 1, -0.69, 0.74, 7.6, 0.17);
    piece("light", "#f5c681", x, 2.5, -0.8, 0.36, 1.1, 0.055);
    span("#536e72", [x, 7.3, 0], [x * 0.73, 10.6, 0], 0.47);
    piece("box", "#788986", x, 10.7, length * 0.15, 1.35, 0.55, length * 0.89);
  }
  piece("box", "#97a59f", 0, 10.65, 0, 2 * side + 1.1, 0.82, 1.22);
  piece("box", "#d5e3df", 0, 11.18, 0, 2 * side + 1.8, 0.26, 1.85);
  piece("light", "#bacbd3", 0, 10.15, 0, 3.2, 0.06, 0.26);
}

function rockArch(scene: T.Scene, anchor: Anchor, halfWidth: number) {
  const outer: T.Vector2[] = [];
  const inner: T.Vector2[] = [];
  const span = halfWidth + 2.7;
  const footing = 4.4;
  const rise = 8.5;
  for (let i = 0; i <= 13; i++) {
    const t = (Math.PI * i) / 13;
    const spread = Math.sin(i * 2.2) * 0.8;
    const x = Math.cos(t);
    const y = Math.sin(t);
    outer.push(
      new T.Vector2(
        x * (span + 3.8 + spread),
        footing + y * (rise + 4.2 + spread),
      ),
    );
    inner.push(new T.Vector2(x * span, footing + y * (rise + spread * 0.35)));
  }
  const right = outer[0].x;
  const left = outer[outer.length - 1].x;
  const outline = [
    new T.Vector2(right + 1.35, -15),
    ...outer,
    new T.Vector2(left - 2.1, -15),
    new T.Vector2(-span + 0.2, -15),
    ...inner.reverse(),
    new T.Vector2(span - 0.2, -15),
  ];
  const geometry = new T.ExtrudeGeometry(new T.Shape(outline), {
    depth: 5.5,
    bevelEnabled: true,
    bevelSegments: 1,
    bevelSize: 0.7,
    bevelThickness: 0.7,
    curveSegments: 1,
  }).translate(0, 0, -2.75);
  const positions = geometry.attributes.position;
  const colors = new Float32Array(positions.count * 3);
  const shades = ["#9b4f38", "#b86c50", "#dca07a", "#c17e5c", "#e1ab83"].map(
    (color) => new T.Color(color),
  );
  const color = new T.Color();
  // Tint sloping bands into the sandstone face without an extra texture.
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const z = positions.getZ(i);
    const height = Math.max(0, Math.min(3.99, (y + 4) / 5.4 + x * 0.017));
    const band = Math.floor(height);
    color
      .copy(shades[band])
      .lerp(shades[band + 1], height - band)
      .multiplyScalar(z < 0 ? 0.88 : 1);
    colors.set([color.r, color.g, color.b], i * 3);
  }
  geometry.setAttribute("color", new T.BufferAttribute(colors, 3));
  const rock = new T.Mesh(
    geometry,
    new T.MeshStandardMaterial({
      color: "#ffffff",
      vertexColors: true,
      roughness: 0.96,
    }),
  );
  rock.name = "Ember Canyon sandstone arch";
  rock.position.set(anchor.x, anchor.y, anchor.z);
  rock.rotation.y = anchor.heading;
  scene.add(rock);
}

function canyonStation(build: LandmarkBuilder) {
  const { piece, span } = build;
  for (const [x, z] of [
    [-4, -3.3],
    [4, -3.3],
    [-4, 3.3],
    [4, 3.3],
  ]) {
    span("#654d42", [x * 1.18, -4, z * 1.18], [x, 13, z], 0.74);
    piece("box", "#bb8060", x * 1.1, 0.1, z * 1.15, 1.7, 1.9, 1.65);
  }
  for (const z of [-3.3, 3.3]) {
    span("#8e6650", [-4.5, 1.2, z], [4.3, 8.5, z], 0.38);
    span("#8e6650", [4.5, 1.2, z], [-4.3, 8.5, z], 0.38);
    span("#805b48", [-4.25, 9, z], [4.25, 9, z], 0.45);
  }
  piece("box", "#6d4d40", 0, 10, 0, 9.2, 0.65, 8.2);
  piece("column", "#a76c51", 0, 14, 0, 7.7, 7.5, 7.7, 0.3);
  for (const y of [11, 13.7, 16.7]) {
    piece("column", "#5d5650", 0, y, 0, 7.82, 0.36, 7.82, 0.3);
  }
  piece("roof", "#8e6756", 0, 17.57, 0, 8, 2.2, 8, 0.3);
  piece("box", "#dfc49c", 0, 14.9, -3.67, 2.1, 1.7, 0.18);
  piece("box", "#7a4a3a", 0, 14.9, -3.77, 1.48, 1.17, 0.08);
  for (const x of [-0.5, 0.5])
    span("#66463f", [x, 1.8, -4], [x, 10.35, -4], 0.17);
  for (let i = 0; i < 13; i++) {
    span(
      "#b66f4f",
      [-0.5, 2.45 + i * 0.55, -4],
      [0.5, 2.45 + i * 0.55, -4],
      0.13,
    );
  }
}

function harborBerth(build: LandmarkBuilder) {
  const { piece, span } = build;
  piece("box", "#3a444e", 4, -0.22, 0, 24, 2.3, 48);
  piece("box", "#6a737b", -6.95, 1.12, 0, 0.8, 0.32, 47);
  for (const z of [-11, 10]) {
    for (const x of [-4, 10]) {
      piece("box", "#556479", x, 2.5, z, 3.6, 4.9, 2.4);
      piece("box", "#dd8f5b", x, 12, z, 1.15, 19.6, 1.15);
      piece("light", "#ffdca4", x, 21.9, z, 0.55, 0.52, 0.65);
      span("#a67761", [x, 6, z], [3, 14, z], 0.6);
    }
    piece("box", "#d49670", 5.5, 21.2, z, 29, 1.0, 1.04);
    piece("light", "#ffd3a5", 0, 20.6, z, 2, 0.13, 0.73);
    span("#d49670", [-7.7, 21.5, z], [12, 27.5, z], 0.42);
    span("#d49670", [12, 27.5, z], [19, 21.5, z], 0.42);
    span("#526074", [0, 20.9, z], [0, 16.55, z], 0.13);
    piece("box", "#63738b", 0, 16.53, z, 2.35, 0.4, 1.4);
  }
  const palettes = ["#474e77", "#387a84", "#9d5c62", "#8a7764"];
  for (const [index, z] of [-18, -6, 8, 17].entries()) {
    const x = index % 2 ? 9 : 4;
    const layers = index === 2 ? 3 : 2;
    for (let row = 0; row < layers; row++) {
      const color = palettes[(row * 2 + index) % palettes.length];
      const y = 2.4 + row * 2.85;
      piece("box", color, x, y, z, 5.6, 2.7, 3.1, Math.PI / 2);
      piece("box", "#718187", x, y + 1.3, z, 3.14, 0.13, 5.66);
      for (let rib = 0; rib < 9; rib++)
        piece(
          "box",
          color,
          x - 1.6,
          y + 0.04,
          z + (rib - 4) * 0.53,
          0.16,
          2.27,
          0.2,
        );
      piece("box", "#bdadde", x - 1.7, y + 0.42, z, 0.075, 0.38, 1.1);
    }
  }
  for (const z of [-22, -12, -2, 8, 18]) {
    piece("column", "#233040", -6.55, 2, z, 0.97, 1.55, 0.97);
    piece("light", "#edbe76", -6.55, 2.71, z, 0.83, 0.13, 0.73);
  }
}

function harborControl(build: LandmarkBuilder) {
  const { piece } = build;
  piece("box", "#25324b", 0, 6, 0, 13.5, 13.6, 10.6);
  piece("box", "#384e67", 0, 15.7, 0, 10.5, 6.4, 7.8);
  piece("box", "#35425c", 0, 19.18, 0, 15.1, 0.85, 11.4);
  for (const x of [-4, 0, 4]) {
    piece("box", "#354951", x, 15.6, -4.18, 3.6, 3.3, 0.5);
    piece("light", "#79babe", x, 15.6, -4.45, 3.1, 2.35, 0.14);
  }
  piece("light", "#93ddd3", 0, 18, -5.68, 14.5, 0.19, 0.12);
  for (const x of [-6.1, 6.1]) {
    piece("light", "#9d85dc", x, 8.8, -5.36, 0.28, 7.8, 0.15);
  }
  piece("column", "#60677f", 0, 22.25, 0, 0.31, 5.4, 0.31);
  piece("beacon", "#ffc58f", 0, 25, 0, 0.68, 1.05, 0.68);
}

export function addRaceLandmarks(
  scene: T.Scene,
  track: TrackDefinition,
  samples: readonly Point3[],
  groundHeight: (x: number, z: number) => number,
) {
  const build = createBuilder(scene);
  const half = track.width / 2;
  const length = trackLength(samples);
  const footprints: { x: number; z: number; radius: number }[] = [];
  const roadside = (progress: number, distance: number): Anchor => {
    const p = trackPose(samples, progress);
    const x = p.x - p.tz * distance;
    const z = p.z + p.tx * distance;
    return {
      x,
      y: groundHeight(x, z) + 0.6,
      z,
      heading: Math.atan2(p.tx, p.tz),
    };
  };
  function findSide(progress: number, offset: number, radius: number) {
    for (const extra of [0, 10, 22, 38]) {
      for (const shift of [0, 0.025, -0.025, 0.05, -0.05]) {
        const candidate = roadside(
          progress + shift,
          offset + Math.sign(offset) * extra,
        );
        if (
          projectToTrack(samples, candidate.x, candidate.z).distance >
          half + radius + 1.7
        ) {
          footprints.push({ x: candidate.x, z: candidate.z, radius });
          return candidate;
        }
      }
    }
    return null;
  }
  function onRoad(progress: number): Anchor {
    const p = trackPose(samples, progress);
    return { x: p.x, y: p.y, z: p.z, heading: Math.atan2(p.tx, p.tz) };
  }
  if (track.biome === "coast") {
    const lookout = findSide(0.017, -half - 22, 10);
    if (lookout) waterfront(build.at(lookout));
    const village = findSide(0.39, half + 26, 19);
    if (village)
      coastalVillage(
        build.at({ ...village, heading: village.heading - Math.PI / 2 }),
      );
  } else if (track.biome === "alpine") {
    const lodge = findSide(0.18, -half - 24, 16);
    if (lodge)
      alpineLodge(build.at({ ...lodge, heading: lodge.heading + Math.PI / 2 }));
    const count = 5;
    const spacing = 6.7;
    for (let i = 0; i < count; i++) {
      snowGallery(
        build.at(onRoad(0.31 + (i * spacing) / length)),
        half,
        spacing,
      );
    }
  } else if (track.biome === "canyon") {
    const distance = 10 / length;
    const candidates = [0.2, 0.22, 0.24, 0.26, 0.28, 0.3].map((progress) => {
      const a = trackPose(samples, progress - distance);
      const b = trackPose(samples, progress + distance);
      return { progress, alignment: a.tx * b.tx + a.tz * b.tz };
    });
    candidates.sort((a, b) => b.alignment - a.alignment);
    const arch = onRoad(candidates[0].progress);
    rockArch(scene, arch, half);
    footprints.push({ x: arch.x, z: arch.z, radius: half + 9 });
    const station = findSide(0.57, -half - 18, 9);
    if (station) canyonStation(build.at(station));
  } else {
    const berth = findSide(0.14, -half - 29, 27);
    if (berth) harborBerth(build.at(berth));
    const port = findSide(0.76, half + 17, 10);
    if (port)
      harborControl(build.at({ ...port, heading: port.heading - Math.PI / 2 }));
  }
  build.flush();
  return footprints;
}
