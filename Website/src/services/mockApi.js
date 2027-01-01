// Simulated async calls used by forms. Replace each body with a real request
// when the backend is available; callers already await a promise.
const delay = (ms = 600) => new Promise((resolve) => setTimeout(resolve, ms));
const respond = async (data = {}, ms) => {
  await delay(ms);
  return { ok: true, demo: true, ...data };
};

export const engagementService = {
  subscribe: (email) => respond({ email }),
};
