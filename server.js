const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { createServer } = require('http');
const { Server } = require('socket.io');
const dotenv = require('dotenv');
const winston = require('winston');

// Load environment variables
dotenv.config();

// Initialize services
const ragService = require('./services/ragService');
const redisClient = require('./config/redis');

// Auto-populate with sample data on startup
async function initializeData() {
  try {
    const sampleArticles = [
      {
        title: "AI Revolution in Healthcare",
        content: "Artificial intelligence is transforming healthcare with new diagnostic tools and treatment methods. Machine learning algorithms are helping doctors detect diseases earlier and more accurately.",
        url: "https://example.com/ai-healthcare",
        publishedAt: new Date().toISOString(),
        source: "Tech News"
      },
      {
        title: "Climate Change Impact on Global Economy",
        content: "Recent studies show that climate change is having significant impacts on the global economy. Rising temperatures and extreme weather events are affecting agriculture, energy, and infrastructure.",
        url: "https://example.com/climate-economy",
        publishedAt: new Date().toISOString(),
        source: "Environmental News"
      },
      {
        title: "Space Exploration Breakthrough",
        content: "Scientists have made a major breakthrough in space exploration technology. New propulsion systems could enable faster travel to Mars and other planets in our solar system.",
        url: "https://example.com/space-breakthrough",
        publishedAt: new Date().toISOString(),
        source: "Science Daily"
      },
      {
        title: "Renewable Energy Growth",
        content: "Renewable energy sources are experiencing unprecedented growth worldwide. Solar and wind power installations have reached record levels, driving down costs and improving efficiency.",
        url: "https://example.com/renewable-energy",
        publishedAt: new Date().toISOString(),
        source: "Energy Report"
      },
      {
        title: "Cybersecurity Threats Rise",
        content: "Cybersecurity experts warn of increasing threats to digital infrastructure. New malware variants and sophisticated attack methods are targeting businesses and government systems.",
        url: "https://example.com/cybersecurity",
        publishedAt: new Date().toISOString(),
        source: "Security News"
      }
    ];

    logger.info('Initializing vector store with sample articles...');
    for (const article of sampleArticles) {
      await ragService.storeArticle(article);
    }
    logger.info(`Successfully stored ${sampleArticles.length} sample articles`);
  } catch (error) {
    logger.error('Failed to initialize sample data:', error);
  }
}

// Initialize data after a short delay to ensure services are ready
setTimeout(initializeData, 2000);

const chatRoutes = require('./routes/chat');
const sessionRoutes = require('./routes/session');

// Initialize Express app
const app = express();
const server = createServer(app);
const io = new Server(server, {
  cors: {
    origin: process.env.NODE_ENV === 'production' 
      ? ['https://your-frontend-domain.com'] 
      : ['http://localhost:3000', 'http://localhost:3005'],
    methods: ['GET', 'POST']
  }
});

// Configure Winston logger
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'rag-chatbot-backend' },
  transports: [
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' }),
    new winston.transports.Console({
      format: winston.format.simple()
    })
  ]
});

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 minutes
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.'
});

// Middleware
app.use(helmet());
app.use(limiter);
app.use(cors({
  origin: process.env.NODE_ENV === 'production' 
    ? ['https://your-frontend-domain.com'] 
    : ['http://localhost:3000', 'http://localhost:3005', 'http://127.0.0.1:3000', 'http://127.0.0.1:3005'],
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Request logging middleware
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.path}`, {
    ip: req.ip,
    userAgent: req.get('User-Agent')
  });
  next();
});

// Store io instance in app for routes to access
app.set('io', io);

// Routes
app.use('/api/chat', chatRoutes);
app.use('/api/session', sessionRoutes);

// Health check endpoint
app.get('/api/health', async (req, res) => {
  try {
    const ragHealth = await ragService.getHealthStatus();
    const redisHealth = redisClient.isReady ? 'connected' : 'disconnected';
    
    res.json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      services: {
        redis: redisHealth,
        rag: ragHealth.status
      }
    });
  } catch (error) {
    logger.error('Health check failed:', error);
    res.status(500).json({
      status: 'unhealthy',
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Ingestion endpoint
app.post('/api/ingest', async (req, res) => {
  try {
    const { execSync } = require('child_process');
    const result = execSync('npm run ingest', { 
      cwd: __dirname,
      encoding: 'utf8',
      timeout: 120000 // 2 minutes timeout
    });
    
    res.json({
      status: 'success',
      message: 'News ingestion completed',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    logger.error('Ingestion failed:', error);
    res.status(500).json({
      status: 'error',
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Socket.IO connection handling
io.on('connection', (socket) => {
  logger.info(`Client connected: ${socket.id}`);

  socket.on('join-session', (sessionId) => {
    socket.join(sessionId);
    logger.info(`Client ${socket.id} joined session ${sessionId}`);
  });

  socket.on('leave-session', (sessionId) => {
    socket.leave(sessionId);
    logger.info(`Client ${socket.id} left session ${sessionId}`);
  });

  socket.on('disconnect', () => {
    logger.info(`Client disconnected: ${socket.id}`);
  });
});

// Error handling middleware
app.use((error, req, res, next) => {
  logger.error('Unhandled error:', error);
  res.status(500).json({
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? error.message : 'Something went wrong'
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    error: 'Not found',
    message: 'The requested resource was not found'
  });
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received, shutting down gracefully');
  server.close(() => {
    logger.info('Process terminated');
    process.exit(0);
  });
});

process.on('SIGINT', async () => {
  logger.info('SIGINT received, shutting down gracefully');
  try {
    await redisClient.quit();
    logger.info('Redis connection closed');
  } catch (error) {
    logger.error('Error closing Redis connection:', error);
  }
  server.close(() => {
    logger.info('Process terminated');
    process.exit(0);
  });
});

// Start server
const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  logger.info(`Server running on port ${PORT}`);
  
  // Initialize RAG service
  ragService.initialize().catch(error => {
    logger.error('Failed to initialize RAG service:', error);
  });
});

module.exports = { app, io };
