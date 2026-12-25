// backend/src/middleware/security.js
/**
 * Production Security Middleware for TrackItOut
 * Implements OWASP recommended security headers, production CORS, and sanitization.
 */

function securityHeaders(req, res, next) {
  // Prevent MIME type sniffing
  res.setHeader('X-Content-Type-Options', 'nosniff');

  // Prevent clickjacking via iframes
  res.setHeader('X-Frame-Options', 'DENY');

  // Enable XSS filtering in browsers
  res.setHeader('X-XSS-Protection', '1; mode=block');

  // Control referrer information leakage
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  // Permissions Policy
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(self), geolocation=()');

  // Content Security Policy baseline
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:; media-src 'self' blob: data:; connect-src 'self' http: https:;"
  );

  // Enforce HTTPS via HSTS in production environments
  if (process.env.NODE_ENV === 'production' || req.headers['x-forwarded-proto'] === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  }

  // Remove Fingerprinting headers
  res.removeHeader('X-Powered-By');

  next();
}

function corsPolicy(req, res, next) {
  const allowedOriginsEnv = process.env.CORS_ORIGIN;
  const origin = req.headers.origin;

  let isAllowed = false;

  if (!origin) {
    // Non-browser or same-origin request
    isAllowed = true;
  } else if (!allowedOriginsEnv || allowedOriginsEnv === '*') {
    // Permissive in dev if unspecified
    isAllowed = true;
  } else {
    const allowedList = allowedOriginsEnv.split(',').map((o) => o.trim());
    if (allowedList.includes(origin) || allowedList.includes('*')) {
      isAllowed = true;
    } else {
      // Support Vercel / Netlify preview deployment subdomains if specified
      const isDomainMatch = allowedList.some((pattern) => {
        if (pattern.startsWith('*.')) {
          const suffix = pattern.slice(2);
          return origin.endsWith(suffix);
        }
        return false;
      });
      if (isDomainMatch) isAllowed = true;
    }
  }

  if (isAllowed) {
    res.setHeader('Access-Control-Allow-Origin', origin || '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Max-Age', '86400'); // 24-hour preflight cache
  }

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  next();
}

module.exports = {
  securityHeaders,
  corsPolicy,
};
