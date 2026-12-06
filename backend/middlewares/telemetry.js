const stats = {
  startedAt: new Date().toISOString(),
  totalRequests: 0,
  errors4xx: 0,
  errors5xx: 0,
  totalLatencyMs: 0,
  recentLatencies: [],
  routeHits: new Map(),
};

function telemetryMiddleware(req, res, next) {
  const start = process.hrtime.bigint();

  res.on("finish", () => {
    const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
    stats.totalRequests += 1;
    stats.totalLatencyMs += durationMs;

    if (res.statusCode >= 500) stats.errors5xx += 1;
    else if (res.statusCode >= 400) stats.errors4xx += 1;

    stats.recentLatencies.push(durationMs);
    if (stats.recentLatencies.length > 200) {
      stats.recentLatencies.shift();
    }

    const baseKey = `${req.method} ${(req.baseUrl || "") + (req.route?.path || req.path || "")}`.slice(0, 80);
    stats.routeHits.set(baseKey, (stats.routeHits.get(baseKey) || 0) + 1);
  });

  next();
}

function getTelemetrySnapshot(activeStreams = 0) {
  const sorted = [...stats.recentLatencies].sort((a, b) => a - b);
  const p95Index = sorted.length ? Math.floor(sorted.length * 0.95) : 0;
  const p95Ms = sorted.length ? Math.round(sorted[Math.min(p95Index, sorted.length - 1)] * 10) / 10 : 0;
  const avgMs =
    stats.totalRequests > 0
      ? Math.round((stats.totalLatencyMs / stats.totalRequests) * 10) / 10
      : 0;

  const topRoutes = Array.from(stats.routeHits.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([route, hits]) => ({ route, hits }));

  return {
    startedAt: stats.startedAt,
    uptimeSeconds: Math.round(process.uptime()),
    totalRequests: stats.totalRequests,
    errors4xx: stats.errors4xx,
    errors5xx: stats.errors5xx,
    avgLatencyMs: avgMs,
    p95LatencyMs: p95Ms,
    activeSseStreams: activeStreams,
    memoryMb: Math.round((process.memoryUsage().rss / (1024 * 1024)) * 10) / 10,
    topRoutes,
  };
}

module.exports = { telemetryMiddleware, getTelemetrySnapshot };
