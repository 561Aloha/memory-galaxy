import { SUBJECTS } from "../content/subjects";

const MEMORY_BOX_DB_NAME = "MemoryBoxDB";
const MEMORY_BOX_STORE = "memories";
const PUBLISHED_MEMORY_BOX_EXTENSION_ID = "mhhggbpblanfafcmehaaeimdkneoakip";
const GENERIC_CONTENT_TAGS = new Set(["code", "tools", "work"]);
const BRIDGE_REQUEST_TYPE = "MEMORY_BOX_GALAXY_REQUEST";
const BRIDGE_RESPONSE_TYPE = "MEMORY_BOX_GALAXY_RESPONSE";

const normalizeToken = (value) => String(value || "").toLowerCase().trim();

function unique(values) {
  return Array.from(new Set(values.filter(Boolean)));
}

function trimText(text, limit = 96) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (!clean) return "";
  return clean.length > limit ? `${clean.slice(0, limit - 1).trimEnd()}...` : clean;
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function hasKeyword(content, keyword) {
  const normalized = normalizeToken(keyword);
  if (!normalized) return false;
  const pattern = new RegExp(`\\b${escapeRegExp(normalized)}\\b`, "i");
  return pattern.test(content);
}

function getMemorySignals(memory) {
  return unique([
    ...(Array.isArray(memory?.tags) ? memory.tags.map(normalizeToken) : []),
    normalizeToken(memory?.category),
    normalizeToken(memory?.platform),
    normalizeToken(memory?.source),
    normalizeToken(memory?.role),
  ]);
}

function deriveSubjectIds(memory) {
  const signalSet = new Set(getMemorySignals(memory));
  const searchableContent = normalizeToken(
    `${memory?.summary || ""} ${memory?.content || ""}`
  );

  return SUBJECTS.filter((subject) =>
    (subject.tags || []).some((tag) => {
      const normalizedTag = normalizeToken(tag);

      if (signalSet.has(normalizedTag) || signalSet.has(subject.id)) {
        return true;
      }

      if (GENERIC_CONTENT_TAGS.has(normalizedTag)) {
        return false;
      }

      return hasKeyword(searchableContent, normalizedTag);
    })
  ).map((subject) => subject.id);
}

function pickPrimaryTag(memory, subjectIds) {
  const normalizedTags = Array.isArray(memory?.tags)
    ? memory.tags.map(normalizeToken)
    : [];

  for (const subjectId of subjectIds) {
    const subject = SUBJECTS.find((entry) => entry.id === subjectId);
    const matchingTag = (subject?.tags || []).find((tag) =>
      normalizedTags.includes(normalizeToken(tag))
    );
    if (matchingTag) return matchingTag;
  }

  return normalizedTags[0] || subjectIds[0] || "uncategorized";
}

function mapMemoryToPoint(memory, index) {
  const subjectIds = deriveSubjectIds(memory);
  if (subjectIds.length === 0) return null;

  const title =
    trimText(memory?.summary, 84) ||
    trimText(memory?.content, 84) ||
    `${memory?.platform || memory?.source || "memory"} memory`;

  return {
    id:
      memory?.messageId ||
      memory?._dedupeKey ||
      `memory-${index}-${Date.now().toString(36)}`,
    title,
    source: memory?.platform || memory?.source || "memory-box",
    tag: pickPrimaryTag(memory, subjectIds),
    subjectIds,
    related: [],
    url: memory?.url || "",
    role: memory?.role || "",
    timestamp: memory?.timestamp || "",
    content: trimText(memory?.content, 240),
    summary: trimText(memory?.summary, 180),
  };
}

function mapMemoriesToPoints(memories) {
  const points = memories
    .map((memory, index) => mapMemoryToPoint(memory, index))
    .filter(Boolean);

  const byId = new Map();
  for (const point of points) {
    byId.set(point.id, point);
  }

  return Array.from(byId.values());
}

function getExtensionCandidates() {
  const configuredId = normalizeToken(import.meta.env.VITE_MEMORY_BOX_EXTENSION_ID);
  const storedId =
    typeof window !== "undefined"
      ? normalizeToken(window.localStorage.getItem("memoryBoxExtensionId"))
      : "";

  return unique([configuredId, storedId, PUBLISHED_MEMORY_BOX_EXTENSION_ID]);
}

function canUseExternalMessaging() {
  return typeof window !== "undefined" && !!window.chrome?.runtime?.sendMessage;
}

function requestExtensionMemories(extensionId) {
  return new Promise((resolve, reject) => {
    try {
      window.chrome.runtime.sendMessage(
        extensionId,
        {
          type: "GET_ALL_MEMORIES",
          options: { sortByTimestamp: false },
        },
        (response) => {
          const lastError = window.chrome?.runtime?.lastError;
          if (lastError) {
            reject(new Error(lastError.message || "extension_message_failed"));
            return;
          }

          if (response?.status !== "success") {
            reject(new Error(response?.error || "extension_memory_request_failed"));
            return;
          }

          resolve(Array.isArray(response.memories) ? response.memories : []);
        }
      );
    } catch (error) {
      reject(error);
    }
  });
}

async function loadViaExtensionBridge() {
  if (!canUseExternalMessaging()) {
    throw new Error("extension_bridge_unavailable");
  }

  let lastError = null;

  for (const extensionId of getExtensionCandidates()) {
    try {
      const memories = await requestExtensionMemories(extensionId);
      return {
        memories,
        source: "extension-bridge",
      };
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError || new Error("memory_box_extension_not_found");
}

function requestWindowBridge(action, options = {}, timeoutMs = 1800) {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || typeof window.postMessage !== "function") {
      reject(new Error("window_bridge_unavailable"));
      return;
    }

    const requestId = `memory-galaxy-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}`;

    const timeout = window.setTimeout(() => {
      window.removeEventListener("message", handleResponse);
      reject(new Error("window_bridge_timeout"));
    }, timeoutMs);

    function handleResponse(event) {
      if (event.source !== window) return;

      const data = event.data || {};
      if (
        data.source !== "memory-box-extension" ||
        data.type !== BRIDGE_RESPONSE_TYPE ||
        data.requestId !== requestId
      ) {
        return;
      }

      window.clearTimeout(timeout);
      window.removeEventListener("message", handleResponse);

      if (data.status !== "success") {
        reject(new Error(data.error || "window_bridge_request_failed"));
        return;
      }

      resolve(data);
    }

    window.addEventListener("message", handleResponse);
    window.postMessage(
      {
        source: "memory-galaxy",
        type: BRIDGE_REQUEST_TYPE,
        requestId,
        action,
        options,
      },
      window.location.origin
    );
  });
}

async function loadViaWindowBridge() {
  const response = await requestWindowBridge("GET_ALL_MEMORIES", {
    sortByTimestamp: false,
  });

  return {
    memories: Array.isArray(response.memories) ? response.memories : [],
    source: "window-bridge",
  };
}

async function loadViaLocalIndexedDb() {
  if (typeof window === "undefined" || window.location.protocol !== "chrome-extension:") {
    throw new Error("extension_origin_required");
  }

  const db = await new Promise((resolve, reject) => {
    const request = window.indexedDB.open(MEMORY_BOX_DB_NAME);

    request.onerror = () => reject(request.error || new Error("indexeddb_open_failed"));
    request.onsuccess = () => resolve(request.result);
  });

  if (!db.objectStoreNames.contains(MEMORY_BOX_STORE)) {
    db.close();
    throw new Error("memory_store_missing");
  }

  const memories = await new Promise((resolve, reject) => {
    try {
      const transaction = db.transaction(MEMORY_BOX_STORE, "readonly");
      const store = transaction.objectStore(MEMORY_BOX_STORE);
      const request = store.getAll();

      request.onerror = () => reject(request.error || new Error("memory_read_failed"));
      request.onsuccess = () => resolve(Array.isArray(request.result) ? request.result : []);
    } catch (error) {
      reject(error);
    }
  });

  db.close();

  return {
    memories,
    source: "extension-db",
  };
}

export async function loadGalaxyPoints() {
  let lastError = null;

  for (const loader of [
    loadViaWindowBridge,
    loadViaLocalIndexedDb,
    loadViaExtensionBridge,
  ]) {
    try {
      const result = await loader();
      return {
        source: result.source,
        points: mapMemoriesToPoints(result.memories),
        rawMemories: result.memories,
      };
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError || new Error("memory_box_unavailable");
}
