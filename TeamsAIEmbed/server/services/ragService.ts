import { Embeddings } from "@langchain/core/embeddings";
import { OpenAIEmbeddings } from "@langchain/openai";

// Mock embeddings for local development without a real API key
class MockEmbeddings implements Embeddings {
  async embedDocuments(texts: string[]): Promise<number[][]> {
    // Generate a deterministically sized random vector to simulate embeddings
    return texts.map(() => Array(1536).fill(0).map(() => Math.random() - 0.5));
  }

  async embedQuery(text: string): Promise<number[]> {
    return Array(1536).fill(0).map(() => Math.random() - 0.5);
  }
}

const isMock = !process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY.includes("mock");

export const embeddings = isMock 
  ? new MockEmbeddings() 
  : new OpenAIEmbeddings({ openAIApiKey: process.env.OPENAI_API_KEY });

// Robust In-Memory RAG Vector Store to guarantee compatibility
export class RAGService {
  private docs: Array<{ title: string; content: string; metadata: any; vector: number[]; vectorNorm: number }> = [];

  /**
   * Calculates cosine similarity between two vectors using precomputed norms.
   */
  private cosineSimilarity(queryVector: number[], queryNorm: number, docVector: number[], docNorm: number) {
    let dotProduct = 0;
    for (let i = 0; i < queryVector.length; i++) {
      dotProduct += queryVector[i] * docVector[i];
    }
    if (queryNorm === 0 || docNorm === 0) return 0;
    return dotProduct / (queryNorm * docNorm);
  }

  /**
   * Ingests a new document into the RAG vector database.
   */
  async ingestDocument(title: string, content: string, metadata: any = {}) {
    // Robust text chunking without relying on external splitters
    const chunkSize = 1000;
    const chunks = [];
    for (let i = 0; i < content.length; i += chunkSize) {
      chunks.push(content.substring(i, i + chunkSize));
    }

    const vectors = await embeddings.embedDocuments(chunks);
    
    chunks.forEach((chunk, index) => {
      const vector = vectors[index];
      let norm = 0;
      for (let i = 0; i < vector.length; i++) {
        norm += vector[i] * vector[i];
      }
      this.docs.push({
        title,
        content: chunk,
        metadata: { ...metadata, title },
        vector: vector,
        vectorNorm: Math.sqrt(norm)
      });
    });

    return chunks.length;
  }

  /**
   * Semantically searches the vector store.
   */
  async searchDocuments(query: string, k: number = 4) {
    if (this.docs.length === 0) return [];
    
    const queryVector = await embeddings.embedQuery(query);
    
    // Precompute query vector norm
    let queryNormSq = 0;
    for (let i = 0; i < queryVector.length; i++) {
      queryNormSq += queryVector[i] * queryVector[i];
    }
    const queryNorm = Math.sqrt(queryNormSq);
    
    const scoredDocs = this.docs.map(doc => ({
      ...doc,
      score: this.cosineSimilarity(queryVector, queryNorm, doc.vector, doc.vectorNorm)
    }));
    
    // Sort descending
    scoredDocs.sort((a, b) => b.score - a.score);
    
    return scoredDocs.slice(0, k).map(doc => ({
      title: doc.title,
      content: doc.content,
      metadata: doc.metadata
    }));
  }
}

export const ragService = new RAGService();
