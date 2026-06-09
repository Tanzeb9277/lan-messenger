import os from 'os'

/** Next.js 15+ blocks dev access by IP unless the host is allowlisted. */
function getLanDevOrigins() {
  const origins = new Set(['localhost', '127.0.0.1'])

  for (const iface of Object.values(os.networkInterfaces())) {
    if (!iface) continue
    for (const net of iface) {
      if (net.family === 'IPv4' && !net.internal) {
        origins.add(net.address)
      }
    }
  }

  return [...origins]
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  allowedDevOrigins: getLanDevOrigins(),
}

export default nextConfig
