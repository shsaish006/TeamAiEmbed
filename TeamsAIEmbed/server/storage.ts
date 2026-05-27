import {
  users,
  conversations,
  messages,
  toolInvocations,
  documents,
  type User,
  type UpsertUser,
  type Conversation,
  type InsertConversation,
  type Message,
  type InsertMessage,
  type ToolInvocation,
  type InsertToolInvocation,
  type Document,
  type InsertDocument,
  directMessages,
  type DirectMessage,
  type InsertDirectMessage,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, or, ilike } from "drizzle-orm";
import { nanoid } from "nanoid";

export interface IStorage {
  // User operations
  getUser(id: string): Promise<User | undefined>;
  getAllUsers(): Promise<User[]>;
  upsertUser(user: UpsertUser): Promise<User>;
  
  // Conversation operations
  getUserConversations(userId: string): Promise<Conversation[]>;
  getConversation(id: string): Promise<Conversation | undefined>;
  createConversation(conversation: InsertConversation): Promise<Conversation>;
  updateConversationTitle(id: string, title: string): Promise<void>;
  
  // Message operations
  getConversationMessages(conversationId: string): Promise<Message[]>;
  createMessage(message: InsertMessage): Promise<Message>;
  updateMessage(id: string, updates: Partial<Message>): Promise<void>;
  
  // Tool invocation operations
  createToolInvocation(invocation: InsertToolInvocation): Promise<ToolInvocation>;
  updateToolInvocation(id: string, updates: Partial<ToolInvocation>): Promise<void>;
  
  // Search operations
  searchConversations(userId: string, query: string): Promise<Conversation[]>;

  // RAG document operations
  createDocument(document: InsertDocument): Promise<Document>;
  searchDocuments(query: string): Promise<Document[]>;
  getAllDocuments(): Promise<Document[]>;

  // Direct Message operations
  getDirectMessages(user1Id: string, user2Id: string): Promise<DirectMessage[]>;
  createDirectMessage(message: InsertDirectMessage): Promise<DirectMessage>;
}

// ------------------------------------------------------------------------------
// IN-MEMORY STORAGE FALLBACK (Ensures 100% robust running in any environment)
// ------------------------------------------------------------------------------
export class MemStorage implements IStorage {
  private usersMap = new Map<string, User>();
  private conversationsMap = new Map<string, Conversation>();
  private messagesMap = new Map<string, Message>();
  private toolInvocationsMap = new Map<string, ToolInvocation>();
  private documentsMap = new Map<string, Document>();
  private directMessagesMap = new Map<string, DirectMessage>();

  async getUser(id: string): Promise<User | undefined> {
    return this.usersMap.get(id);
  }

  async getAllUsers(): Promise<User[]> {
    return Array.from(this.usersMap.values());
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const existing = Array.from(this.usersMap.values()).find(u => u.email === userData.email);
    if (existing) {
      existing.firstName = userData.firstName || existing.firstName;
      existing.lastName = userData.lastName || existing.lastName;
      existing.role = userData.role || existing.role;
      existing.department = userData.department || existing.department;
      existing.profileImageUrl = userData.profileImageUrl || existing.profileImageUrl;
      existing.updatedAt = new Date();
      return existing;
    }

    const newUser: User = {
      id: userData.id || nanoid(),
      email: userData.email || null,
      firstName: userData.firstName || null,
      lastName: userData.lastName || null,
      role: userData.role || "Standard Staff",
      department: userData.department || "Operations",
      profileImageUrl: userData.profileImageUrl || null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.usersMap.set(newUser.id, newUser);
    return newUser;
  }

  async getUserConversations(userId: string): Promise<Conversation[]> {
    return Array.from(this.conversationsMap.values())
      .filter(c => c.userId === userId)
      .sort((a, b) => b.updatedAt!.getTime() - a.updatedAt!.getTime());
  }

  async getConversation(id: string): Promise<Conversation | undefined> {
    return this.conversationsMap.get(id);
  }

  async createConversation(conversation: InsertConversation): Promise<Conversation> {
    const newConv: Conversation = {
      id: nanoid(),
      userId: conversation.userId,
      title: conversation.title,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.conversationsMap.set(newConv.id, newConv);
    return newConv;
  }

  async updateConversationTitle(id: string, title: string): Promise<void> {
    const conv = this.conversationsMap.get(id);
    if (conv) {
      conv.title = title;
      conv.updatedAt = new Date();
    }
  }

  async getConversationMessages(conversationId: string): Promise<Message[]> {
    return Array.from(this.messagesMap.values())
      .filter(m => m.conversationId === conversationId)
      .sort((a, b) => a.createdAt!.getTime() - b.createdAt!.getTime());
  }

  async createMessage(message: InsertMessage): Promise<Message> {
    const newMsg: Message = {
      id: nanoid(),
      conversationId: message.conversationId,
      role: message.role,
      content: message.content,
      toolName: message.toolName || null,
      toolResult: message.toolResult || null,
      isStreaming: message.isStreaming ?? false,
      createdAt: new Date(),
    };
    this.messagesMap.set(newMsg.id, newMsg);
    return newMsg;
  }

  async updateMessage(id: string, updates: Partial<Message>): Promise<void> {
    const msg = this.messagesMap.get(id);
    if (msg) {
      Object.assign(msg, updates);
    }
  }

  async createToolInvocation(invocation: InsertToolInvocation): Promise<ToolInvocation> {
    const newInv: ToolInvocation = {
      id: nanoid(),
      messageId: invocation.messageId,
      toolName: invocation.toolName,
      parameters: invocation.parameters || null,
      result: invocation.result || null,
      status: invocation.status,
      errorMessage: invocation.errorMessage || null,
      createdAt: new Date(),
    };
    this.toolInvocationsMap.set(newInv.id, newInv);
    return newInv;
  }

  async updateToolInvocation(id: string, updates: Partial<ToolInvocation>): Promise<void> {
    const inv = this.toolInvocationsMap.get(id);
    if (inv) {
      Object.assign(inv, updates);
    }
  }

  async searchConversations(userId: string, query: string): Promise<Conversation[]> {
    return Array.from(this.conversationsMap.values())
      .filter(c => c.userId === userId && c.title.toLowerCase().includes(query.toLowerCase()))
      .sort((a, b) => b.updatedAt!.getTime() - a.updatedAt!.getTime());
  }

  async createDocument(documentData: InsertDocument): Promise<Document> {
    const newDoc: Document = {
      id: nanoid(),
      title: documentData.title,
      content: documentData.content,
      metadata: documentData.metadata || {},
      createdAt: new Date(),
    };
    this.documentsMap.set(newDoc.id, newDoc);
    return newDoc;
  }

  async searchDocuments(query: string): Promise<Document[]> {
    return Array.from(this.documentsMap.values())
      .filter(d => d.title.toLowerCase().includes(query.toLowerCase()) || d.content.toLowerCase().includes(query.toLowerCase()))
      .sort((a, b) => b.createdAt!.getTime() - a.createdAt!.getTime());
  }

  async getAllDocuments(): Promise<Document[]> {
    return Array.from(this.documentsMap.values())
      .sort((a, b) => b.createdAt!.getTime() - a.createdAt!.getTime());
  }

  async getDirectMessages(user1Id: string, user2Id: string): Promise<DirectMessage[]> {
    return Array.from(this.directMessagesMap.values())
      .filter(m => (m.senderId === user1Id && m.receiverId === user2Id) || (m.senderId === user2Id && m.receiverId === user1Id))
      .sort((a, b) => a.createdAt!.getTime() - b.createdAt!.getTime());
  }

  async createDirectMessage(message: InsertDirectMessage): Promise<DirectMessage> {
    const newMsg: DirectMessage = {
      id: nanoid(),
      senderId: message.senderId,
      receiverId: message.receiverId,
      content: message.content,
      createdAt: new Date(),
    };
    this.directMessagesMap.set(newMsg.id, newMsg);
    return newMsg;
  }
}

// ------------------------------------------------------------------------------
// DATABASE STORAGE
// ------------------------------------------------------------------------------
export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getAllUsers(): Promise<User[]> {
    return await db.select().from(users);
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.email,
        set: {
          firstName: userData.firstName,
          lastName: userData.lastName,
          role: userData.role,
          department: userData.department,
          profileImageUrl: userData.profileImageUrl,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  async getUserConversations(userId: string): Promise<Conversation[]> {
    return await db
      .select()
      .from(conversations)
      .where(eq(conversations.userId, userId))
      .orderBy(desc(conversations.updatedAt));
  }

  async getConversation(id: string): Promise<Conversation | undefined> {
    const [conversation] = await db
      .select()
      .from(conversations)
      .where(eq(conversations.id, id));
    return conversation;
  }

  async createConversation(conversation: InsertConversation): Promise<Conversation> {
    const [newConversation] = await db
      .insert(conversations)
      .values(conversation)
      .returning();
    return newConversation;
  }

  async updateConversationTitle(id: string, title: string): Promise<void> {
    await db
      .update(conversations)
      .set({ title, updatedAt: new Date() })
      .where(eq(conversations.id, id));
  }

  async getConversationMessages(conversationId: string): Promise<Message[]> {
    return await db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, conversationId))
      .orderBy(messages.createdAt);
  }

  async createMessage(message: InsertMessage): Promise<Message> {
    const [newMessage] = await db
      .insert(messages)
      .values(message)
      .returning();
    return newMessage;
  }

  async updateMessage(id: string, updates: Partial<Message>): Promise<void> {
    await db
      .update(messages)
      .set(updates)
      .where(eq(messages.id, id));
  }

  async createToolInvocation(invocation: InsertToolInvocation): Promise<ToolInvocation> {
    const [newInvocation] = await db
      .insert(toolInvocations)
      .values(invocation)
      .returning();
    return newInvocation;
  }

  async updateToolInvocation(id: string, updates: Partial<ToolInvocation>): Promise<void> {
    await db
      .update(toolInvocations)
      .set(updates)
      .where(eq(toolInvocations.id, id));
  }

  async searchConversations(userId: string, query: string): Promise<Conversation[]> {
    return await db
      .select()
      .from(conversations)
      .where(
        and(
          eq(conversations.userId, userId),
          ilike(conversations.title, `%${query}%`)
        )
      )
      .orderBy(desc(conversations.updatedAt));
  }

  async createDocument(documentData: InsertDocument): Promise<Document> {
    const [newDoc] = await db
      .insert(documents)
      .values(documentData)
      .returning();
    return newDoc;
  }

  async searchDocuments(query: string): Promise<Document[]> {
    return await db
      .select()
      .from(documents)
      .where(
        or(
          ilike(documents.title, `%${query}%`),
          ilike(documents.content, `%${query}%`)
        )
      )
      .orderBy(desc(documents.createdAt));
  }

  async getAllDocuments(): Promise<Document[]> {
    return await db.select().from(documents).orderBy(desc(documents.createdAt));
  }

  async getDirectMessages(user1Id: string, user2Id: string): Promise<DirectMessage[]> {
    return await db
      .select()
      .from(directMessages)
      .where(
        or(
          and(eq(directMessages.senderId, user1Id), eq(directMessages.receiverId, user2Id)),
          and(eq(directMessages.senderId, user2Id), eq(directMessages.receiverId, user1Id))
        )
      )
      .orderBy(directMessages.createdAt);
  }

  async createDirectMessage(message: InsertDirectMessage): Promise<DirectMessage> {
    const [newMessage] = await db
      .insert(directMessages)
      .values(message)
      .returning();
    return newMessage;
  }
}

// ------------------------------------------------------------------------------
// DUAL-MODE STORAGE INJECTOR (Graceful Connection Resilience Fallback)
// ------------------------------------------------------------------------------
export class ResilientStorage implements IStorage {
  private primary: IStorage;
  private fallback: IStorage;
  private useFallback: boolean = false;

  constructor() {
    this.primary = new DatabaseStorage();
    this.fallback = new MemStorage();
    
    // Check if local env has a dummy URL or database is unreachable
    const isMockUrl = !process.env.DATABASE_URL || 
                      process.env.DATABASE_URL.includes("localhost") || 
                      process.env.DATABASE_URL.includes("postgres:postgres");
                      
    if (isMockUrl) {
      console.log("⚠️ ResilientStorage: Detected local or unprovisioned database credentials. Pre-emptively activated in-memory Storage fallback.");
      this.useFallback = true;
    }
  }

  private async execute<T>(operation: (store: IStorage) => Promise<T>): Promise<T> {
    if (this.useFallback) {
      return await operation(this.fallback);
    }

    try {
      return await operation(this.primary);
    } catch (err: any) {
      console.warn("⚠️ ResilientStorage: Database connection failed. Gracefully falling back to in-memory transaction. Error details:", err.message || err);
      this.useFallback = true;
      return await operation(this.fallback);
    }
  }

  async getUser(id: string): Promise<User | undefined> {
    return await this.execute(s => s.getUser(id));
  }

  async getAllUsers(): Promise<User[]> {
    return await this.execute(s => s.getAllUsers());
  }

  async upsertUser(user: UpsertUser): Promise<User> {
    return await this.execute(s => s.upsertUser(user));
  }

  async getUserConversations(userId: string): Promise<Conversation[]> {
    return await this.execute(s => s.getUserConversations(userId));
  }

  async getConversation(id: string): Promise<Conversation | undefined> {
    return await this.execute(s => s.getConversation(id));
  }

  async createConversation(conversation: InsertConversation): Promise<Conversation> {
    return await this.execute(s => s.createConversation(conversation));
  }

  async updateConversationTitle(id: string, title: string): Promise<void> {
    return await this.execute(s => s.updateConversationTitle(id, title));
  }

  async getConversationMessages(conversationId: string): Promise<Message[]> {
    return await this.execute(s => s.getConversationMessages(conversationId));
  }

  async createMessage(message: InsertMessage): Promise<Message> {
    return await this.execute(s => s.createMessage(message));
  }

  async updateMessage(id: string, updates: Partial<Message>): Promise<void> {
    return await this.execute(s => s.updateMessage(id, updates));
  }

  async createToolInvocation(invocation: InsertToolInvocation): Promise<ToolInvocation> {
    return await this.execute(s => s.createToolInvocation(invocation));
  }

  async updateToolInvocation(id: string, updates: Partial<ToolInvocation>): Promise<void> {
    return await this.execute(s => s.updateToolInvocation(id, updates));
  }

  async searchConversations(userId: string, query: string): Promise<Conversation[]> {
    return await this.execute(s => s.searchConversations(userId, query));
  }

  async createDocument(document: InsertDocument): Promise<Document> {
    return await this.execute(s => s.createDocument(document));
  }

  async searchDocuments(query: string): Promise<Document[]> {
    return await this.execute(s => s.searchDocuments(query));
  }

  async getAllDocuments(): Promise<Document[]> {
    return await this.execute(s => s.getAllDocuments());
  }

  async getDirectMessages(user1Id: string, user2Id: string): Promise<DirectMessage[]> {
    return await this.execute(s => s.getDirectMessages(user1Id, user2Id));
  }

  async createDirectMessage(message: InsertDirectMessage): Promise<DirectMessage> {
    return await this.execute(s => s.createDirectMessage(message));
  }
}

export const storage = new ResilientStorage();
