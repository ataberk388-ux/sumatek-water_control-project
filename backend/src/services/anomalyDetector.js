function detect(session, config) {
  const {
    motor_min_runtime_s: minRuntime = 30,
    motor_max_runtime_s: maxRuntime = 900,
  } = config;

  const { runtime_s, level_before, level_after } = session;
  if (runtime_s == null) return null;

  if (runtime_s < minRuntime) return 'too_short';
  if (runtime_s > maxRuntime) return 'too_long';

  if (level_before != null && level_after != null) {
    const levelChange = level_after - level_before;
    if (levelChange < 2 && runtime_s > 60) return 'no_fill';

    if (levelChange > 0) {
      const expectedRuntime = (levelChange / 100) * 600; // baseline: 10% per 60s
      if (runtime_s > expectedRuntime * 1.5) return 'slow_fill';
    }
  }

  return null;
}

module.exports = { detect };
