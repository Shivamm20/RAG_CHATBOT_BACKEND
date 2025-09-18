# RAG Chatbot Backend 🤖

A powerful Node.js Express backend for a Retrieval-Augmented Generation (RAG) chatbot that provides intelligent responses about news articles using vector embeddings and Google Gemini AI.

## 🚀 Features

- **RAG Pipeline**: Advanced retrieval-augmented generation with vector similarity search
- **Session Management**: Redis-based session storage with TTL expiration
- **Real-time Chat**: Socket.IO integration for live messaging
- **AI Integration**: Google Gemini API for intelligent response generation
- **Vector Search**: Custom SimpleVectorStore for document retrieval
- **News Ingestion**: Automated article processing and embedding
- **API Security**: Rate limiting, CORS, and security headers
- **Comprehensive Logging**: Winston-based logging system

## 🛠️ Tech Stack

- **Runtime**: Node.js v24.6.0
- **Framework**: Express.js v4.19.2
- **AI Model**: Google Gemini (gemini-1.5-flash)
- **Vector Store**: SimpleVectorStore (in-memory)
- **Session Storage**: Redis v7.x
- **Real-time**: Socket.IO v4.8.1
- **Security**: Helmet.js, CORS, Rate Limiting
- **Logging**: Winston v3.15.0

## 📋 API Endpoints

### Session Management
- `POST /api/session/create` - Create new chat session
- `GET /api/session/:id` - Get session information
- `DELETE /api/session/:id/clear` - Clear chat history
- `POST /api/session/:id/extend` - Extend session TTL

### Chat Operations
- `POST /api/chat/message` - Send message and get AI response
- `GET /api/chat/history/:sessionId` - Retrieve chat history
- `POST /api/chat/stream` - Stream responses (planned)

### System
- `GET /api/health` - Health check endpoint
- `POST /api/ingest` - Ingest news articles

## 🚀 Quick Start

### Prerequisites
- Node.js v18+ 
- Redis server
- Google Gemini API key

### Installation

1. **Clone the repository**
```bash
git clone <repository-url>
cd rag-chatbot-backend
```

2. **Install dependencies**
```bash
npm install
```

3. **Environment Setup**
```bash
cp .env.example .env
# Edit .env with your API keys
```

4. **Required Environment Variables**
```env
# Server Configuration
PORT=3001
NODE_ENV=development

# Google Gemini API
GEMINI_API_KEY=your_gemini_api_key_here

# Redis Configuration
REDIS_URL=redis://localhost:6379
REDIS_PASSWORD=

# Session Configuration
SESSION_TTL=3600
MAX_CHAT_HISTORY=50

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```

5. **Start Redis Server**
```bash
# macOS with Homebrew
brew services start redis

# Or using Docker
docker run -d -p 6379:6379 redis:alpine
```

6. **Run the Application**
```bash
# Development
npm run dev

# Production
npm start
```

## 🏗️ Project Structure

```
rag-chatbot-backend/
├── config/
│   └── redis.js              # Redis client configuration
├── routes/
│   ├── chat.js               # Chat endpoints
│   └── session.js            # Session management
├── services/
│   ├── ragService.js         # RAG pipeline implementation
│   └── simpleVectorStore.js  # In-memory vector database
├── scripts/
│   └── ingestNews.js         # News ingestion script
├── logs/                     # Application logs
├── .env.example              # Environment template
├── server.js                 # Main application entry
└── package.json              # Dependencies and scripts
```

## 🔧 Core Components

### RAG Service (`services/ragService.js`)
- **Embedding Generation**: Creates vector representations of text
- **Vector Search**: Finds similar articles using cosine similarity
- **Response Generation**: Uses Google Gemini for AI responses
- **Article Storage**: Manages news article database

### Session Management (`routes/session.js`)
- **Session Creation**: Generates unique session IDs
- **TTL Management**: Automatic session expiration
- **Session Extension**: Refresh session lifetime
- **Session Cleanup**: Remove expired sessions

### Chat Handler (`routes/chat.js`)
- **Message Processing**: Handles user queries
- **History Management**: Stores conversation context
- **Real-time Updates**: Socket.IO integration
- **Response Streaming**: Planned feature for live responses

## 🧪 Testing

### Manual API Testing
```bash
# Health check
curl http://localhost:3001/api/health

# Create session
curl -X POST http://localhost:3001/api/session/create

# Send message
curl -X POST http://localhost:3001/api/chat/message \
  -H "Content-Type: application/json" \
  -d '{"message": "What is AI?", "sessionId": "your-session-id"}'
```

### Load Testing
```bash
# Install artillery
npm install -g artillery

# Run load tests
artillery quick --count 10 --num 5 http://localhost:3001/api/health
```

## 🔒 Security Features

- **Rate Limiting**: 100 requests per 15 minutes per IP
- **CORS Protection**: Configured for frontend origins
- **Security Headers**: Helmet.js for HTTP security
- **Input Validation**: JSON payload validation
- **Session Security**: TTL-based session expiration

## 📊 Monitoring & Logging

- **Winston Logging**: Structured logging with multiple transports
- **Error Tracking**: Comprehensive error logging
- **Performance Metrics**: Request timing and response logging
- **Health Monitoring**: Built-in health check endpoint

## 🚀 Deployment

### Docker Deployment
```bash
# Build image
docker build -t rag-chatbot-backend .

# Run container
docker run -p 3001:3001 --env-file .env rag-chatbot-backend
```

### Production Considerations
- Use Redis Cloud for production Redis
- Set up proper logging aggregation
- Configure reverse proxy (Nginx)
- Enable SSL/TLS certificates
- Set up monitoring and alerting

## 🤝 Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open Pull Request

## 📝 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Troubleshooting

### Common Issues

**Redis Connection Failed**
```bash
# Check Redis status
redis-cli ping
# Should return PONG

# Start Redis if not running
brew services start redis
```

**Gemini API Errors**
- Verify API key is correct
- Check API quota limits
- Ensure proper model name (gemini-1.5-flash)

**Port Already in Use**
```bash
# Find process using port 3001
lsof -i :3001

# Kill process if needed
kill -9 <PID>
```

## 📞 Support

For issues and questions:
- Create an issue in the repository
- Check existing documentation
- Review logs in `logs/` directory
- **Streaming Responses**: Server-sent events for real-time response streaming
- **Rate Limiting**: Built-in protection against abuse
- **Comprehensive Logging**: Winston-based logging system
- **Health Monitoring**: Health check endpoints for service status

## Setup Instructions

### Prerequisites

1. **Node.js** (v16 or higher)
2. **Redis** server running locally or remotely
3. **Qdrant** vector database (can run via Docker)
4. **API Keys**:
   - Google Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey)
   - Jina Embeddings API key from [Jina AI](https://jina.ai/embeddings)

### Installation

1. **Clone and install dependencies**:
```bash
cd rag-chatbot-backend
npm install
```

2. **Set up environment variables**:
```bash
cp .env.example .env
```

Edit `.env` with your configuration:
```env
PORT=3001
NODE_ENV=development

# Redis Configuration
REDIS_URL=redis://localhost:6379

# Qdrant Configuration  
QDRANT_URL=http://localhost:6333

# API Keys
GEMINI_API_KEY=your_gemini_api_key_here
JINA_API_KEY=your_jina_api_key_here

# Session Configuration
SESSION_TTL=3600
MAX_CHAT_HISTORY=50
```

3. **Start required services**:

**Redis** (using Docker):
```bash
docker run -d --name redis -p 6379:6379 redis:alpine
```

**Qdrant** (using Docker):
```bash
docker run -d --name qdrant -p 6333:6333 qdrant/qdrant
```

4. **Ingest news articles**:
```bash
npm run ingest
```

5. **Start the server**:
```bash
# Development mode
npm run dev

# Production mode
npm start
```

## API Endpoints

### Session Management

- `POST /api/session/create` - Create new chat session
- `GET /api/session/:sessionId` - Get session information
- `DELETE /api/session/:sessionId/clear` - Clear chat history
- `DELETE /api/session/:sessionId` - Delete session completely
- `POST /api/session/:sessionId/extend` - Extend session TTL

### Chat

- `POST /api/chat/message` - Send message and get response
- `POST /api/chat/stream` - Stream response using Server-Sent Events
- `GET /api/chat/history/:sessionId` - Get chat history

### Health & Monitoring

- `GET /api/health` - Health check endpoint

## Architecture

### RAG Pipeline Flow

1. **News Ingestion**: 
   - Fetches articles from RSS feeds (Reuters, CNN, BBC)
   - Enhances content by scraping full article text
   - Cleans and processes text content

2. **Embedding Generation**:
   - Uses Jina Embeddings API to generate 1024-dimensional vectors
   - Stores embeddings in Qdrant vector database with metadata

3. **Query Processing**:
   - Generates embedding for user query
   - Performs similarity search in Qdrant (top-k retrieval)
   - Constructs context from retrieved articles

4. **Response Generation**:
   - Sends context + query + chat history to Google Gemini
   - Returns generated response with source citations

### Caching Strategy

- **Session Data**: Stored in Redis with configurable TTL (default: 1 hour)
- **Chat History**: Cached per session, limited to last 50 messages
- **TTL Management**: Automatic expiration with extension on activity
- **Memory Optimization**: Trimmed history to prevent memory bloat

### Session Management

- **Unique Sessions**: UUID-based session identifiers
- **Stateless Design**: All session data stored in Redis
- **Automatic Cleanup**: TTL-based session expiration
- **History Persistence**: Optional SQL database integration ready

## Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Server port | 3001 |
| `REDIS_URL` | Redis connection URL | redis://localhost:6379 |
| `QDRANT_URL` | Qdrant server URL | http://localhost:6333 |
| `GEMINI_API_KEY` | Google Gemini API key | Required |
| `JINA_API_KEY` | Jina Embeddings API key | Required |
| `SESSION_TTL` | Session TTL in seconds | 3600 |
| `MAX_CHAT_HISTORY` | Max messages per session | 50 |

### Rate Limiting

- **Window**: 15 minutes (configurable)
- **Max Requests**: 100 per IP (configurable)
- **Protection**: Prevents abuse and ensures fair usage

## Development

### Running in Development Mode

```bash
npm run dev
```

Uses `nodemon` for automatic restart on file changes.

### Logging

Winston-based logging with multiple transports:
- Console output for development
- File logging for production (`logs/` directory)
- Structured JSON format for log aggregation

### Testing the API

1. **Create a session**:
```bash
curl -X POST http://localhost:3001/api/session/create
```

2. **Send a message**:
```bash
curl -X POST http://localhost:3001/api/chat/message \
  -H "Content-Type: application/json" \
  -d '{"sessionId": "your-session-id", "message": "What are the latest tech news?"}'
```

3. **Check health**:
```bash
curl http://localhost:3001/api/health
```

## Performance Considerations

### Caching & TTL Configuration

- **Session TTL**: Balance between user experience and memory usage
- **Chat History Limit**: Prevents unbounded memory growth
- **Redis Memory**: Monitor Redis memory usage in production
- **Connection Pooling**: Redis client handles connection pooling automatically

### Cache Warming Strategies

1. **Pre-populate Popular Queries**: Cache common question embeddings
2. **Background Refresh**: Periodically update article embeddings
3. **Lazy Loading**: Load embeddings on first access
4. **TTL Staggering**: Prevent cache stampede with randomized TTLs

### Scaling Considerations

- **Horizontal Scaling**: Stateless design allows multiple server instances
- **Redis Clustering**: Use Redis Cluster for high availability
- **Qdrant Scaling**: Qdrant supports clustering for large datasets
- **Load Balancing**: Sticky sessions not required due to Redis storage

## Deployment

### Docker Support

Create `Dockerfile`:
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 3001
CMD ["npm", "start"]
```

### Production Checklist

- [ ] Set `NODE_ENV=production`
- [ ] Configure Redis with persistence
- [ ] Set up Qdrant with proper storage
- [ ] Enable HTTPS/TLS
- [ ] Configure reverse proxy (nginx)
- [ ] Set up monitoring and alerting
- [ ] Configure log rotation
- [ ] Set appropriate rate limits

## Troubleshooting

### Common Issues

1. **Redis Connection Failed**:
   - Check Redis server is running
   - Verify connection URL and credentials

2. **Qdrant Connection Failed**:
   - Ensure Qdrant is accessible
   - Check API key if using Qdrant Cloud

3. **API Key Errors**:
   - Verify Gemini and Jina API keys are valid
   - Check API quotas and rate limits

4. **No Articles Found**:
   - Run news ingestion: `npm run ingest`
   - Check RSS feed accessibility

### Monitoring

- **Health Endpoint**: `/api/health` for service status
- **Logs**: Check `logs/` directory for error details
- **Redis**: Monitor memory usage and connection count
- **Qdrant**: Check collection status and point count

## Future Improvements

1. **SQL Database Integration**: Persist chat transcripts
2. **Advanced Caching**: Implement query result caching
3. **Analytics**: Add usage analytics and metrics
4. **Multi-language Support**: Extend to other languages
5. **Advanced RAG**: Implement re-ranking and query expansion
6. **WebSocket Optimization**: Improve real-time performance
# Rag_Chatbot
# Rag_Chatbot
