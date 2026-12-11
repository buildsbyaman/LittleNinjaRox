export async function withMinimumRequestTime<T>(request: () => Promise<T>, minimumMs = 450): Promise<T> {
  const started = performance.now();
  try {
    return await request();
  } finally {
    const remaining = minimumMs - (performance.now() - started);
    if (remaining > 0) await new Promise<void>(resolve => window.setTimeout(resolve, remaining));
  }
}
