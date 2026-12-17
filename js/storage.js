import { sanitize } from "./people.js";
import { DEFAULT_ROOM, normalizeRoomCode } from "./room.js";

const KEY = "bench-wait-v1";

function readRaw() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    return data && typeof data === "object" ? data : null;
  } catch {
    return null;
  }
}

export function loadGame() {
  const saved = readRaw();
  const hasCharacter = Boolean(saved && saved.character);
  const room = saved && saved.room
    ? normalizeRoomCode(saved.room)
    : DEFAULT_ROOM;
  return {
    character: sanitize(hasCharacter ? saved.character : null),
    totalMs: saved && Number.isFinite(saved.totalMs) ? Math.max(0, saved.totalMs) : 0,
    sessionMs: saved && saved.sitting && Number.isFinite(saved.sessionMs) ? Math.max(0, saved.sessionMs) : 0,
    sitting: Boolean(saved && saved.sitting && hasCharacter),
    sound: Boolean(saved && saved.sound),
    room,
    hasCharacter,
  };
}

export function saveGame(state) {
  const data = {
    version: 1,
    character: sanitize(state.character),
    totalMs: Math.max(0, Math.round(state.totalMs || 0)),
    sessionMs: state.sitting ? Math.max(0, Math.round(state.sessionMs || 0)) : 0,
    sitting: Boolean(state.sitting),
    sound: Boolean(state.sound),
    room: normalizeRoomCode(state.room || DEFAULT_ROOM),
  };
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* Storage can be blocked. The bench still works for this visit. */
  }
}
