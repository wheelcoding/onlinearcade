import type { GameId } from "@onlinearcade/core";
export type GameDefinition = {
  id: GameId | "cloudbound" | "party-planet" | "boostball";
  title: string;
  category: string;
  type: string;
  art: string;
  tag: string;
  desc: string;
  playable: boolean;
  controls: string;
  objective: string;
};
export const games: GameDefinition[] = [
  {
    id: "boostball",
    title: "Boostball",
    category: "Party Games",
    type: "3D · TEAM SPORT",
    art: "boostball",
    tag: "3D CAR SOCCER",
    desc: "Powerslide into shots. Boost through the air. Score with friends.",
    playable: true,
    controls:
      "WASD / arrows drive · Z powerslide · Shift boost · Space jump · X directional dodge · C camera · Touch controls",
    objective:
      "Win in three minutes or sudden-death overtime. Use Free play to practice center shots, aerials and goal-line saves.",
  },
  {
    id: "neon-dash",
    title: "Neon Dash",
    category: "Arcade",
    type: "2D · SOLO",
    art: "neon",
    tag: "DELUXE",
    desc: "Chain shards and dash through four neon districts.",
    playable: true,
    controls:
      "← → / A D move · Space / ↑ double jump · ↓ / S quick drop · Shift / X phase dash",
    objective:
      "Three shields, double jumps and a rechargeable phase dash. Chain shards up to ×5 and dodge spikes and hovering drones.",
  },
  {
    id: "sunset-circuit",
    title: "Sunset Circuit",
    category: "Racing",
    type: "3D · GRAND PRIX",
    art: "racing",
    tag: "4 TRACKS · 3D",
    desc: "Drift, draft and overtake on four distinct circuits.",
    playable: true,
    controls: "↑ / W accelerate · ↓ / S brake · ← → / A D steer",
    objective:
      "Complete three laps through every gate. Draft behind rivals in Grand Prix to gain speed on straights.",
  },
  {
    id: "starfall",
    title: "Starfall",
    category: "Shooters",
    type: "2D · SURVIVAL",
    art: "space",
    tag: "DELUXE",
    desc: "Enemy squadrons. Nova bursts. A dreadnought on the horizon.",
    playable: true,
    controls:
      "Arrow keys / WASD move · Auto-fire · Space nova burst · Drag to steer on touch",
    objective:
      "Watch for boss attack warnings and skim hostile shots to recharge your nova. A full nova clears shots and damages enemies.",
  },
  {
    id: "prism-break",
    title: "Prism Break",
    category: "Arcade",
    type: "2D · SKILL",
    art: "prism",
    tag: "DELUXE",
    desc: "Three sectors. Armored crystals. Find the perfect ricochet.",
    playable: true,
    controls: "← → / A D or pointer to move · Space / tap to launch",
    objective:
      "Clear three sectors with three lives. Use the return marker to line up the paddle and catch falling power-ups.",
  },
  {
    id: "tile-shift",
    title: "Tile Shift",
    category: "Puzzles",
    type: "2D · PUZZLE",
    art: "tiles",
    tag: "DELUXE",
    desc: "Solve the daily board or choose from three difficulties.",
    playable: true,
    controls:
      "Click / tap a tile beside the gap · Arrow keys move the gap · U undo · H hint",
    objective:
      "Arrange tiles 1–15 with the gap at bottom right. Undo costs 120 points and a suggested move costs 600.",
  },
  {
    id: "cloudbound",
    title: "Cloudbound",
    category: "Parkour",
    type: "3D · SOLO",
    art: "cloud",
    tag: "3 SKY REGIONS",
    desc: "Double jump. Air dash. Find your footing above the clouds.",
    playable: true,
    controls:
      "WASD / arrows move · Space double jump · Shift / X dash · R checkpoint",
    objective:
      "Cross 31 islands and reach the summit portal. Start at a later checkpoint to practice a region.",
  },
  {
    id: "party-planet",
    title: "Party Planet",
    category: "Party Games",
    type: "2D · MULTIPLAYER",
    art: "party",
    tag: "3 MINI-GAMES",
    desc: "Grab stars. Dodge meteors. Find your color. Party with friends or practice solo.",
    playable: true,
    controls: "WASD / arrows or touch directions to move",
    objective:
      "Play all three rounds with friends or pick a round to practice solo.",
  },
];
export const rankedGames = games.filter(
  (g) =>
    g.playable &&
    g.id !== "boostball" &&
    g.id !== "party-planet" &&
    g.id !== "cloudbound",
);
export const gameById = (id: string) => games.find((g) => g.id === id)!;
