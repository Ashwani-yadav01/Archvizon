const app = require('./src/app');
const config = require('./src/config/env');
const { connectDB, disconnectDB } = require('./src/config/db');

let server;
let isShuttingDown = false;

const startServer = async () => {
  await connectDB();

  server = app.listen(config.port, () => {
    console.log(`[Archvizon API] Server running in ${config.env} mode on http://localhost:${config.port}`);
    console.log(`[Archvizon API] API prefix: http://localhost:${config.port}/api/v1`);
  });

  server.on('error', (err) => {
    console.error('[Archvizon API] HTTP server error:', err);
    process.exit(1);
  });
};

const handleShutdown = async (signal, exitCode = 0) => {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`\n[Archvizon API] Received ${signal}. Gracefully shutting down...`);

  const forceTimer = setTimeout(() => {
    console.error('[Archvizon API] Forced shutdown after timeout.');
    if (server && typeof server.closeAllConnections === 'function') {
      server.closeAllConnections();
    }
    process.exit(exitCode || 1);
  }, 10000);
  if (forceTimer.unref) forceTimer.unref();

  if (server) {
    if (typeof server.closeIdleConnections === 'function') {
      server.closeIdleConnections();
    }
    server.close(async () => {
      try {
        await disconnectDB();
      } catch (err) {
        console.error('[Archvizon API] Error disconnecting DB:', err);
      }
      console.log('[Archvizon API] HTTP server closed.');
      process.exit(exitCode);
    });
  } else {
    try {
      await disconnectDB();
    } catch (err) {
      // Ignore disconnect errors on startup abort
    }
    process.exit(exitCode);
  }
};

process.on('SIGINT', () => handleShutdown('SIGINT', 0));
process.on('SIGTERM', () => handleShutdown('SIGTERM', 0));

process.on('unhandledRejection', (reason, promise) => {
  console.error('[Archvizon API] Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('[Archvizon API] Uncaught Exception:', err);
  handleShutdown('uncaughtException', 1);
});

startServer().catch((err) => {
  console.error('[Archvizon API] Failed to start server:', err);
  process.exit(1);
});
