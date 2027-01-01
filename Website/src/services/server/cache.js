import { cacheLife, cacheTag } from "next/cache";

// Kept above Next's prerender thresholds so a failed fetch still yields a static shell.
const FAILURE_LIFE = { stale: 30, revalidate: 10, expire: 300 };

// Call inside a "use cache" function. Failures come back as a value and expire
// quickly, so an outage neither breaks the build nor sticks around.
export async function cachedResult(tag, load, { fallback = null, life = "minutes" } = {}) {
  cacheTag(tag);
  try {
    const data = await load();
    cacheLife(life);
    return { data, error: null };
  } catch (error) {
    console.error(`[api] ${tag}: ${error.message}`);
    cacheLife(FAILURE_LIFE);
    return { data: fallback, error: error.message || "Something went wrong. Please try again." };
  }
}
