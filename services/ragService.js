// const { QdrantClient } = require('@qdrant/js-client-rest');
const SimpleVectorStore = require('./simpleVectorStore');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));
const winston = require('winston');

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.simple(),
  transports: [new winston.transports.Console()]
});

class RAGService {
  constructor() {
    this.qdrantClient = null;
    this.genAI = null;
    this.model = null;
    this.collectionName = 'news_articles';
    this.isInitialized = false;
  }

  async initialize() {
    try {
      // Initialize Simple Vector Store (for testing without Qdrant)
      this.qdrantClient = new SimpleVectorStore();

      // Initialize Google Gemini
      this.genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
      this.model = this.genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

      this.isInitialized = true;
      logger.info('RAG Service initialized successfully with SimpleVectorStore');
    } catch (error) {
      logger.error('Failed to initialize RAG Service:', error);
      throw error;
    }
  }

  async ensureCollection() {
    // No collection needed for SimpleVectorStore
    return true;
  }

  async generateEmbedding(text) {
    try {
      // For demo purposes, create a simple hash-based embedding
      // In production, you would use Jina API
      const embedding = [];
      const hash = this.simpleHash(text);
      
      // Generate 1024-dimensional vector based on text hash
      for (let i = 0; i < 1024; i++) {
        embedding.push(Math.sin(hash + i) * Math.cos(hash * i));
      }
      
      return embedding;
    } catch (error) {
      logger.error('Error generating embedding:', error);
      throw error;
    }
  }

  simpleHash(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return hash;
  }

  async storeArticle(article) {
    try {
      const embedding = await this.generateEmbedding(article.content);
      
      const payload = {
        title: article.title,
        content: article.content,
        url: article.url,
        publishedAt: article.publishedAt,
        source: article.source
      };

      await this.qdrantClient.addVector(article.id, embedding, payload);

      logger.info(`Stored article: ${article.title}`);
    } catch (error) {
      logger.error('Error storing article:', error);
      throw error;
    }
  }

  async searchSimilarArticles(query, topK = 5) {
    try {
      const queryEmbedding = await this.generateEmbedding(query);
      
      const searchResult = await this.qdrantClient.search(queryEmbedding, topK);

      return searchResult.map(result => ({
        score: result.score,
        article: result.payload
      }));
    } catch (error) {
      logger.error('Error searching articles:', error);
      throw error;
    }
  }

  async getHealthStatus() {
    try {
      const vectorCount = this.vectorStore.count();
      return {
        status: vectorCount > 0 ? 'ready' : 'initializing',
        vectorCount,
        lastUpdated: new Date().toISOString()
      };
    } catch (error) {
      logger.error('Health check failed:', error);
      return {
        status: 'error',
        error: error.message,
        lastUpdated: new Date().toISOString()
      };
    }
  }

  async generateResponse(query, context, chatHistory = []) {
    try {
      // Prepare context from retrieved articles
      const contextText = context.map(item => 
        `Title: ${item.article.title}\nContent: ${item.article.content}\nSource: ${item.article.source}\n---`
      ).join('\n');

      // Prepare chat history
      const historyText = chatHistory.slice(-5).map(msg => 
        `${msg.role}: ${msg.content}`
      ).join('\n');

      const prompt = `You are a helpful news assistant. Answer the user's question based on the provided news articles context. 
Be accurate, informative, and cite sources when possible.

Chat History:
${historyText}

Context from news articles:
${contextText}

User Question: ${query}

Please provide a comprehensive answer based on the context above. If the context doesn't contain enough information to answer the question, say so politely and suggest what kind of information would be helpful.`;

      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      
      return response.text();
    } catch (error) {
      logger.error('Error generating response:', error);
      throw error;
    }
  }

  async processQuery(query, sessionId, chatHistory = []) {
    try {
      if (!this.isInitialized) {
        throw new Error('RAG Service not initialized');
      }

      // Search for relevant articles
      const similarArticles = await this.searchSimilarArticles(query);
      
      // Generate response using Gemini
      const response = await this.generateResponse(query, similarArticles, chatHistory);

      return {
        response,
        sources: similarArticles.map(item => ({
          title: item.article.title,
          url: item.article.url,
          source: item.article.source,
          relevanceScore: item.score
        }))
      };
    } catch (error) {
      logger.error('Error processing query:', error);
      throw error;
    }
  }

  async getCollectionInfo() {
    try {
      const info = await this.qdrantClient.getCollectionInfo();
      return info;
    } catch (error) {
      logger.error('Error getting collection info:', error);
      return null;
    }
  }

  async healthCheck() {
    try {
      if (!this.isInitialized) return false;
      
      // Check vector store
      const isHealthy = await this.qdrantClient.healthCheck();
      
      // Check if we have articles in the collection
      const info = await this.getCollectionInfo();
      
      return isHealthy && info && info.points_count > 0;
    } catch (error) {
      logger.error('RAG Service health check failed:', error);
      return false;
    }
  }
}

module.exports = new RAGService();
