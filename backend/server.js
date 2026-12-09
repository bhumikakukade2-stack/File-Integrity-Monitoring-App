require('dotenv').config();
const app = require('./app');
const connectDB = require('./config/db');
const SystemSettings = require('./models/SystemSettings');
const { refreshMonitoringScheduler } = require('./services/monitoringService');

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();
    await SystemSettings.getGlobal();
    await refreshMonitoringScheduler();

    app.listen(PORT, () => {
      console.log(`[Server] AegisFIM API running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('[Server] Startup failed:', err.message);
    process.exit(1);
  }
};

startServer();
