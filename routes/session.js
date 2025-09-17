const express = require('express');
const { v4: uuidv4 } = require('uuid');
const redisClient = require('../config/redis');
const winston = require('winston');

const router = express.Router();
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.simple(),
  transports: [new winston.transports.Console()]
});

// Create new session
router.post('/create', async (req, res) => {
  try {
    const sessionId = uuidv4();
    const sessionKey = `session:${sessionId}`;
    
    const sessionData = {
      id: sessionId,
      createdAt: new Date().toISOString(),
      lastActivity: new Date().toISOString(),
      messageCount: 0
    };

    // Store session data with TTL
    const ttl = parseInt(process.env.SESSION_TTL) || 3600; // 1 hour default
    await redisClient.setEx(sessionKey, ttl, JSON.stringify(sessionData));

    logger.info(`Created new session: ${sessionId}`);

    res.json({
      success: true,
      sessionId,
      session: sessionData
    });

  } catch (error) {
    logger.error('Error creating session:', error);
    res.status(500).json({
      error: 'Failed to create session',
      message: error.message
    });
  }
});

// Get session info
router.get('/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const sessionKey = `session:${sessionId}`;
    
    const sessionData = await redisClient.get(sessionKey);
    
    if (!sessionData) {
      return res.status(404).json({
        error: 'Session not found',
        message: 'The session may have expired or does not exist'
      });
    }

    res.json({
      success: true,
      session: JSON.parse(sessionData)
    });

  } catch (error) {
    logger.error('Error getting session:', error);
    res.status(500).json({
      error: 'Failed to get session',
      message: error.message
    });
  }
});

// Clear session (reset chat history)
router.delete('/:sessionId/clear', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const historyKey = `chat:${sessionId}`;
    const sessionKey = `session:${sessionId}`;
    
    // Check if session exists
    const sessionData = await redisClient.get(sessionKey);
    if (!sessionData) {
      return res.status(404).json({
        error: 'Session not found'
      });
    }

    // Clear chat history
    await redisClient.del(historyKey);
    
    // Update session data
    const updatedSession = {
      ...JSON.parse(sessionData),
      lastActivity: new Date().toISOString(),
      messageCount: 0,
      clearedAt: new Date().toISOString()
    };

    const ttl = parseInt(process.env.SESSION_TTL) || 3600;
    await redisClient.setEx(sessionKey, ttl, JSON.stringify(updatedSession));

    logger.info(`Cleared session: ${sessionId}`);

    res.json({
      success: true,
      message: 'Session cleared successfully',
      session: updatedSession
    });

  } catch (error) {
    logger.error('Error clearing session:', error);
    res.status(500).json({
      error: 'Failed to clear session',
      message: error.message
    });
  }
});

// Delete session completely
router.delete('/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const historyKey = `chat:${sessionId}`;
    const sessionKey = `session:${sessionId}`;
    
    // Delete both session and chat history
    await Promise.all([
      redisClient.del(sessionKey),
      redisClient.del(historyKey)
    ]);

    logger.info(`Deleted session: ${sessionId}`);

    res.json({
      success: true,
      message: 'Session deleted successfully'
    });

  } catch (error) {
    logger.error('Error deleting session:', error);
    res.status(500).json({
      error: 'Failed to delete session',
      message: error.message
    });
  }
});

// Extend session TTL
router.post('/:sessionId/extend', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const sessionKey = `session:${sessionId}`;
    const historyKey = `chat:${sessionId}`;
    
    const sessionData = await redisClient.get(sessionKey);
    if (!sessionData) {
      return res.status(404).json({
        error: 'Session not found'
      });
    }

    // Extend TTL for both session and chat history
    const ttl = parseInt(process.env.SESSION_TTL) || 3600;
    await Promise.all([
      redisClient.expire(sessionKey, ttl),
      redisClient.expire(historyKey, ttl)
    ]);

    // Update last activity
    const updatedSession = {
      ...JSON.parse(sessionData),
      lastActivity: new Date().toISOString()
    };

    await redisClient.setEx(sessionKey, ttl, JSON.stringify(updatedSession));

    res.json({
      success: true,
      message: 'Session extended successfully',
      session: updatedSession
    });

  } catch (error) {
    logger.error('Error extending session:', error);
    res.status(500).json({
      error: 'Failed to extend session',
      message: error.message
    });
  }
});

// List active sessions (for debugging/admin purposes)
router.get('/', async (req, res) => {
  try {
    const keys = await redisClient.keys('session:*');
    const sessions = [];

    for (const key of keys) {
      const sessionData = await redisClient.get(key);
      if (sessionData) {
        sessions.push(JSON.parse(sessionData));
      }
    }

    res.json({
      success: true,
      count: sessions.length,
      sessions
    });

  } catch (error) {
    logger.error('Error listing sessions:', error);
    res.status(500).json({
      error: 'Failed to list sessions',
      message: error.message
    });
  }
});

module.exports = router;
