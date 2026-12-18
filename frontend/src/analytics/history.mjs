export const intervalSeconds = 2;
export const maxSamples = 300;

export function recordSample(history, snapshot, running, timestamp) {
  const {epoch, elapsedSeconds, workload, endpoint} = snapshot;
  const previous = history.at(-1);
  const current = previous && previous.epoch !== epoch ? [] : history;
  const bucket = Math.floor(elapsedSeconds / intervalSeconds);
  if (!running || !Number.isFinite(elapsedSeconds) || bucket < 1 ||
      (current.length && bucket <= previous.bucket)) return current;

  const sample = {epoch, bucket, timestamp, elapsedSeconds, workload};
  for (const field of ["demandMbps", "throughputMbps", "weightedUtilizationPercent",
    "averageLatencyMs", "averagePacketLossPercent"]) {
    const value = endpoint?.[field];
    sample[field] = Number.isFinite(value) ? value : null;
  }
  return [...current.slice(1 - maxSamples), sample];
}

// Break a path across skipped buckets without recording invented observations.
export function chartRows(history) {
  return history.flatMap((sample, index) => {
    const previous = history[index - 1];
    return previous && sample.bucket > previous.bucket + 1
      ? [{elapsedSeconds: (previous.bucket + 1) * intervalSeconds}, sample]
      : [sample];
  });
}
