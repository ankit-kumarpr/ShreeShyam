const memory = new Map();
const inflight = new Map();

let redis = null;
let generation = 1;
const MAX_MEMORY_KEYS = 500;

const memoryGet = (key) => {
    const hit = memory.get(key);
    if (!hit) return null;
    if (hit.expiresAt <= Date.now()) {
        memory.delete(key);
        return null;
    }
    return hit.value;
};

const memorySet = (key, value, ttlMs) => {
    if (memory.size >= MAX_MEMORY_KEYS) {
        const oldest = memory.keys().next().value;
        if (oldest) memory.delete(oldest);
    }
    memory.set(key, { value, expiresAt: Date.now() + ttlMs });
};

const currentGeneration = async () => {
    if (!redis) return String(generation);
    try {
        return (await redis.get("catalog:generation")) || "1";
    } catch {
        return String(generation);
    }
};

const initCache = async () => {
    if (!process.env.REDIS_URL) return { mode: "memory" };
    try {
        const Redis = require("ioredis");
        redis = new Redis(process.env.REDIS_URL, {
            maxRetriesPerRequest: 1,
            enableReadyCheck: true,
            lazyConnect: true,
        });
        await redis.connect();
        const existing = await redis.get("catalog:generation");
        if (!existing) await redis.set("catalog:generation", "1");
        return { mode: "redis" };
    } catch (error) {
        console.error(`[${new Date().toISOString()}] Redis unavailable, using memory cache:`, error.message);
        if (redis) {
            try { redis.disconnect(); } catch { /* ignore */ }
        }
        redis = null;
        return { mode: "memory" };
    }
};

const getCache = async (key) => {
    const fullKey = `${await currentGeneration()}:${key}`;
    if (redis) {
        try {
            const raw = await redis.get(fullKey);
            return raw ? JSON.parse(raw) : null;
        } catch {
            return memoryGet(fullKey);
        }
    }
    return memoryGet(fullKey);
};

const setCache = async (key, value, ttlMs) => {
    const fullKey = `${await currentGeneration()}:${key}`;
    if (redis) {
        try {
            await redis.set(fullKey, JSON.stringify(value), "PX", ttlMs);
            return;
        } catch {
            memorySet(fullKey, value, ttlMs);
            return;
        }
    }
    memorySet(fullKey, value, ttlMs);
};

const wrapCache = async (key, ttlMs, loader) => {
    const cached = await getCache(key);
    if (cached) return cached;
    if (inflight.has(key)) return inflight.get(key);

    const pending = Promise.resolve()
        .then(loader)
        .then(async (value) => {
            await setCache(key, value, ttlMs);
            inflight.delete(key);
            return value;
        })
        .catch((error) => {
            inflight.delete(key);
            throw error;
        });

    inflight.set(key, pending);
    return pending;
};

const invalidateCatalog = async () => {
    generation += 1;
    memory.clear();
    inflight.clear();
    if (!redis) return;
    try {
        await redis.incr("catalog:generation");
    } catch {
        /* memory generation already bumped */
    }
};

const closeCache = async () => {
    if (!redis) return;
    try {
        await redis.quit();
    } catch {
        redis.disconnect();
    }
    redis = null;
};

module.exports = { initCache, wrapCache, invalidateCatalog, closeCache };
