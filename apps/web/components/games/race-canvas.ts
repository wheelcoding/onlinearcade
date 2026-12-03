import {
  CLASSIC_BOOST_PADS,
  ghostPose,
  projectToTrack,
  trackPose,
  type GhostFrame,
  type Point3,
  type RaceSimulation,
} from "@onlinearcade/core";
import {
  canvasThemes,
  paintRaceBackdrop,
  paintRaceLandmark,
} from "./race-canvas-scenery";

export type RaceView = {
  draw: (
    sim: RaceSimulation,
    delta: number,
    ghost: readonly GhostFrame[] | null,
    line: boolean,
  ) => void;
  resize: () => void;
  dispose: () => void;
  mode: "3d" | "2d";
};

const NEAR = 1.5;
const VIEW_DISTANCE = 156;
const PITCH = 0.15;
const SIN_PITCH = Math.sin(PITCH);
const COS_PITCH = Math.cos(PITCH);
const MAX_PIXELS = 1_150_000;
const MAX_VISIBLE_PROPS = 34;

type CameraPoint = { x: number; y: number; depth: number };
type CoursePoint = {
  pose: ReturnType<typeof trackPose>;
  outer: [Point3, Point3];
  road: [Point3, Point3];
  guide: [Point3, Point3];
};
type RoadTile = {
  kind: "road";
  a: CoursePoint;
  b: CoursePoint;
  progress: number;
  stripe: 0 | 1;
  pad?: [Point3, Point3, Point3, Point3];
  finish: boolean;
  depth: number;
};
type Landmark = {
  kind: "landmark";
  x: number;
  y: number;
  z: number;
  variant: number;
  size: number;
  depth: number;
  signature?: true;
};

function roadEdges(
  pose: ReturnType<typeof trackPose>,
  halfWidth: number,
): [Point3, Point3] {
  return [
    {
      x: pose.x + pose.tz * halfWidth,
      y: pose.y,
      z: pose.z - pose.tx * halfWidth,
    },
    {
      x: pose.x - pose.tz * halfWidth,
      y: pose.y,
      z: pose.z + pose.tx * halfWidth,
    },
  ];
}

function coursePoint(sim: RaceSimulation, progress: number): CoursePoint {
  const pose = trackPose(sim.samples, progress);
  return {
    pose,
    outer: roadEdges(pose, sim.track.width / 2 + 0.85),
    road: roadEdges(pose, sim.track.width / 2),
    guide: roadEdges(pose, 0.23),
  };
}

function createCourse(sim: RaceSimulation) {
  const count = Math.min(340, Math.ceil(sim.length / 2.65));
  const padHalf = sim.layout === "tour" ? 3.6 / sim.length : 0.008;
  const pads = sim.track.boostPads ?? CLASSIC_BOOST_PADS;
  const rows = Array.from({ length: count }, (_, i) =>
    coursePoint(sim, i / count),
  );
  return rows.map<RoadTile>((a, i) => {
    const progress = i / count;
    const padCenter = pads.find(
      (center) =>
        center - padHalf < (i + 1) / count && center + padHalf > progress,
    );
    let pad: RoadTile["pad"];
    if (padCenter !== undefined) {
      const start = trackPose(
        sim.samples,
        Math.max(progress, padCenter - padHalf),
      );
      const end = trackPose(
        sim.samples,
        Math.min((i + 1) / count + 0.32 / sim.length, padCenter + padHalf),
      );
      const a = roadEdges(start, sim.track.width * 0.4);
      const b = roadEdges(end, sim.track.width * 0.4);
      pad = [a[0], a[1], b[1], b[0]];
    }
    return {
      kind: "road",
      a,
      // Slight overlap prevents subpixel gaps where the road tiles meet.
      b: coursePoint(sim, (i + 1) / count + 0.32 / sim.length),
      progress,
      stripe: Math.floor((progress * sim.length) / 4.2) % 2 === 0 ? 0 : 1,
      pad,
      finish: i === 0,
      depth: 0,
    };
  });
}

function createLandmarks(sim: RaceSimulation) {
  const marks: Landmark[] = [];
  const signature = {
    coast: { progress: 0.017, offset: -22, size: 13 },
    alpine: { progress: 0.18, offset: -24, size: 12 },
    canyon: { progress: 0.57, offset: -18, size: 12 },
    city: { progress: 0.14, offset: -29, size: 16 },
  }[sim.track.biome];
  const signatureProgress = trackPose(sim.samples, signature.progress);
  const signatureOffset = signature.offset - sim.track.width / 2;
  const location = {
    x: signatureProgress.x - signatureProgress.tz * signatureOffset,
    y: signatureProgress.y - 0.7,
    z: signatureProgress.z + signatureProgress.tx * signatureOffset,
  };
  if (
    projectToTrack(sim.samples, location.x, location.z).distance >
    sim.track.width / 2 + signature.size * 0.72
  ) {
    marks.push({
      kind: "landmark",
      ...location,
      size: signature.size,
      variant: 0,
      depth: 0,
      signature: true,
    });
  }
  const count = Math.min(94, Math.ceil(sim.length / 8));
  const biome = sim.track.biome;
  for (let i = 0; i < count; i++) {
    const p = trackPose(sim.samples, i / count);
    for (const side of [-1, 1]) {
      const variant = (i + (side > 0 ? 2 : 0)) % 3;
      const size =
        biome === "city"
          ? 5 + ((i * 3) % 11)
          : biome === "canyon"
            ? 6 + ((i * 7) % 13)
            : 3.4 + ((i * 7) % 9) * 0.58;
      const offset =
        side * (sim.track.width / 2 + size * 0.85 + 3 + ((i * 13) % 15));
      const x = p.x - p.tz * offset;
      const z = p.z + p.tx * offset;
      if (
        projectToTrack(sim.samples, x, z).distance <
        sim.track.width / 2 + size * 0.7 + 2
      )
        continue;
      marks.push({
        kind: "landmark",
        x,
        y: p.y - (biome === "coast" ? 1.4 : 0.7),
        z,
        size,
        variant,
        depth: 0,
      });
    }
  }
  return marks;
}

/** Draws the shared course from a chase camera on devices without WebGL. */
export function createCanvasRace(
  target: HTMLElement,
  initial: RaceSimulation,
): RaceView {
  const canvas = document.createElement("canvas");
  const surface = canvas.getContext("2d", { alpha: false });
  const backdrop = document.createElement("canvas");
  const backdropContext = backdrop.getContext("2d", { alpha: false });
  if (!surface || !backdropContext)
    throw new Error("Canvas rendering is unavailable");
  const ctx = surface;
  const sky = backdropContext;
  target.appendChild(canvas);

  const biome = initial.track.biome;
  const theme = canvasThemes[biome];
  const road = createCourse(initial);
  const landmarks = createLandmarks(initial);
  const visible: (RoadTile | Landmark)[] = [];
  const props: Landmark[] = [];
  const trackWidth = initial.track.width;
  let width = 960;
  let height = 540;
  let focal = 450;
  let horizon = 200;
  let ratio = 1;
  let yaw = initial.player.heading;
  let camX = 0;
  let camY = 0;
  let camZ = 0;
  let yawX = 0;
  let yawZ = 0;

  function resize() {
    width = Math.max(1, target.clientWidth);
    height = Math.max(1, target.clientHeight);
    ratio = Math.min(
      devicePixelRatio,
      1.4,
      Math.sqrt(MAX_PIXELS / (width * height)),
    );
    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.max(1, Math.round(height * ratio));
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
    focal = Math.min(height * 0.9, width * 1.23);
    horizon = height * 0.5 - focal * Math.tan(PITCH);
    backdrop.width = Math.max(1, Math.round(width * Math.min(1, ratio)));
    backdrop.height = Math.max(1, Math.round(height * Math.min(1, ratio)));
    sky.setTransform(
      backdrop.width / width,
      0,
      0,
      backdrop.height / height,
      0,
      0,
    );
    paintRaceBackdrop(sky, width, height, horizon, biome);
  }
  resize();

  function viewPoint(
    x: number,
    y: number,
    z: number,
    result: CameraPoint = { x: 0, y: 0, depth: 0 },
  ): CameraPoint {
    const dx = x - camX;
    const dz = z - camZ;
    const dy = y - camY;
    const forward = dx * yawX + dz * yawZ;
    result.x = dz * yawX - dx * yawZ;
    result.y = dy * COS_PITCH + forward * SIN_PITCH;
    result.depth = forward * COS_PITCH - dy * SIN_PITCH;
    return result;
  }
  function screenX(p: CameraPoint) {
    return width * 0.5 + (p.x * focal) / p.depth;
  }
  function screenY(p: CameraPoint) {
    return height * 0.5 - (p.y * focal) / p.depth;
  }

  const quadPoints: CameraPoint[] = Array.from({ length: 4 }, () => ({
    x: 0,
    y: 0,
    depth: 0,
  }));
  function quad(a: Point3, b: Point3, c: Point3, d: Point3, color: string) {
    const points = quadPoints;
    viewPoint(a.x, a.y, a.z, points[0]);
    viewPoint(b.x, b.y, b.z, points[1]);
    viewPoint(c.x, c.y, c.z, points[2]);
    viewPoint(d.x, d.y, d.z, points[3]);
    ctx.beginPath();
    let vertices = 0;
    function add(point: CameraPoint) {
      const x = screenX(point);
      const y = screenY(point);
      if (!vertices++) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let i = 0; i < 4; i++) {
      const p = points[i];
      const q = points[(i + 1) % 4];
      if (p.depth >= NEAR) add(p);
      if (p.depth >= NEAR !== q.depth >= NEAR) {
        const t = (NEAR - p.depth) / (q.depth - p.depth);
        add({
          x: p.x + (q.x - p.x) * t,
          y: p.y + (q.y - p.y) * t,
          depth: NEAR,
        });
      }
    }
    if (vertices < 3) return;
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }
  function ribbon(a: [Point3, Point3], b: [Point3, Point3], color: string) {
    quad(a[0], a[1], b[1], b[0], color);
  }
  function lerp(a: Point3, b: Point3, t: number): Point3 {
    return {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      z: a.z + (b.z - a.z) * t,
    };
  }

  function drawRoad(tile: RoadTile, progress: number, line: boolean) {
    const { a, b, depth, stripe } = tile;
    ribbon(a.outer, b.outer, theme.curb[stripe]);
    ribbon(a.road, b.road, theme.road[stripe]);
    if (tile.pad) quad(...tile.pad, stripe ? "#437e78" : "#5ca292");
    if (tile.finish) {
      for (let cell = 0; cell < 12; cell++) {
        const left = cell / 12;
        const right = (cell + 1) / 12;
        quad(
          lerp(a.road[0], a.road[1], left),
          lerp(a.road[0], a.road[1], right),
          lerp(b.road[0], b.road[1], right),
          lerp(b.road[0], b.road[1], left),
          cell % 2 ? "#273447" : "#f3e7cb",
        );
      }
    }
    const forward = (tile.progress - progress + 1) % 1;
    if (line && !tile.pad && forward < 84 / initial.length && stripe === 0) {
      ribbon(a.guide, b.guide, "#91b8a4");
    }
    if (
      depth > 2 &&
      depth < 66 &&
      stripe === 0 &&
      Math.round(tile.progress * road.length) % 2 === 0
    ) {
      const side = viewPoint(a.outer[0].x, a.outer[0].y, a.outer[0].z);
      const other = viewPoint(a.outer[1].x, a.outer[1].y, a.outer[1].z);
      for (const edge of [side, other]) {
        if (edge.depth < 2) continue;
        const size = focal / edge.depth;
        const x = screenX(edge);
        const y = screenY(edge);
        ctx.fillStyle = theme.shadow;
        ctx.fillRect(x - size * 0.15, y - size * 0.7, size * 0.3, size * 0.74);
        ctx.fillStyle = theme.accent;
        ctx.fillRect(x - size * 0.15, y - size * 0.7, size * 0.3, size * 0.22);
      }
    }
  }

  function drawLandmark(mark: Landmark) {
    const p = viewPoint(mark.x, mark.y, mark.z);
    const x = screenX(p);
    const y = screenY(p);
    const size = (mark.size * focal) / p.depth;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    ctx.fillStyle = theme.shadow + "65";
    ctx.beginPath();
    ctx.ellipse(0.08, 0, 0.8, 0.15, 0, 0, Math.PI * 2);
    ctx.fill();
    if (mark.signature) {
      paintRaceLandmark(ctx, biome, 3);
    } else if (size > 19) {
      paintRaceLandmark(ctx, biome, mark.variant);
    } else {
      ctx.fillStyle = theme.silhouettes[1];
      ctx.beginPath();
      ctx.moveTo(-0.5, 0);
      ctx.lineTo(biome === "city" ? -0.47 : -0.08, -0.94);
      ctx.lineTo(0.48, biome === "city" ? -0.94 : -0.32);
      ctx.lineTo(0.58, 0);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawKart(
    p: CameraPoint,
    angle: number,
    color: string,
    isBoosting: boolean,
    drifting: boolean,
    ghost = false,
  ) {
    const unit = focal / p.depth;
    ctx.save();
    ctx.translate(screenX(p), screenY(p));
    ctx.scale(unit, unit);
    ctx.globalAlpha = ghost ? 0.48 : 1;
    const side = Math.sin(angle);
    const front = Math.cos(angle) < 0;
    const nose = 0.59 * side;
    ctx.fillStyle = "#10172784";
    ctx.beginPath();
    ctx.ellipse(0, 0.03, 1.48, 0.25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#19212e";
    for (const wheel of [-1.08, 0.69]) {
      ctx.fillRect(wheel, -0.42, 0.42, 0.52);
      ctx.fillStyle = "#394455";
      ctx.fillRect(wheel + 0.08, -0.38, 0.05, 0.42);
      ctx.fillStyle = "#19212e";
    }
    ctx.fillStyle = "#192936";
    ctx.fillRect(-1.08, -0.35, 2.16, 0.23);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-1.13, -0.28);
    ctx.lineTo(-0.93, -0.65);
    ctx.lineTo(nose - 0.65, -0.81);
    ctx.lineTo(nose + 0.65, -0.81);
    ctx.lineTo(0.93, -0.65);
    ctx.lineTo(1.13, -0.28);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#263b52";
    ctx.beginPath();
    ctx.ellipse(nose * 0.68, -0.77, 0.47, 0.23, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f3cead";
    ctx.beginPath();
    ctx.arc(nose * 0.54, -1.015, 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = front ? "#447483" : color;
    ctx.fillRect(nose * 0.54 - 0.23, -1.05, 0.46, 0.12);
    ctx.fillStyle = front ? "#fff1ba" : "#ff9282";
    ctx.fillRect(-0.9, -0.47, 0.33, 0.12);
    ctx.fillRect(0.57, -0.47, 0.33, 0.12);
    if (!front && (isBoosting || drifting)) {
      ctx.fillStyle = isBoosting ? "#8ff1fa" : "#ffbf82";
      ctx.beginPath();
      ctx.moveTo(-0.22, -0.2);
      ctx.lineTo(0.22, -0.2);
      ctx.lineTo(0.38 * side, isBoosting ? 0.86 : 0.43);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  return {
    mode: "2d",
    resize,
    draw: (sim, dt, ghost, line) => {
      const p = sim.player;
      const playerY = trackPose(sim.samples, p.progress).y;
      yaw +=
        Math.atan2(Math.sin(p.heading - yaw), Math.cos(p.heading - yaw)) *
        (1 - Math.exp(-dt * 6));
      yawX = Math.sin(yaw);
      yawZ = Math.cos(yaw);
      const chase = 11 + Math.abs(p.speed) * 0.06;
      camX = p.x - yawX * chase;
      camY = playerY + 4.6;
      camZ = p.z - yawZ * chase;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.drawImage(backdrop, 0, 0, width, height);
      ctx.lineJoin = "round";

      const roadCullingMargin = trackWidth * 0.7;
      visible.length = 0;
      props.length = 0;
      for (const tile of road) {
        const a = tile.a.pose;
        const view = viewPoint(a.x, a.y, a.z);
        if (
          view.depth < -roadCullingMargin ||
          view.depth > VIEW_DISTANCE ||
          Math.abs(view.x) >
            (Math.max(0, view.depth) * width * 0.5) / focal + roadCullingMargin
        )
          continue;
        tile.depth = view.depth;
        visible.push(tile);
      }
      for (const mark of landmarks) {
        const view = viewPoint(mark.x, mark.y, mark.z);
        if (
          view.depth < 6 ||
          view.depth > VIEW_DISTANCE ||
          Math.abs(view.x) > (view.depth * width * 0.5) / focal + mark.size
        )
          continue;
        mark.depth = view.depth;
        props.push(mark);
      }
      props.sort(
        (a, b) =>
          Number(!!b.signature) - Number(!!a.signature) || a.depth - b.depth,
      );
      for (let i = 0; i < Math.min(props.length, MAX_VISIBLE_PROPS); i++)
        visible.push(props[i]);
      visible.sort((a, b) => b.depth - a.depth);
      for (const item of visible) {
        ctx.globalAlpha = item.depth > 105 ? 1 - (item.depth - 105) / 76 : 1;
        if (item.kind === "road") drawRoad(item, p.progress, line);
        else drawLandmark(item);
      }
      ctx.globalAlpha = 1;

      const karts = sim.cars.map((car) => {
        const y = trackPose(sim.samples, car.progress).y;
        return {
          pos: viewPoint(car.x, y + 0.04, car.z),
          angle: car.heading - yaw,
          color: car.color,
          boosting: car.boosting || car.turbo > 0,
          drifting: car.drifting,
          ghost: false,
        };
      });
      const replay = ghost && ghostPose(ghost, sim.time + p.penalty);
      if (replay) {
        const y = projectToTrack(sim.samples, replay.x, replay.z).y;
        karts.push({
          pos: viewPoint(replay.x, y + 0.04, replay.z),
          angle: replay.heading - yaw,
          color: "#b5eff1",
          boosting: false,
          drifting: false,
          ghost: true,
        });
      }
      karts.sort((a, b) => b.pos.depth - a.pos.depth);
      for (const kart of karts) {
        if (kart.pos.depth > NEAR + 1 && kart.pos.depth < VIEW_DISTANCE)
          drawKart(
            kart.pos,
            kart.angle,
            kart.color,
            kart.boosting,
            kart.drifting,
            kart.ghost,
          );
      }
    },
    dispose: () => {
      canvas.remove();
      canvas.width = backdrop.width = 0;
      canvas.height = backdrop.height = 0;
    },
  };
}
