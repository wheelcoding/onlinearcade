export const canvasThemes = {
  coast: {
    sky: "#694e7e",
    haze: "#f6bf98",
    near: "#385c64",
    far: "#879897",
    silhouettes: ["#ce8e92", "#a97989"],
    accent: "#ffdaad",
    road: ["#404654", "#434956"],
    curb: ["#e5c7ac", "#ba645d"],
    rail: "#9b8a80",
    shadow: "#212f43",
  },
  alpine: {
    sky: "#4f759d",
    haze: "#d0e8f1",
    near: "#4f7473",
    far: "#a4bac2",
    silhouettes: ["#7d9eb7", "#567c90"],
    accent: "#e8f8ff",
    road: ["#3b4c57", "#40515c"],
    curb: ["#d9ecee", "#53a6a2"],
    rail: "#7893a2",
    shadow: "#263643",
  },
  canyon: {
    sky: "#ad635f",
    haze: "#f8bc8a",
    near: "#9a5e52",
    far: "#cb9b77",
    silhouettes: ["#d28564", "#ab614e"],
    accent: "#ffcf94",
    road: ["#4e454e", "#534852"],
    curb: ["#ead0a8", "#bb735c"],
    rail: "#926d58",
    shadow: "#523640",
  },
  city: {
    sky: "#131c38",
    haze: "#555781",
    near: "#293751",
    far: "#58536e",
    silhouettes: ["#373d6b", "#202e50"],
    accent: "#a9f4e7",
    road: ["#353850", "#393e55"],
    curb: ["#8ccabb", "#586897"],
    rail: "#6476a0",
    shadow: "#181d36",
  },
} as const;

export type CanvasBiome = keyof typeof canvasThemes;

function polygon(
  ctx: CanvasRenderingContext2D,
  fill: string,
  ...coords: number[]
) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(coords[0], coords[1]);
  for (let i = 2; i < coords.length; i += 2)
    ctx.lineTo(coords[i], coords[i + 1]);
  ctx.closePath();
  ctx.fill();
}

export function paintRaceBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  horizon: number,
  biome: CanvasBiome,
) {
  const theme = canvasThemes[biome];
  const sky = ctx.createLinearGradient(0, 0, 0, horizon + 1);
  sky.addColorStop(0, theme.sky);
  sky.addColorStop(1, theme.haze);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  const night = biome === "city";
  const sunX = width * (night ? 0.24 : 0.75);
  const sunY = horizon * (biome === "coast" ? 0.63 : 0.48);
  const size = height * (night ? 0.028 : 0.071);
  const glow = ctx.createRadialGradient(
    sunX,
    sunY,
    size * 0.4,
    sunX,
    sunY,
    size * 2.8,
  );
  glow.addColorStop(0, theme.accent + "80");
  glow.addColorStop(1, theme.accent + "00");
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - size * 3, sunY - size * 3, size * 6, size * 6);
  ctx.fillStyle = theme.accent;
  ctx.beginPath();
  ctx.arc(sunX, sunY, size, 0, Math.PI * 2);
  ctx.fill();

  if (night) {
    for (let i = 0; i < 94; i++) {
      const x = (((i * 151) % 769) / 769) * width;
      const y = (((i * 61) % 389) / 389) * horizon;
      ctx.fillStyle = i % 4 ? "#c2cdef93" : "#f1e1dcdb";
      ctx.fillRect(x, y, i % 4 ? 1 : 2, 1);
    }
  } else {
    for (let i = 0; i < 17; i++) {
      const x = (((i * 0.233) % 1.16) - 0.08) * width;
      const y = (0.14 + ((i * 0.11) % 0.63)) * horizon;
      ctx.fillStyle = i % 3 ? "#ffeed82b" : "#fdf7f754";
      ctx.beginPath();
      ctx.ellipse(
        x,
        y,
        width * (0.023 + (i % 5) * 0.012),
        height * (0.004 + (i % 3) * 0.003),
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }

  for (const [layer, color] of theme.silhouettes.entries()) {
    for (let i = -1; i <= 10; i++) {
      const x = (i * 0.118 + layer * 0.065) * width;
      const extent = width * (0.14 + ((i + 3) % 4) * 0.031);
      const rise = (0.07 + (Math.sin(i * 11 + layer * 8) + 1) * 0.047) * height;
      const base = horizon + height * layer * 0.026;
      if (night) {
        ctx.fillStyle = color;
        ctx.fillRect(x, base - rise, extent * 0.47, rise);
        ctx.fillRect(
          x + extent * 0.08,
          base - rise * 1.13,
          extent * 0.21,
          rise * 0.14,
        );
        ctx.fillStyle = layer ? "#ca9a708c" : "#8ad6e37d";
        for (let row = 0; row < 5; row++)
          for (let col = 0; col < 4; col++)
            if ((row * 7 + col + i) % 3)
              ctx.fillRect(
                x + extent * (0.06 + col * 0.1),
                base - rise * (0.9 - row * 0.16),
                2 + layer,
                1 + layer,
              );
      } else if (biome === "alpine") {
        const peak = base - rise * (1.4 + (i % 3) * 0.44);
        polygon(
          ctx,
          color,
          x - extent * 0.35,
          base,
          x,
          peak,
          x + extent * 0.19,
          peak + rise * 0.67,
          x + extent * 0.42,
          peak + rise * 0.35,
          x + extent,
          base,
        );
        polygon(
          ctx,
          layer ? "#becfd8" : "#d1e2eb",
          x,
          peak,
          x + extent * 0.19,
          peak + rise * 0.67,
          x + extent * 0.06,
          peak + rise * 0.52,
          x - extent * 0.07,
          peak + rise * 0.6,
        );
      } else if (biome === "canyon") {
        polygon(
          ctx,
          color,
          x - extent * 0.35,
          base,
          x,
          base - rise,
          x + extent * 0.13,
          base - rise * 1.14,
          x + extent * 0.46,
          base - rise * 1.1,
          x + extent * 0.57,
          base - rise * 0.63,
          x + extent * 0.73,
          base - rise * 0.58,
          x + extent,
          base,
        );
      } else if ((i + layer) % 4 !== 1) {
        polygon(
          ctx,
          color,
          x - extent * 0.31,
          base,
          x,
          base - rise * 0.22,
          x + extent * 0.24,
          base - rise * 0.46,
          x + extent * 0.49,
          base - rise * 0.44,
          x + extent,
          base,
        );
      }
    }
  }

  const ground = ctx.createLinearGradient(0, horizon, 0, height);
  ground.addColorStop(0, theme.far);
  ground.addColorStop(1, theme.near);
  ctx.fillStyle = ground;
  ctx.fillRect(0, horizon + height * 0.016, width, height);
}

export function paintRaceLandmark(
  ctx: CanvasRenderingContext2D,
  biome: CanvasBiome,
  variant: number,
) {
  if (variant === 3) {
    paintSignature(ctx, biome);
    return;
  }
  if (biome === "coast") {
    if (variant === 2) {
      polygon(ctx, "#dec1a4", -0.65, 0, -0.48, -0.62, 0.4, -0.62, 0.61, 0);
      polygon(
        ctx,
        "#ad715b",
        -0.52,
        -0.61,
        -0.08,
        -1,
        0.52,
        -0.66,
        0.44,
        -0.53,
        -0.56,
        -0.53,
      );
      polygon(ctx, "#bb927e", 0.22, 0, 0.13, -0.61, 0.4, -0.62, 0.61, 0);
      ctx.fillStyle = "#476472";
      ctx.fillRect(-0.16, -0.38, 0.26, 0.38);
      ctx.fillRect(-0.43, -0.4, 0.13, 0.15);
    } else {
      polygon(
        ctx,
        "#b28a65",
        -0.13,
        0,
        -0.09,
        -0.43,
        0.04,
        -0.88,
        0.13,
        -0.86,
        0.03,
        -0.42,
        0.03,
        0,
      );
      polygon(
        ctx,
        "#456d58",
        0,
        -0.78,
        -0.64,
        -0.63,
        -0.5,
        -0.85,
        -0.22,
        -0.95,
        0.05,
        -0.92,
        -0.1,
        -1.13,
        0.22,
        -1.1,
        0.32,
        -0.93,
        0.63,
        -0.81,
        0.71,
        -0.53,
        0.41,
        -0.77,
        0.18,
        -0.79,
      );
      polygon(
        ctx,
        "#7a9770",
        -0.52,
        -0.85,
        -0.18,
        -0.98,
        0.14,
        -0.91,
        0.45,
        -0.88,
        0.6,
        -0.77,
        0.21,
        -0.82,
      );
    }
  } else if (biome === "alpine") {
    for (let tier = 0; tier < 3; tier++) {
      const y = -tier * 0.23;
      const span = 0.55 - tier * 0.115;
      polygon(
        ctx,
        "#3c685f",
        -span,
        y - 0.06,
        0,
        y - 0.57,
        span,
        y - 0.06,
        0.12,
        y - 0.025,
      );
      polygon(ctx, "#678e85", 0, y - 0.57, span, y - 0.06, 0.14, y - 0.135);
      if (variant !== 0)
        polygon(
          ctx,
          "#d7e6e5",
          -span * 0.55,
          y - 0.32,
          0,
          y - 0.57,
          span * 0.58,
          y - 0.31,
          0.12,
          y - 0.31,
          0.01,
          y - 0.37,
          -0.14,
          y - 0.3,
        );
    }
  } else if (biome === "canyon") {
    const tip = variant === 1 ? -1 : -0.78;
    polygon(
      ctx,
      "#965143",
      -0.74,
      0,
      -0.4,
      tip + 0.13,
      -0.24,
      tip,
      0.32,
      tip - 0.03,
      0.5,
      tip + 0.26,
      0.76,
      0,
    );
    polygon(
      ctx,
      "#ca8061",
      -0.74,
      0,
      -0.4,
      tip + 0.13,
      -0.24,
      tip,
      0.32,
      tip - 0.03,
      0.14,
      tip + 0.22,
      0.23,
      -0.37,
      0.04,
      0,
    );
    polygon(
      ctx,
      "#e4ae80",
      -0.56,
      -0.36,
      -0.53,
      -0.43,
      0.16,
      -0.53,
      0.61,
      -0.37,
      0.17,
      -0.42,
    );
    polygon(
      ctx,
      "#753b3a",
      -0.65,
      -0.15,
      -0.62,
      -0.23,
      0.19,
      -0.31,
      0.69,
      -0.2,
      0.23,
      -0.24,
    );
  } else {
    const top = variant === 2 ? -0.57 : -1;
    const edge = variant === 0 ? "#be9b81" : "#88c9d3";
    polygon(ctx, "#26364f", -0.57, 0, -0.57, top, 0.39, top, 0.39, 0);
    polygon(
      ctx,
      "#435273",
      -0.57,
      top,
      -0.34,
      top - 0.16,
      0.66,
      top - 0.16,
      0.39,
      top,
    );
    polygon(ctx, "#202d46", 0.39, 0, 0.39, top, 0.66, top - 0.16, 0.66, -0.13);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 3 ? edge : "#7c8ea2";
      ctx.fillRect(
        -0.47 + (i % 3) * 0.32,
        top * (0.8 - Math.floor(i / 3) * 0.44),
        0.12,
        variant === 2 ? 0.19 : 0.11,
      );
    }
  }
}

function paintSignature(ctx: CanvasRenderingContext2D, biome: CanvasBiome) {
  if (biome === "coast") {
    polygon(ctx, "#d4bca2", -0.23, 0, -0.15, -0.8, 0.15, -0.8, 0.23, 0);
    polygon(
      ctx,
      "#bc7668",
      -0.19,
      -0.37,
      -0.17,
      -0.52,
      0.17,
      -0.52,
      0.19,
      -0.37,
    );
    ctx.fillStyle = "#443b56";
    ctx.fillRect(-0.06, -0.19, 0.12, 0.19);
    ctx.fillRect(-0.2, -0.91, 0.4, 0.15);
    ctx.fillStyle = "#ffdf9e";
    ctx.fillRect(-0.13, -0.89, 0.26, 0.1);
    polygon(ctx, "#976375", -0.25, -0.91, 0, -1.07, 0.25, -0.91);
  } else if (biome === "alpine") {
    ctx.fillStyle = "#7d6561";
    ctx.fillRect(-0.7, -0.55, 1.4, 0.55);
    polygon(
      ctx,
      "#dce8ed",
      -0.82,
      -0.54,
      -0.27,
      -0.94,
      0.63,
      -0.89,
      0.81,
      -0.54,
    );
    polygon(ctx, "#648396", -0.82, -0.54, -0.27, -0.94, 0.29, -0.54);
    ctx.fillStyle = "#f5cc94";
    ctx.fillRect(-0.58, -0.39, 0.27, 0.17);
    ctx.fillRect(0.34, -0.39, 0.24, 0.17);
    ctx.fillStyle = "#453e4b";
    ctx.fillRect(-0.16, -0.29, 0.22, 0.29);
  } else if (biome === "canyon") {
    polygon(ctx, "#6c453e", -0.45, 0, -0.22, -0.86, -0.09, -0.86, -0.31, 0);
    polygon(ctx, "#6c453e", 0.34, 0, 0.12, -0.86, 0.25, -0.86, 0.51, 0);
    polygon(
      ctx,
      "#896247",
      -0.39,
      -0.17,
      0.32,
      -0.67,
      0.35,
      -0.57,
      -0.39,
      -0.07,
    );
    polygon(
      ctx,
      "#896247",
      0.37,
      -0.17,
      -0.22,
      -0.61,
      -0.26,
      -0.5,
      0.37,
      -0.07,
    );
    ctx.fillStyle = "#a27a61";
    ctx.fillRect(-0.26, -0.91, 0.52, 0.32);
    ctx.fillStyle = "#ecc093";
    ctx.fillRect(-0.17, -0.83, 0.18, 0.11);
    polygon(ctx, "#5c4650", -0.35, -0.9, -0.21, -1.02, 0.22, -1.02, 0.33, -0.9);
  } else {
    ctx.fillStyle = "#747d98";
    ctx.fillRect(-0.43, -0.96, 0.14, 0.96);
    ctx.fillRect(-0.55, -0.15, 0.49, 0.15);
    polygon(
      ctx,
      "#9aa8b8",
      -0.54,
      -0.79,
      -0.55,
      -0.93,
      0.73,
      -1.02,
      0.66,
      -0.89,
    );
    polygon(
      ctx,
      "#566986",
      -0.43,
      -0.56,
      0.64,
      -0.97,
      0.62,
      -0.9,
      -0.43,
      -0.49,
    );
    ctx.fillStyle = "#737e9b";
    ctx.fillRect(0.49, -0.92, 0.022, 0.56);
    ctx.fillStyle = "#c9836d";
    ctx.fillRect(0.3, -0.39, 0.39, 0.19);
    ctx.fillStyle = "#ffd8a2";
    ctx.fillRect(-0.48, -0.99, 0.17, 0.036);
  }
}
