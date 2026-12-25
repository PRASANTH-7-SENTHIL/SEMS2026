const { app, ensureInitialized } = require('./app');
const { isCloudinaryConfigured } = require('./config/cloudinary');

const PORT = parseInt(process.env.BACKEND_PORT || '5000', 10);

async function startServer() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 16) {
    console.error('[STARTUP] Missing or weak JWT_SECRET environment variable (min 16 chars).');
    process.exit(1);
  }

  try {
    await ensureInitialized();
  } catch (err) {
    console.error('[STARTUP] Database initialization error:', err.message);
    process.exit(1);
  }

  app.listen(PORT, () => {
    console.log(`[Express] SEMS API listening on http://localhost:${PORT}`);
    console.log(`[Cloudinary] ${isCloudinaryConfigured() ? 'Configured' : 'Not configured (falling back to local disk)'}`);
  });
}

startServer();
