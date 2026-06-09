/** Allow localhost and private LAN origins (for phones / other PCs on the network). */
export function isAllowedLanOrigin(origin) {
  if (!origin) return true;

  try {
    const { hostname, protocol } = new URL(origin);
    if (!['http:', 'https:'].includes(protocol)) return false;

    if (hostname === 'localhost' || hostname === '127.0.0.1') return true;
    if (hostname.endsWith('.local')) return true;

    const parts = hostname.split('.');
    if (parts.length !== 4) return false;

    const octets = parts.map((p) => Number(p));
    if (octets.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return false;

    const [a, b] = octets;
    if (a === 10) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
  } catch {
    return false;
  }

  return false;
}

export function resolveCorsOrigin(origin, callback) {
  const configured = process.env.CORS_ORIGIN;

  if (!origin) {
    return callback(null, true);
  }

  if (configured === 'true' || configured === '*') {
    return callback(null, true);
  }

  if (configured && configured !== 'lan' && origin === configured) {
    return callback(null, true);
  }

  if (!configured || configured === 'lan') {
    return callback(null, isAllowedLanOrigin(origin));
  }

  callback(new Error('Not allowed by CORS'));
}
