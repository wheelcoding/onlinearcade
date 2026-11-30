import assert from "node:assert/strict";
import { test } from "node:test";
import {
  emptyLibrary,
  parseLibrary,
  rememberGame,
  toggleFavorite,
} from "./library";

test("library preferences recover from malformed storage and remove stale or duplicate games", () => {
  assert.deepEqual(parseLibrary("not JSON"), emptyLibrary());
  assert.deepEqual(
    parseLibrary(
      JSON.stringify({
        favorites: ["boostball", "missing", "boostball", 8],
        recent: [
          "neon-dash",
          "cloudbound",
          "cloudbound",
          "tile-shift",
          "starfall",
          "prism-break",
        ],
      }),
    ),
    {
      favorites: ["boostball"],
      recent: ["neon-dash", "cloudbound", "tile-shift", "starfall"],
    },
  );
});

test("replaying a game moves it to the front without changing favorites", () => {
  const favorite = toggleFavorite(emptyLibrary(), "boostball");
  const played = rememberGame(
    rememberGame(rememberGame(favorite, "cloudbound"), "starfall"),
    "cloudbound",
  );
  assert.deepEqual(played, {
    favorites: ["boostball"],
    recent: ["cloudbound", "starfall"],
  });
  assert.deepEqual(toggleFavorite(played, "boostball").favorites, []);
});
