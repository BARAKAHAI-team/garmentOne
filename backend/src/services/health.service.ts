export function getHealthStatus() {
  return {
    status: 'ok',
    service: 'garments-one-backend',
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  };
}
