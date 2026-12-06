const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '.env') });

const express = require('express');
const pool = require('./config/db');
const studentRoutes = require('./routes/studentRoutes');
const { handleError } = require('./controllers/studentController');

const app = express();
const port = Number(process.env.PORT || 3000);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535.');
}

app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));

app.get('/health', async (req, res, next) => {
  try {
    const connection = await pool.getConnection();
    connection.release();
    res.json({ success: true, status: 'ok', database: 'connected' });
  } catch (error) {
    console.error('Database health check failed:', error.message);
    res.status(503).json({
      success: false,
      status: 'degraded',
      database: 'unavailable',
      message: 'Check the MySQL service and database configuration.',
    });
  }
});

app.use('/api/students', studentRoutes);

app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: { message: `Route not found: ${req.method} ${req.originalUrl}` },
  });
});

app.use(handleError);

async function startServer() {
  try {
    const connection = await pool.getConnection();
    connection.release();
    console.log('Connected to MySQL.');
  } catch (error) {
    console.error(`Unable to connect to MySQL: ${error.message}`);
    console.error('The API will start, but database-backed requests will return HTTP 503 until MySQL is available.');
  }

  const server = app.listen(port, () => {
    console.log(`Student Management API listening at http://localhost:${port}`);
  });

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => {
      server.close(() => {
        pool.end().then(() => process.exit(0)).catch((error) => {
          console.error('Failed to close the MySQL connection pool:', error);
          process.exit(1);
        });
      });
    });
  }
}

if (require.main === module) {
  startServer().catch((error) => {
    console.error('Failed to start the API server:', error);
    process.exitCode = 1;
  });
}

module.exports = app;
