import type Phaser from "phaser";
export const NEON_PALETTES = [
  { sky: 0x1c1836, rooftops: 0xefd2ff, sun: 0xf9b8a3, rail: 0x81efd6 },
  { sky: 0x102c3a, rooftops: 0xa5f4ee, sun: 0xe4f5c4, rail: 0xabecff },
  { sky: 0x311e31, rooftops: 0xf1b0a5, sun: 0xffcf8a, rail: 0xffa4b5 },
  { sky: 0x191537, rooftops: 0xc3b7ff, sun: 0xe5abeb, rail: 0xb8a9fd },
] as const;
/** Bake windows and building outlines once. Scroll three textures instead of rebuilding geometry every frame. */
export function createNeonCity(scene: Phaser.Scene) {
  const background = scene.add
    .rectangle(480, 270, 960, 540, 0x12142b)
    .setDepth(-20);
  const keys: string[] = [];
  const layers = Array.from({ length: 3 }, (_, layer) => {
    const span = layer === 0 ? 110 : 90,
      width = span * 12,
      key = `neon-city-${layer}`,
      paint = scene.make.graphics({ x: 0, y: 0 });
    keys.push(key);
    for (let i = 0; i < 12; i++) {
      const x = i * span,
        height = 70 + ((i * 59 + layer * 37) % 170),
        y = 440 - height;
      paint.fillStyle([0x1e2842, 0x272b48, 0x303450][layer]);
      paint.fillRect(x, y, span - 14, height);
      paint.lineStyle(1, [0x3d4d6b, 0x647b9a, 0x81799e][layer], 0.3);
      paint.strokeRect(x, y, span - 14, height);
      for (let r = 0; r < height / 20 - 1; r++)
        for (let c = 0; c < 3; c++) {
          paint.fillStyle(
            (r + c + i) % 4 ? 0x6cbdb7 : 0xe9b2a1,
            (r + c + i) % 3 ? 0.15 : 0.65,
          );
          paint.fillRoundedRect(x + 9 + c * 20, y + 14 + r * 20, 5, 7, 1);
        }
      if (layer === 2 && i % 3 === 0) {
        paint.fillStyle(0x9d85d1, 0.6);
        paint.fillRoundedRect(x + 10, y + 25, 48, 24, 3);
        paint.lineStyle(2, 0xebcae3, 0.8);
        paint.lineBetween(x + 16, y + 33, x + 48, y + 33);
      }
      if (i % 4 < 2) {
        paint.lineStyle(2, 0xa0c9dc, 0.42);
        paint.lineBetween(x + span * 0.42, y, x + span * 0.42, y - 17);
        paint.fillStyle(0xf6b487, 0.8);
        paint.fillCircle(x + span * 0.42, y - 17, 2);
      }
    }
    paint.generateTexture(key, width, 440);
    paint.destroy();
    return scene.add
      .tileSprite(0, 0, 960, 440, key)
      .setOrigin(0)
      .setDepth(-10 + layer);
  });
  let district = -1;
  return {
    update(distance: number, index: number) {
      if (district !== index) {
        district = index;
        const palette = NEON_PALETTES[index];
        background.setFillStyle(palette.sky);
        layers.forEach((layer) => layer.setTint(palette.rooftops));
      }
      layers.forEach(
        (layer, i) =>
          (layer.tilePositionX = distance * (0.04 + i * 0.072) + 120),
      );
    },
    dispose() {
      background.destroy();
      layers.forEach((l) => l.destroy());
      keys.forEach((key) => scene.textures.remove(key));
    },
  };
}
