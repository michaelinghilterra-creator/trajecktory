const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function createWorkdayPacer({
  gapMs = 3000,
  maxPagesPerBoard = 15,
  maxTenantStrikes = 3,
  sleep = defaultSleep,
  now = Date.now,
} = {}) {
  const strikeLimit = Number.isInteger(maxTenantStrikes) && maxTenantStrikes >= 1
    ? maxTenantStrikes
    : 3;
  let queue = Promise.resolve();
  let lastFinishedAt = null;
  let firstTripReason = null;
  const struckTenants = new Set();

  const reason = () => firstTripReason === null
    ? null
    : `${firstTripReason} (${struckTenants.size} Workday tenants refused)`;
  const isTripped = () => struckTenants.size >= strikeLimit;
  const pausedError = () => new Error(`Workday paused for this scan: ${reason()}`);

  async function execute(fn) {
    if (isTripped()) throw pausedError();

    if (lastFinishedAt !== null) {
      const remaining = gapMs - (now() - lastFinishedAt);
      if (remaining > 0) await sleep(remaining);
    }

    if (isTripped()) throw pausedError();

    try {
      return await fn();
    } finally {
      lastFinishedAt = now();
    }
  }

  return {
    gapMs,
    maxPagesPerBoard,
    run(fn) {
      if (isTripped()) return Promise.reject(pausedError());
      const result = queue.then(() => execute(fn));
      queue = result.catch(() => {});
      return result;
    },
    trip(tripReason, tenant) {
      if (firstTripReason === null) firstTripReason = tripReason;
      struckTenants.add(String(tenant ?? tripReason));
    },
    get tripped() {
      return isTripped();
    },
    get reason() {
      return reason();
    },
    get strikes() {
      return struckTenants.size;
    },
  };
}
