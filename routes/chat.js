const express = require('express');
const { v4: uuidv4 } = require('uuid');
const redisClient = require('../config/redis');
const ragService = require('../services/ragService');
const winston = require('winston');

const router = express.Router();
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.simple(),
  transports: [new winston.transports.Console()]
});

// Send message endpoint
router.post('/message', async (req, res) => {
  try {
    const { message, sessionId } = req.body;

    if (!message || !sessionId) {
      return res.status(400).json({
        error: 'Message and sessionId are required'
      });
    }

    // Get chat history from Redis
    const historyKey = `chat:${sessionId}`;
    const chatHistory = await getChatHistory(historyKey);

    // Add user message to history
    const userMessage = {
      id: uuidv4(),
      role: 'user',
      content: message,
      timestamp: new Date().toISOString()
    };

    chatHistory.push(userMessage);

    // Process query with RAG
    const ragResult = await ragService.processQuery(message, sessionId, chatHistory);

    // Create bot response
    const botMessage = {
      id: uuidv4(),
      role: 'assistant',
      content: ragResult.response,
      sources: ragResult.sources,
      timestamp: new Date().toISOString()
    };

    chatHistory.push(botMessage);

    // Update chat history in Redis
    await updateChatHistory(historyKey, chatHistory);

    // Emit to socket if available
    if (req.app.get('io')) {
      req.app.get('io').to(sessionId).emit('new-message', botMessage);
    }

    res.json({
      success: true,
      message: botMessage
    });

  } catch (error) {
    logger.error('Error processing message:', error);
    res.status(500).json({
      error: 'Failed to process message',
      message: error.message
    });
  }
});

// Stream message endpoint (for real-time responses)
router.post('/stream', async (req, res) => {
  try {
    const { message, sessionId } = req.body;

    if (!message || !sessionId) {
      return res.status(400).json({
        error: 'Message and sessionId are required'
      });
    }

    // Set up SSE headers
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Cache-Control'
    });

    // Get chat history
    const historyKey = `chat:${sessionId}`;
    const chatHistory = await getChatHistory(historyKey);

    // Add user message
    const userMessage = {
      id: uuidv4(),
      role: 'user',
      content: message,
      timestamp: new Date().toISOString()
    };

    chatHistory.push(userMessage);

    // Send user message confirmation
    res.write(`data: ${JSON.stringify({ type: 'user_message', data: userMessage })}\n\n`);

    try {
      // Process with RAG
      const ragResult = await ragService.processQuery(message, sessionId, chatHistory);

      // Create bot response
      const botMessage = {
        id: uuidv4(),
        role: 'assistant',
        content: ragResult.response,
        sources: ragResult.sources,
        timestamp: new Date().toISOString()
      };

      chatHistory.push(botMessage);

      // Send bot response
      res.write(`data: ${JSON.stringify({ type: 'bot_message', data: botMessage })}\n\n`);

      // Update history
      await updateChatHistory(historyKey, chatHistory);

      // Send completion signal
      res.write(`data: ${JSON.stringify({ type: 'complete' })}\n\n`);

    } catch (error) {
      logger.error('Error in stream processing:', error);
      res.write(`data: ${JSON.stringify({ type: 'error', error: error.message })}\n\n`);
    }

    res.end();

  } catch (error) {
    logger.error('Error in stream endpoint:', error);
    res.status(500).json({
      error: 'Failed to process stream',
      message: error.message
    });
  }
});

// Get chat history endpoint
router.get('/history/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const historyKey = `chat:${sessionId}`;
    
    const chatHistory = await getChatHistory(historyKey);
    
    res.json({
      success: true,
      sessionId,
      messages: chatHistory
    });

  } catch (error) {
    logger.error('Error getting chat history:', error);
    res.status(500).json({
      error: 'Failed to get chat history',
      message: error.message
    });
  }
});

// Helper functions
async function getChatHistory(historyKey) {
  try {
    const history = await redisClient.get(historyKey);
    return history ? JSON.parse(history) : [];
  } catch (error) {
    logger.error('Error getting chat history from Redis:', error);
    return [];
  }
}

async function updateChatHistory(historyKey, chatHistory) {
  try {
    // Keep only the last MAX_CHAT_HISTORY messages
    const maxHistory = parseInt(process.env.MAX_CHAT_HISTORY) || 50;
    const trimmedHistory = chatHistory.slice(-maxHistory);
    
    // Set with TTL
    const ttl = parseInt(process.env.SESSION_TTL) || 3600; // 1 hour default
    await redisClient.setEx(historyKey, ttl, JSON.stringify(trimmedHistory));
    
    return trimmedHistory;
  } catch (error) {
    logger.error('Error updating chat history in Redis:', error);
    throw error;
  }
}

module.exports = router;
