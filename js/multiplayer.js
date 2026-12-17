/**
 * Shared-bench multiplayer via Supabase Realtime.
 * Presence = who sits here; Broadcast = small live moments.
 * Channel names are always `bench-wait:<room>` — nothing else.
 */

import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.86.0/+esm";
import { sanitize } from "./people.js";
import {
  CHANNEL_PREFIX,
  DEFAULT_ROOM,
  MAX_PLAYERS,
  channelNameFor,
  normalizeRoomCode,
} from "./room.js";

export {
  CHANNEL_PREFIX,
  DEFAULT_ROOM,
  MAX_PLAYERS,
  makeRoomCode,
  normalizeRoomCode,
  parseRoomFromUrl,
  roomShareUrl,
  setRoomInUrl,
} from "./room.js";

export const SUPABASE_URL = "https://vlubgmlvelzqghlotiex.supabase.co";
export const SUPABASE_ANON_KEY = "sb_publishable_nRs2SxPif7sDkQE3kk0tcA_OW2QTHQG";
export const BROADCAST_MIN_MS = 320;

const PID_KEY = "bench-wait-pid";

let client = null;
let channel = null;
let playerId = null;
let lastBroadcast = 0;
let lastPresencePush = 0;
let status = "idle"; // idle | connecting | live | offline
let currentRoom = null;
let localJoinedAt = null;
let listeners = {
  onPlayers: null,
  onEvent: null,
  onStatus: null,
};

function ensureClient() {
  if (client) return client;
  client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    realtime: {
      params: { eventsPerSecond: 4 },
    },
  });
  return client;
}

export function getPlayerId() {
  if (playerId) return playerId;
  try {
    playerId = sessionStorage.getItem(PID_KEY);
  } catch {
    playerId = null;
  }
  if (!playerId) {
    playerId = (crypto.randomUUID && crypto.randomUUID())
      || `p-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
    try {
      sessionStorage.setItem(PID_KEY, playerId);
    } catch {
      /* sessionStorage may be blocked */
    }
  }
  return playerId;
}

export function getStatus() {
  return status;
}

export function getCurrentRoom() {
  return currentRoom;
}

export function getLocalJoinedAt() {
  return localJoinedAt;
}

function setStatus(next) {
  if (status === next) return;
  status = next;
  if (listeners.onStatus) listeners.onStatus(status);
}

function presencePayload(character, joinedAt, extra = {}) {
  const safe = sanitize(character);
  return {
    id: getPlayerId(),
    name: safe.name || "you",
    character: safe,
    joinedAt: Number(joinedAt) || Date.now(),
    idle: extra.idle || "breathe",
    emote: extra.emote || null,
    emoteUntil: extra.emoteUntil || 0,
  };
}

function flattenPresence(state, selfId) {
  const people = [];
  for (const [key, metas] of Object.entries(state || {})) {
    const meta = Array.isArray(metas) ? metas[metas.length - 1] : metas;
    if (!meta || typeof meta !== "object") continue;
    const id = String(meta.id || key);
    if (id === selfId) continue;
    people.push({
      id,
      name: String(meta.name || "a stranger").slice(0, 18),
      character: sanitize(meta.character),
      joinedAt: Number(meta.joinedAt) || Date.now(),
      idle: meta.idle || "breathe",
      emote: meta.emote || null,
      emoteUntil: Number(meta.emoteUntil) || 0,
      real: true,
    });
  }
  people.sort((a, b) => a.joinedAt - b.joinedAt || a.id.localeCompare(b.id));
  return people.slice(0, MAX_PLAYERS - 1);
}

function emitPlayers() {
  if (!channel || !listeners.onPlayers) return;
  listeners.onPlayers(flattenPresence(channel.presenceState(), getPlayerId()));
}

/**
 * Join a room. Falls back to offline if Realtime cannot connect.
 * @returns {Promise<"live"|"offline">}
 */
export async function joinRoom({
  room,
  character,
  joinedAt = Date.now(),
  onPlayers,
  onEvent,
  onStatus,
} = {}) {
  await leaveRoom({ silent: true });

  listeners.onPlayers = onPlayers || null;
  listeners.onEvent = onEvent || null;
  listeners.onStatus = onStatus || null;

  currentRoom = normalizeRoomCode(room || DEFAULT_ROOM);
  localJoinedAt = joinedAt;
  setStatus("connecting");

  let settled = false;
  const finish = (result) => {
    if (settled) return result;
    settled = true;
    return result;
  };

  try {
    const sb = ensureClient();
    const name = channelNameFor(currentRoom);
    if (!name.startsWith(CHANNEL_PREFIX)) {
      setStatus("offline");
      return finish("offline");
    }

    channel = sb.channel(name, {
      config: {
        presence: { key: getPlayerId() },
        broadcast: { self: false },
      },
    });

    channel
      .on("presence", { event: "sync" }, () => emitPlayers())
      .on("presence", { event: "join" }, () => emitPlayers())
      .on("presence", { event: "leave" }, () => emitPlayers())
      .on("broadcast", { event: "bench" }, ({ payload }) => {
        if (!payload || payload.from === getPlayerId()) return;
        if (listeners.onEvent) listeners.onEvent(payload);
      });

    const result = await new Promise((resolve) => {
      const timer = window.setTimeout(() => {
        resolve("timeout");
      }, 8000);

      channel.subscribe(async (subStatus) => {
        if (subStatus === "SUBSCRIBED") {
          window.clearTimeout(timer);
          try {
            await channel.track(presencePayload(character, localJoinedAt));
            setStatus("live");
            emitPlayers();
            resolve("live");
          } catch (error) {
            console.warn("presence track failed", error);
            setStatus("offline");
            resolve("offline");
          }
        } else if (subStatus === "CHANNEL_ERROR" || subStatus === "TIMED_OUT") {
          window.clearTimeout(timer);
          setStatus("offline");
          resolve("offline");
        }
      });
    });

    if (result !== "live") {
      console.warn("realtime unavailable; waiting alone");
      try {
        await leaveRoom({ silent: true });
      } catch {
        /* ignore */
      }
      currentRoom = normalizeRoomCode(room || DEFAULT_ROOM);
      setStatus("offline");
      return finish("offline");
    }

    return finish("live");
  } catch (error) {
    console.warn("multiplayer unavailable", error);
    channel = null;
    setStatus("offline");
    return finish("offline");
  }
}

export async function leaveRoom({ silent = false } = {}) {
  const ch = channel;
  channel = null;
  localJoinedAt = null;
  if (!silent) {
    listeners.onPlayers = null;
    listeners.onEvent = null;
  }
  if (ch) {
    try {
      await ch.untrack();
    } catch {
      /* ignore */
    }
    try {
      await ensureClient().removeChannel(ch);
    } catch {
      /* ignore */
    }
  }
  if (!silent) {
    setStatus("idle");
  }
}

export async function updatePresence(character, extra = {}) {
  if (!channel || status !== "live") return false;
  const now = performance.now();
  if (now - lastPresencePush < BROADCAST_MIN_MS) return false;
  lastPresencePush = now;
  try {
    await channel.track(presencePayload(character, localJoinedAt || Date.now(), extra));
    return true;
  } catch (error) {
    console.warn("presence update failed", error);
    return false;
  }
}

export function broadcast(type, data = {}) {
  if (!channel || status !== "live") return false;
  const now = performance.now();
  if (now - lastBroadcast < BROADCAST_MIN_MS) return false;
  lastBroadcast = now;
  const payload = {
    type: String(type || "ping"),
    from: getPlayerId(),
    at: Date.now(),
    ...data,
  };
  channel.send({
    type: "broadcast",
    event: "bench",
    payload,
  });
  return true;
}
