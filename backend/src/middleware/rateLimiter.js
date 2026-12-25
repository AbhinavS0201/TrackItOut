// backend/src/middleware/rateLimiter.js
/**
 * In-memory sliding-window rate limiter for TrackItOut.
 * Enforces rate limits on sensitive authentication and AI endpoints.
 */

function createRateLimiter({
  windowMs = 15 * 60 * 1000,
  max = 100,
  message = 'Too many requests from this IP, please try again later.',
  keyGenerator = (req) => req.ip || req.connection?.remoteAddress || 'unknown-ip',
}) {
  const store = new Map();

  // Periodic cleanup of expired rate limit entries every 5 minutes
  setInterval(() => {
    const now = Date.now();
    for (const [key, record] of store.entries()) {
      if (now > record.resetTime) {
        store.delete(key);
      }
    }
  }, 5 * 60 * 1000).unref();

  return function rateLimiterMiddleware(req, res, next) {
    // Skip rate limiting in automated test runs if disabled
    if (process.env.DISABLE_RATE_LIMIT === 'true') {
      return next();
    }

    const key = keyGenerator(req);
    const now = Date.now();

    let record = store.get(key);
    if (!record || now > record.resetTime) {
      record = {
        count: 0,
        resetTime: now + windowMs,
      };
      store.set(key, record);
    }

    record.count++;

    const remaining = Math.max(0, max - record.count);
    const resetSeconds = Math.ceil((record.resetTime - now) / 1000);

    res.setHeader('RateLimit-Limit', max);
    res.setHeader('RateLimit-Remaining', remaining);
    res.setHeader('RateLimit-Reset', resetSeconds);

    if (record.count > max) {
      res.setHeader('Retry-After', resetSeconds);
      return res.status(429).json({
        success: false,
        error: 'TOO_MANY_REQUESTS',
        message,
        retryAfterSeconds: resetSeconds,
      });
    }

    next();
  };
}

// 1. Strict Limiter for Authentication (Brute force protection: 20 per 15 min)
const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Too many authentication attempts. Please try again after 15 minutes.',
});

// 2. Copilot AI & Staging Limiter (Abuse protection: 60 per 10 min)
const copilotLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 60,
  message: 'Copilot query rate limit reached. Please pause before sending more commands.',
  keyGenerator: (req) => `${req.userId || 'anon'}_${req.ip || 'ip'}`,
});

// 3. General API Limiter (300 requests per 15 min)
const apiLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 300,
  message: 'General API rate limit reached. Please slow down your requests.',
});

module.exports = {
  createRateLimiter,
  authLimiter,
  copilotLimiter,
  apiLimiter,
};
