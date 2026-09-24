/**
 * Browser storage: the workspace, the optional Gemini key and settings.
 * Same approach as Hairfire's store.
 *
 * Every key Ramen writes starts with STORAGE_PREFIX, so "Delete all my data"
 * removes exactly what we own. Every storage call is wrapped in try/catch:
 * private browsing, disabled storage or a full quota degrade to "not saved"
 * instead of breaking the app. The Gemini key goes to sessionStorage (gone
 * when the tab closes) unless the founder ticks "Remember on this device",
 * and it is never included in exports.
 */

import { STORAGE_PREFIX } from "./config.js";
import { normalizeWorkspace } from "./workspace.js";

const WORKSPACE_KEY = `${STORAGE_PREFIX}workspace`;
const GEMINI_KEY = `${STORAGE_PREFIX}gemini-key`;
const SETTINGS_KEY = `${STORAGE_PREFIX}settings`;
const MAX_KEY_LENGTH = 256;
const MAX_IMPORT_CHARS = 5_000_000;
const MODEL_PATTERN = /^models\/[a-z0-9.-]+$/;

/**
 * The subset of the Web Storage API we use.
 * @typedef {{getItem(k: string): string | null, setItem(k: string, v: string): void,
 *   removeItem(k: string): void, key(i: number): string | null, readonly length: number}} StorageLike
 * @typedef {{geminiModel: string | null}} Settings
 * @typedef {import("./workspace.js").Workspace} Workspace
 */

/**
 * True when the string looks like an API key: printable ASCII, no spaces.
 * @param {string} value
 * @returns {boolean}
 */
export function isPlausibleKey(value) {
  return typeof value === "string" && value.length >= 10 && value.length <= MAX_KEY_LENGTH && /^[\x21-\x7e]+$/.test(value);
}

/**
 * Serialise a workspace for download. Keys and settings are never included.
 * @param {Workspace} ws
 * @param {Date} [now]
 * @returns {string}
 */
export function exportWorkspace(ws, now = new Date()) {
  return JSON.stringify({ app: "ramen", exportedAt: now.toISOString(), workspace: ws }, null, 2);
}

/**
 * Parse an exported file back into a workspace.
 * @param {string} text
 * @returns {Workspace}
 */
export function parseImport(text) {
  if (typeof text !== "string" || text.length > MAX_IMPORT_CHARS) throw new Error("That file is too large to be a Ramen export.");
  /** @type {unknown} */
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("That file is not valid JSON.");
  }
  const record = data && typeof data === "object" ? /** @type {Record<string, unknown>} */ (data) : {};
  if (record.app !== "ramen" || !record.workspace) throw new Error("That file is not a Ramen export.");
  return normalizeWorkspace(record.workspace);
}

/**
 * @param {StorageLike | null} storage
 * @param {string} key
 * @returns {string | null}
 */
function read(storage, key) {
  try {
    return storage ? storage.getItem(key) : null;
  } catch {
    return null;
  }
}

/**
 * @param {StorageLike | null} storage
 * @param {string} key
 * @param {string} value
 * @returns {boolean}
 */
function write(storage, key, value) {
  try {
    if (!storage) return false;
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

/**
 * @param {StorageLike | null} storage
 * @param {string} key
 * @returns {void}
 */
function remove(storage, key) {
  try {
    storage?.removeItem(key);
  } catch {
    // Storage unavailable: nothing to remove.
  }
}

/**
 * Create a store over two Web Storage implementations (injectable for tests).
 * @param {StorageLike | null} session
 * @param {StorageLike | null} local
 */
export function createStore(session, local) {
  return {
    /**
     * The saved workspace, or an empty one.
     * @returns {Workspace}
     */
    loadWorkspace() {
      const raw = read(local, WORKSPACE_KEY);
      if (!raw) return normalizeWorkspace({});
      try {
        return normalizeWorkspace(JSON.parse(raw));
      } catch {
        return normalizeWorkspace({});
      }
    },

    /**
     * Save the workspace. False when the browser refused (private mode, quota).
     * @param {Workspace} ws
     * @returns {boolean}
     */
    saveWorkspace(ws) {
      return write(local, WORKSPACE_KEY, JSON.stringify(ws));
    },

    /**
     * The Gemini key, or "" when none is stored.
     * @returns {string}
     */
    getKey() {
      return read(session, GEMINI_KEY) ?? read(local, GEMINI_KEY) ?? "";
    },

    /**
     * True when the key is remembered on this device (localStorage).
     * @returns {boolean}
     */
    isKeyRemembered() {
      return Boolean(read(local, GEMINI_KEY));
    },

    /**
     * Store the Gemini key for this tab, or on this device when `remember`.
     * @param {string} key
     * @param {boolean} remember
     * @returns {boolean}
     */
    setKey(key, remember) {
      const clean = key.trim();
      if (!isPlausibleKey(clean)) return false;
      remove(session, GEMINI_KEY);
      remove(local, GEMINI_KEY);
      return write(remember ? local : session, GEMINI_KEY, clean);
    },

    /** @returns {void} */
    forgetKey() {
      remove(session, GEMINI_KEY);
      remove(local, GEMINI_KEY);
    },

    /** @returns {Settings} */
    getSettings() {
      try {
        const parsed = JSON.parse(read(local, SETTINGS_KEY) ?? "{}");
        const model = parsed && typeof parsed.geminiModel === "string" && MODEL_PATTERN.test(parsed.geminiModel) ? parsed.geminiModel : null;
        return { geminiModel: model };
      } catch {
        return { geminiModel: null };
      }
    },

    /**
     * @param {Settings} settings
     * @returns {boolean}
     */
    setSettings(settings) {
      const model = settings.geminiModel && MODEL_PATTERN.test(settings.geminiModel) ? settings.geminiModel : null;
      return write(local, SETTINGS_KEY, JSON.stringify({ geminiModel: model }));
    },

    /**
     * Remove every key Ramen owns from both storages.
     * @returns {void}
     */
    clearAll() {
      for (const storage of [session, local]) {
        if (!storage) continue;
        try {
          /** @type {string[]} */
          const ours = [];
          for (let i = 0; i < storage.length; i += 1) {
            const key = storage.key(i);
            if (key && key.startsWith(STORAGE_PREFIX)) ours.push(key);
          }
          for (const key of ours) storage.removeItem(key);
        } catch {
          // Storage unavailable: nothing to clear.
        }
      }
    },
  };
}

/**
 * @typedef {ReturnType<typeof createStore>} Store
 */

/**
 * The browser's storage, or null when access throws (blocked site data).
 * @param {"localStorage" | "sessionStorage"} name
 * @returns {StorageLike | null}
 */
export function browserStorage(name) {
  try {
    return globalThis[name] ?? null;
  } catch {
    return null;
  }
}
