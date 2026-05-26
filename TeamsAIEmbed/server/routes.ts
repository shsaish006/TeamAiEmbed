import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { setupAuth } from "./replitAuth";
import { validateTeamsSSO } from "./middleware/teamsAuth";
import { aiService } from "./services/aiService";
import { insertConversationSchema, insertMessageSchema } from "@shared/schema";
import { z } from "zod";

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth middleware
  await setupAuth(app);

  // Auth routes
  app.get('/api/auth/user', validateTeamsSSO, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Conversation routes
  app.get('/api/conversations', validateTeamsSSO, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const conversations = await storage.getUserConversations(userId);
      res.json(conversations);
    } catch (error) {
      console.error("Error fetching conversations:", error);
      res.status(500).json({ message: "Failed to fetch conversations" });
    }
  });

  app.post('/api/conversations', validateTeamsSSO, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const conversationData = insertConversationSchema.parse({
        ...req.body,
        userId,
      });
      const conversation = await storage.createConversation(conversationData);
      res.json(conversation);
    } catch (error) {
      console.error("Error creating conversation:", error);
      res.status(500).json({ message: "Failed to create conversation" });
    }
  });

  app.get('/api/conversations/:id/messages', validateTeamsSSO, async (req: any, res) => {
    try {
      const { id } = req.params;
      const conversation = await storage.getConversation(id);
      
      if (!conversation || conversation.userId !== req.user.claims.sub) {
        return res.status(404).json({ message: "Conversation not found" });
      }

      const messages = await storage.getConversationMessages(id);
      res.json(messages);
    } catch (error) {
      console.error("Error fetching messages:", error);
      res.status(500).json({ message: "Failed to fetch messages" });
    }
  });

  // Search conversations
  app.get('/api/conversations/search', validateTeamsSSO, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const query = req.query.q as string;
      
      if (!query) {
        return res.status(400).json({ message: "Search query is required" });
      }

      const conversations = await storage.searchConversations(userId, query);
      res.json(conversations);
    } catch (error) {
      console.error("Error searching conversations:", error);
      res.status(500).json({ message: "Failed to search conversations" });
    }
  });

  // Document ingestion route for Advanced RAG
  app.post('/api/documents/ingest', validateTeamsSSO, async (req: any, res) => {
    try {
      const { title, content, metadata } = req.body;
      if (!title || !content) {
        return res.status(400).json({ message: "Title and content are required" });
      }
      const document = await storage.createDocument({
        title,
        content,
        metadata: metadata || {},
      });
      res.json(document);
    } catch (error) {
      console.error("Error ingesting document:", error);
      res.status(500).json({ message: "Failed to ingest document" });
    }
  });

  // Document search route for Advanced RAG
  app.get('/api/documents/search', validateTeamsSSO, async (req: any, res) => {
    try {
      const query = req.query.q as string;
      if (!query) {
        return res.status(400).json({ message: "Query parameter 'q' is required" });
      }
      const results = await storage.searchDocuments(query);
      res.json(results);
    } catch (error) {
      console.error("Error searching documents:", error);
      res.status(500).json({ message: "Failed to search documents" });
    }
  });

  const httpServer = createServer(app);

  // WebSocket server for real-time chat
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws: WebSocket, req) => {
    console.log('WebSocket client connected');

    ws.on('message', async (data) => {
      try {
        const message = JSON.parse(data.toString());
        
        if (message.type === 'chat_message') {
          const { conversationId, content, userId } = message;
          
          // Verify user has access to conversation
          const conversation = await storage.getConversation(conversationId);
          if (!conversation || conversation.userId !== userId) {
            ws.send(JSON.stringify({ type: 'error', message: 'Access denied' }));
            return;
          }

          // Save user message
          const userMessage = await storage.createMessage({
            conversationId,
            role: 'user',
            content,
            isStreaming: false,
          });

          // Broadcast user message
          ws.send(JSON.stringify({
            type: 'message',
            message: userMessage,
          }));

          // Create AI response message
          const aiMessage = await storage.createMessage({
            conversationId,
            role: 'assistant',
            content: '',
            isStreaming: true,
          });

          // Fetch user profile to customize reasoning style and pass to agentStateManager
          const dbUser = await storage.getUser(userId);
          const userProfile = dbUser || {
            id: userId,
            email: "guest@enterprise.com",
            firstName: "Guest",
            lastName: "User",
            role: "Standard Staff",
            department: "Operations",
          };

          // Start AI processing
          aiService.processMessage(content, conversationId, aiMessage.id, userProfile, (chunk) => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({
                type: 'stream_chunk',
                messageId: aiMessage.id,
                chunk,
              }));
            }
          });
        }
      } catch (error) {
        console.error('WebSocket message error:', error);
        ws.send(JSON.stringify({ type: 'error', message: 'Failed to process message' }));
      }
    });

    ws.on('close', () => {
      console.log('WebSocket client disconnected');
    });

    ws.on('error', (error) => {
      console.error('WebSocket error:', error);
    });
  });

  return httpServer;
}
