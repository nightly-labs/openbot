const LAG_SAMPLE_MILLISECONDS = 100;
const LAG_WINDOW_MILLISECONDS = 60_000;

export interface ProcessLoad {
  readonly cpuSeconds: () => number;
  readonly eventLoopLagMaxMilliseconds: () => number;
  readonly stop: () => void;
}

export function startProcessLoad(): ProcessLoad {
  let expectedAt = performance.now() + LAG_SAMPLE_MILLISECONDS;
  let windowStartedAt = Date.now();
  let currentMaximum = 0;
  let previousMaximum = 0;
  const timer = setInterval(() => {
    const now = performance.now();
    const lag = Math.max(0, now - expectedAt);
    expectedAt = now + LAG_SAMPLE_MILLISECONDS;
    if (Date.now() - windowStartedAt >= LAG_WINDOW_MILLISECONDS) {
      previousMaximum = currentMaximum;
      currentMaximum = 0;
      windowStartedAt = Date.now();
    }
    currentMaximum = Math.max(currentMaximum, lag);
  }, LAG_SAMPLE_MILLISECONDS);
  timer.unref();
  return {
    cpuSeconds: () => {
      const usage = process.cpuUsage();
      return (usage.user + usage.system) / 1_000_000;
    },
    eventLoopLagMaxMilliseconds: () => Math.round(Math.max(currentMaximum, previousMaximum)),
    stop: () => clearInterval(timer),
  };
}

export function processLoadMetrics(load: ProcessLoad, peerAnswerMilliseconds: number | null): string[] {
  return [
    "# TYPE openbot_remote_process_cpu_seconds_total counter",
    `openbot_remote_process_cpu_seconds_total ${load.cpuSeconds().toFixed(3)}`,
    "# TYPE openbot_remote_event_loop_lag_max_milliseconds gauge",
    `openbot_remote_event_loop_lag_max_milliseconds ${load.eventLoopLagMaxMilliseconds()}`,
    ...(peerAnswerMilliseconds === null
      ? []
      : [
          "# TYPE openbot_remote_handoff_peer_answer_milliseconds gauge",
          `openbot_remote_handoff_peer_answer_milliseconds ${peerAnswerMilliseconds}`,
        ]),
  ];
}
