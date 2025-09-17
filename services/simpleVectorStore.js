// Simple in-memory vector store for testing without Qdrant
class SimpleVectorStore {
  constructor() {
    this.vectors = [];
    this.articles = [];
  }

  async addVector(id, vector, payload) {
    this.vectors.push({ id, vector, payload });
    this.articles.push({ id, ...payload });
  }

  async search(queryVector, limit = 5) {
    // Simple cosine similarity search
    const similarities = this.vectors.map(item => ({
      id: item.id,
      score: this.cosineSimilarity(queryVector, item.vector),
      payload: item.payload
    }));

    // Sort by similarity score (descending)
    similarities.sort((a, b) => b.score - a.score);
    
    return similarities.slice(0, limit);
  }

  cosineSimilarity(vecA, vecB) {
    if (vecA.length !== vecB.length) return 0;
    
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;
    
    for (let i = 0; i < vecA.length; i++) {
      dotProduct += vecA[i] * vecB[i];
      normA += vecA[i] * vecA[i];
      normB += vecB[i] * vecB[i];
    }
    
    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  async getCollectionInfo() {
    return {
      points_count: this.vectors.length,
      status: 'green'
    };
  }

  async healthCheck() {
    return true;
  }

  count() {
    return this.vectors.length;
  }
}

module.exports = SimpleVectorStore;
