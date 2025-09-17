const axios = require('axios');
const cheerio = require('cheerio');
const Parser = require('rss-parser');
const { v4: uuidv4 } = require('uuid');
const ragService = require('../services/ragService');
const winston = require('winston');
const dotenv = require('dotenv');

dotenv.config();

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.simple()
  ),
  transports: [new winston.transports.Console()]
});

class NewsIngestionService {
  constructor() {
    this.parser = new Parser({
      timeout: 10000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; NewsBot/1.0)'
      }
    });
    this.articles = [];
  }

  // RSS feeds to scrape
  getRSSFeeds() {
    return [
      'https://feeds.reuters.com/reuters/topNews',
      'https://feeds.reuters.com/reuters/businessNews',
      'https://feeds.reuters.com/reuters/technologyNews',
      'https://feeds.reuters.com/reuters/worldNews',
      'https://rss.cnn.com/rss/edition.rss',
      'https://rss.cnn.com/rss/edition_world.rss',
      'https://rss.cnn.com/rss/edition_technology.rss',
      'https://feeds.bbci.co.uk/news/rss.xml',
      'https://feeds.bbci.co.uk/news/world/rss.xml',
      'https://feeds.bbci.co.uk/news/technology/rss.xml'
    ];
  }

  async fetchRSSFeed(feedUrl) {
    try {
      logger.info(`Fetching RSS feed: ${feedUrl}`);
      const feed = await this.parser.parseURL(feedUrl);
      
      const articles = feed.items.slice(0, 10).map(item => ({
        id: uuidv4(),
        title: item.title || 'No title',
        content: this.cleanContent(item.contentSnippet || item.content || item.summary || ''),
        url: item.link || '',
        publishedAt: item.pubDate || item.isoDate || new Date().toISOString(),
        source: feed.title || 'Unknown Source',
        feedUrl: feedUrl
      }));

      logger.info(`Fetched ${articles.length} articles from ${feed.title}`);
      return articles;
    } catch (error) {
      logger.error(`Error fetching RSS feed ${feedUrl}:`, error.message);
      return [];
    }
  }

  async fetchArticleContent(url) {
    try {
      const response = await axios.get(url, {
        timeout: 10000,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; NewsBot/1.0)'
        }
      });

      const $ = cheerio.load(response.data);
      
      // Try different selectors for article content
      const contentSelectors = [
        'article p',
        '.article-body p',
        '.story-body p',
        '.content p',
        '.post-content p',
        'main p',
        '.entry-content p'
      ];

      let content = '';
      for (const selector of contentSelectors) {
        const paragraphs = $(selector);
        if (paragraphs.length > 0) {
          content = paragraphs.map((i, el) => $(el).text()).get().join(' ');
          break;
        }
      }

      return this.cleanContent(content);
    } catch (error) {
      logger.error(`Error fetching article content from ${url}:`, error.message);
      return '';
    }
  }

  cleanContent(content) {
    if (!content) return '';
    
    return content
      .replace(/\s+/g, ' ')
      .replace(/\n+/g, ' ')
      .replace(/[^\w\s.,!?;:()"'-]/g, '')
      .trim()
      .substring(0, 2000); // Limit content length
  }

  async enhanceArticles(articles) {
    const enhanced = [];
    
    for (const article of articles) {
      try {
        // If content is too short, try to fetch full article
        if (article.content.length < 200 && article.url) {
          logger.info(`Enhancing article: ${article.title}`);
          const fullContent = await this.fetchArticleContent(article.url);
          if (fullContent && fullContent.length > article.content.length) {
            article.content = fullContent;
          }
        }

        // Only include articles with sufficient content
        if (article.content.length > 100) {
          enhanced.push(article);
        }
      } catch (error) {
        logger.error(`Error enhancing article ${article.title}:`, error.message);
      }
    }

    return enhanced;
  }

  async ingestAllFeeds() {
    try {
      logger.info('Starting news ingestion process...');
      
      const feeds = this.getRSSFeeds();
      const allArticles = [];

      // Fetch articles from all RSS feeds
      for (const feedUrl of feeds) {
        const articles = await this.fetchRSSFeed(feedUrl);
        allArticles.push(...articles);
        
        // Add delay to be respectful to servers
        await new Promise(resolve => setTimeout(resolve, 1000));
      }

      logger.info(`Fetched ${allArticles.length} articles total`);

      // Enhance articles with full content
      const enhancedArticles = await this.enhanceArticles(allArticles);
      logger.info(`Enhanced ${enhancedArticles.length} articles`);

      // Limit to ~50 articles as requested
      const selectedArticles = enhancedArticles.slice(0, 50);
      
      this.articles = selectedArticles;
      return selectedArticles;
    } catch (error) {
      logger.error('Error in ingestion process:', error);
      throw error;
    }
  }

  async storeInVectorDB() {
    try {
      logger.info('Initializing RAG service...');
      await ragService.initialize();

      logger.info(`Storing ${this.articles.length} articles in vector database...`);
      
      for (const article of this.articles) {
        try {
          await ragService.storeArticle(article);
          logger.info(`Stored: ${article.title}`);
          
          // Add delay to avoid rate limiting
          await new Promise(resolve => setTimeout(resolve, 500));
        } catch (error) {
          logger.error(`Failed to store article ${article.title}:`, error.message);
        }
      }

      logger.info('News ingestion completed successfully!');
    } catch (error) {
      logger.error('Error storing articles in vector DB:', error);
      throw error;
    }
  }

  async run() {
    try {
      const articles = await this.ingestAllFeeds();
      await this.storeInVectorDB();
      
      logger.info(`Successfully ingested and stored ${articles.length} news articles`);
      
      // Print summary
      const summary = {
        totalArticles: articles.length,
        sources: [...new Set(articles.map(a => a.source))],
        dateRange: {
          earliest: new Date(Math.min(...articles.map(a => new Date(a.publishedAt)))).toISOString(),
          latest: new Date(Math.max(...articles.map(a => new Date(a.publishedAt)))).toISOString()
        }
      };
      
      console.log('\n=== INGESTION SUMMARY ===');
      console.log(JSON.stringify(summary, null, 2));
      
    } catch (error) {
      logger.error('News ingestion failed:', error);
      process.exit(1);
    }
  }
}

// Run if called directly
if (require.main === module) {
  const ingestionService = new NewsIngestionService();
  ingestionService.run().then(() => {
    process.exit(0);
  }).catch(error => {
    logger.error('Fatal error:', error);
    process.exit(1);
  });
}

module.exports = NewsIngestionService;
