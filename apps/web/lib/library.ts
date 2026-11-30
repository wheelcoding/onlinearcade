import { games, type GameDefinition } from "./catalog";

export type LibraryGame = GameDefinition["id"];
export type LibraryPreferences = {
  favorites: LibraryGame[];
  recent: LibraryGame[];
};
export const LIBRARY_KEY = "oa-library-v1";
const knownGames = new Set(
  games.filter((game) => game.playable).map((game) => game.id),
);
export const emptyLibrary = (): LibraryPreferences => ({
  favorites: [],
  recent: [],
});

function knownIds(value: unknown): LibraryGame[] {
  if (!Array.isArray(value)) return [];
  return [
    ...new Set(
      value.filter((item): item is LibraryGame =>
        knownGames.has(item as LibraryGame),
      ),
    ),
  ];
}

export function parseLibrary(json: string | null): LibraryPreferences {
  try {
    const value: unknown = JSON.parse(json ?? "null");
    if (value && typeof value === "object") {
      return {
        favorites: knownIds("favorites" in value ? value.favorites : null),
        recent: knownIds("recent" in value ? value.recent : null).slice(0, 4),
      };
    }
  } catch {}
  return emptyLibrary();
}

export function rememberGame(
  library: LibraryPreferences,
  game: LibraryGame,
): LibraryPreferences {
  return {
    ...library,
    recent: [game, ...library.recent.filter((id) => id !== game)].slice(0, 4),
  };
}

export function toggleFavorite(
  library: LibraryPreferences,
  game: LibraryGame,
): LibraryPreferences {
  const favorites = library.favorites.includes(game)
    ? library.favorites.filter((id) => id !== game)
    : [...library.favorites, game];
  return { ...library, favorites };
}
