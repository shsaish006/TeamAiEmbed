import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { setupAuth } from "./replitAuth";
import { validateTeamsSSO } from "./middleware/teamsAuth";
import { aiService } from "./services/aiService";
import { insertConversationSchema, insertMessageSchema, insertDirectMessageSchema } from "@shared/schema";
import { z } from "zod";
import { ragService } from "./services/ragService";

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

  // Get all users for internal chat sidebar
  app.get('/api/users', validateTeamsSSO, async (req: any, res) => {
    try {
      const users = await storage.getAllUsers();
      res.json(users);
    } catch (error) {
      console.error("Error fetching all users:", error);
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  // Direct messages endpoints
  app.get('/api/direct-messages/:otherUserId', validateTeamsSSO, async (req: any, res) => {
    try {
      const currentUserId = req.user.claims.sub;
      const { otherUserId } = req.params;
      const messages = await storage.getDirectMessages(currentUserId, otherUserId);
      res.json(messages);
    } catch (error) {
      console.error("Error fetching direct messages:", error);
      res.status(500).json({ message: "Failed to fetch direct messages" });
    }
  });

  // Seeding endpoint
  app.post('/api/seed-users', async (req: any, res) => {
    try {
      const firstNames = ["Aarav", "Vivaan", "Aditya", "Vihaan", "Arjun", "Sai", "Rayaan", "Ayaan", "Krishna", "Ishaan", "Shaurya", "Atharv", "Ananya", "Myra", "Saanvi", "Aadya", "Kiara", "Prisha", "Ira", "Riya", "Aarohi", "Avni", "Diya", "Ahana", "Sia", "Navya", "Meera", "Kavya", "Isha", "Aditi"];
      const lastNames = ["Sharma", "Verma", "Patel", "Singh", "Kumar", "Gupta", "Deshmukh", "Joshi", "Reddy", "Rao", "Nair", "Iyer", "Chopra", "Malhotra", "Kaur", "Das", "Bose", "Mehta", "Shah", "Agarwal"];
      const organizations = ["TechMahindra", "Infosys", "TCS", "Wipro", "HCL", "Reliance", "Tata Motors", "Mahindra", "L&T", "Adani"];
      const roles = ["Software Engineer", "Product Manager", "Data Scientist", "DevOps Engineer", "UI/UX Designer", "HR Manager", "Marketing Executive"];

      let count = 0;
      for (let i = 0; i < 65; i++) {
        const fn = firstNames[Math.floor(Math.random() * firstNames.length)];
        const ln = lastNames[Math.floor(Math.random() * lastNames.length)];
        const org = organizations[Math.floor(Math.random() * organizations.length)];
        const role = roles[Math.floor(Math.random() * roles.length)];
        
        await storage.upsertUser({
          email: `${fn.toLowerCase()}.${ln.toLowerCase()}${i}@${org.toLowerCase().replace(/\\s+/g, '')}.com`,
          firstName: fn,
          lastName: ln,
          role: role,
          department: org,
          profileImageUrl: `https://i.pravatar.cc/150?u=${i}indian`
        });
        count++;
      }
      res.json({ message: `Successfully seeded ${count} Indian employee profiles.` });
    } catch (error) {
      console.error("Error seeding users:", error);
      res.status(500).json({ message: "Failed to seed users" });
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
      
      // Save to standard relational db
      const document = await storage.createDocument({
        title,
        content,
        metadata: metadata || {},
      });

      // Also ingest into Vector Store for true semantic RAG
      const chunksIngested = await ragService.ingestDocument(title, content, metadata);

      res.json({ ...document, chunksIngested });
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
      
      // Use true semantic search via RAG Service
      const results = await ragService.searchDocuments(query);
      res.json(results);
    } catch (error) {
      console.error("Error searching documents:", error);
      res.status(500).json({ message: "Failed to search documents" });
    }
  });

  // Get all documents route
  app.get('/api/documents', validateTeamsSSO, async (req: any, res) => {
    try {
      const documents = await storage.getAllDocuments();
      res.json(documents);
    } catch (error) {
      console.error("Error fetching documents:", error);
      res.status(500).json({ message: "Failed to fetch documents" });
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
        
        if (message.type === 'direct_message') {
          const { receiverId, content, senderId } = message;
          
          const dmData = insertDirectMessageSchema.parse({
            senderId,
            receiverId,
            content
          });

          const savedMessage = await storage.createDirectMessage(dmData);
          
          // Broadcast to everyone (in a real app, only broadcast to receiverId's socket)
          wss.clients.forEach((client) => {
            if (client.readyState === WebSocket.OPEN) {
              client.send(JSON.stringify({
                type: 'direct_message',
                message: savedMessage
              }));
            }
          });

          // Mock Auto-Reply Logic for testing purposes
          setTimeout(async () => {
             try {
               const replyData = insertDirectMessageSchema.parse({
                 senderId: receiverId,
                 receiverId: senderId,
                 content: `Thanks for reaching out! I'm currently reviewing your message and will get back to you shortly.`
               });
               const savedReply = await storage.createDirectMessage(replyData);
               wss.clients.forEach((client) => {
                 if (client.readyState === WebSocket.OPEN) {
                   client.send(JSON.stringify({
                     type: 'direct_message',
                     message: savedReply
                   }));
                 }
               });
             } catch (err) {
               console.error('Failed to generate auto-reply:', err);
             }
          }, 3000); // 3-second delay for a realistic feel
        }
        else if (message.type === 'chat_message') {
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

          // Broadcast AI message shell so client UI can stream into it
          ws.send(JSON.stringify({
            type: 'message',
            message: aiMessage,
          }));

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
