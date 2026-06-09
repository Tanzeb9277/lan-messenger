import os from "os";

const PORT = process.env.PORT || "3000";
const BACKEND_PORT = process.env.NEXT_PUBLIC_API_PORT || "3001";

function getLanAddresses() {
  const addresses = new Set();
  const nets = os.networkInterfaces();

  for (const iface of Object.values(nets)) {
    if (!iface) continue;
    for (const net of iface) {
      if (net.family === "IPv4" && !net.internal) {
        addresses.add(net.address);
      }
    }
  }

  return [...addresses];
}

const ips = getLanAddresses();

console.log("\n  LAN Messenger — share these URLs on your network:\n");
console.log(`  This computer:  http://localhost:${PORT}`);

if (ips.length === 0) {
  console.log("\n  No LAN IPv4 address found. Connect to Wi‑Fi/Ethernet, then restart.\n");
} else {
  for (const ip of ips) {
    console.log(`  Other devices:  http://${ip}:${PORT}`);
  }
  console.log(`\n  Backend API:    port ${BACKEND_PORT} (auto-detected from each device)\n`);
}
