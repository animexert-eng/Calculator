/**
 * js/storage.js
 * Safe localStorage persistence for calculation history, theme, angle unit, and mode.
 */

(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory();
  } else {
    root.CalculatorStorage = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const KEYS = {
    HISTORY: "calculator_v2_history",
    THEME: "calculator_v2_theme",
    ANGLE_UNIT: "calculator_v2_angle_unit",
    MODE: "calculator_v2_mode",
  };

  const MAX_HISTORY = 50;

  function getSafeStorage(storage) {
    if (storage) return storage;
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        return window.localStorage;
      }
    } catch (_) {
      return null;
    }
    return null;
  }

  function loadHistory(storage) {
    const store = getSafeStorage(storage);
    if (!store) return [];
    try {
      const raw = store.getItem(KEYS.HISTORY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter(
          (item) =>
            item &&
            typeof item.expression === "string" &&
            typeof item.result === "string"
        )
        .slice(0, MAX_HISTORY);
    } catch (_) {
      return [];
    }
  }

  function saveHistory(items, storage) {
    const store = getSafeStorage(storage);
    if (!store) return false;
    try {
      const normalized = Array.isArray(items) ? items.slice(0, MAX_HISTORY) : [];
      store.setItem(KEYS.HISTORY, JSON.stringify(normalized));
      return true;
    } catch (_) {
      return false;
    }
  }

  function addHistoryEntry(items, entry, storage) {
    const next = [
      {
        id: entry.id || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        expression: String(entry.expression),
        result: String(entry.result),
        rawResult: entry.rawResult !== undefined ? String(entry.rawResult) : String(entry.result),
        timestamp: entry.timestamp || Date.now(),
      },
      ...(Array.isArray(items) ? items : []),
    ].slice(0, MAX_HISTORY);
    saveHistory(next, storeOrUndefined(storage));
    return next;
  }

  function storeOrUndefined(storage) {
    return storage || undefined;
  }

  function clearHistory(storage) {
    const store = getSafeStorage(storage);
    if (store) {
      try {
        store.removeItem(KEYS.HISTORY);
      } catch (_) {
        // Ignore storage errors in restricted contexts
      }
    }
    return [];
  }

  function loadSetting(key, fallback, allowedValues, storage) {
    const store = getSafeStorage(storage);
    if (!store) return fallback;
    try {
      const value = store.getItem(key);
      if (allowedValues.includes(value)) return value;
    } catch (_) {
      // Ignore storage errors
    }
    return fallback;
  }

  function saveSetting(key, value, storage) {
    const store = getSafeStorage(storage);
    if (!store) return false;
    try {
      store.setItem(key, String(value));
      return true;
    } catch (_) {
      return false;
    }
  }

  return {
    KEYS,
    MAX_HISTORY,
    loadHistory,
    saveHistory,
    addHistoryEntry,
    clearHistory,
    loadSetting,
    saveSetting,
  };
});
