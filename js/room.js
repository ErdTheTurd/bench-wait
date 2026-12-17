/** Room codes and share links — no network dependency. */

export const DEFAULT_ROOM = "PARK";
export const CHANNEL_PREFIX = "bench-wait:";
export const MAX_PLAYERS = 6;

const ROOM_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ";

export function normalizeRoomCode(raw) {
  const cleaned = String(raw || "")
    .toUpperCase()
    .replace(/[^A-Z]/g, "")
    .slice(0, 5);
  if (cleaned.length >= 3) return cleaned;
  return DEFAULT_ROOM;
}

/** Short readable stop code (3–5 letters). */
export function makeRoomCode(len = 4) {
  const n = Math.max(3, Math.min(5, Number(len) || 4));
  let out = "";
  if (crypto.getRandomValues) {
    const buf = new Uint32Array(n);
    crypto.getRandomValues(buf);
    for (let i = 0; i < n; i += 1) out += ROOM_CHARS[buf[i] % ROOM_CHARS.length];
  } else {
    for (let i = 0; i < n; i += 1) out += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
  }
  return out;
}

export function parseRoomFromUrl(search = window.location.search) {
  try {
    const params = new URLSearchParams(search);
    const room = params.get("room");
    if (!room) return null;
    return normalizeRoomCode(room);
  } catch {
    return null;
  }
}

export function setRoomInUrl(room) {
  const code = normalizeRoomCode(room);
  try {
    const url = new URL(window.location.href);
    if (code === DEFAULT_ROOM) url.searchParams.delete("room");
    else url.searchParams.set("room", code);
    window.history.replaceState({}, "", url);
  } catch {
    /* ignore */
  }
  return code;
}

export function roomShareUrl(room = DEFAULT_ROOM) {
  try {
    const url = new URL(window.location.href);
    url.searchParams.set("room", normalizeRoomCode(room));
    return url.toString();
  } catch {
    return `?room=${normalizeRoomCode(room)}`;
  }
}

export function channelNameFor(room) {
  return `${CHANNEL_PREFIX}${normalizeRoomCode(room)}`;
}
