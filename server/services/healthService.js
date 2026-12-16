const mongoose = require('mongoose');
const { env } = require('../config/env');

const READY_STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

/**
 * Checks API runtime and live MongoDB connectivity.
 */
const getHealthStatus = async () => {
  const stateCode = mongoose.connection.readyState;
  const dbStatus = READY_STATE_LABELS[stateCode] || 'unknown';

  let pingOk = false;
  if (stateCode === 1 && mongoose.connection.db) {
    const pingResult = await mongoose.connection.db.admin().ping();
    pingOk = pingResult?.ok === 1;
  }

  return {
    status: pingOk ? 'healthy' : 'degraded',
    environment: env.nodeEnv,
    database: {
      status: dbStatus,
      ping: pingOk,
      name: mongoose.connection.name || null,
      host: mongoose.connection.host || null,
    },
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  };
};

module.exports = {
  getHealthStatus,
};
