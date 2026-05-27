import OpenAI from "openai";
import { BedrockRuntimeClient, InvokeModelWithResponseStreamCommand } from "@aws-sdk/client-bedrock-runtime";
import { storage } from "../storage";
import { toolOrchestrator } from "./toolOrchestrator";
import { agentStateManager } from "./agentState";
import { ragService } from "./ragService";

// Native implementation of LangGraph's StateGraph to bypass broken node_module exports
const END = "__end__";
const START = "__start__";

class StateGraph<T> {
  private nodes: Record<string, (state: Partial<T>) => Promise<Partial<T>>> = {};
  private edges: Record<string, string> = {};
  private entryPoint: string = START;

  constructor(private config: { channels: any }) {}

  addNode(name: string, func: (state: T) => Promise<Partial<T>>) {
    this.nodes[name] = func as any;
    return this;
  }

  addEdge(from: string, to: string) {
    this.edges[from] = to;
    return this;
  }

  setEntryPoint(name: string) {
    this.entryPoint = name;
    return this;
  }

  compile() {
    return {
      invoke: async (initialState: Partial<T>) => {
        let currentState: any = { ...initialState };
        let currentNode = this.entryPoint;

        while (currentNode !== END) {
          if (!this.nodes[currentNode]) {
            throw new Error(`Node ${currentNode} not found`);
          }
          
          // Execute node
          const updates = await this.nodes[currentNode](currentState);
          
          // Channel reducers (simple merge for this usecase)
          currentState = { ...currentState, ...updates };

          // Traverse edge
          currentNode = this.edges[currentNode] || END;
        }

        return currentState as T;
      }
    };
  }
}

// Load LLM Provider config
const LLM_PROVIDER = process.env.LLM_PROVIDER || "mock"; // options: bedrock, openai, mock

// Initialize OpenAI client if using it
const openai = new OpenAI({ 
  apiKey: process.env.OPENAI_API_KEY || "mock_key_for_demo"
});

// Initialize AWS Bedrock client if using it
let bedrockClient: BedrockRuntimeClient | null = null;
if (LLM_PROVIDER === "bedrock") {
  try {
    bedrockClient = new BedrockRuntimeClient({
      region: process.env.AWS_REGION || "us-east-1",
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID || "mock",
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || "mock",
      }
    });
  } catch (error) {
    console.error("Failed to initialize AWS Bedrock client:", error);
  }
}

// Helper to create a simulation stream for mock mode
function createMockStream(text: string) {
  const words = text.split(' ');
  let index = 0;
  
  return {
    async *[Symbol.asyncIterator]() {
      while (index < words.length) {
        const chunk = words.slice(index, index + 3).join(' ') + ' ';
        index += 3;
        yield {
          type: "content",
          content: chunk
        };
        await new Promise(resolve => setTimeout(resolve, 60));
      }
      yield {
        type: "complete"
      };
    }
  };
}

// Define the LangGraph State
interface AgentState {
  userMessage: string;
  conversationId: string;
  messageId: string;
  userProfile: any;
  onStreamChunk: (chunk: any) => void;
  ragContext: string;
  toolResults: any[];
  conversationHistory: any[];
  finalResponse: string;
}

export class AIService {
  private graph;

  constructor() {
    this.graph = this.buildGraph();
  }

  private buildGraph() {
    const graphBuilder = new StateGraph<AgentState>({
      channels: {
        userMessage: { value: (x, y) => y ?? x, default: () => "" },
        conversationId: { value: (x, y) => y ?? x, default: () => "" },
        messageId: { value: (x, y) => y ?? x, default: () => "" },
        userProfile: { value: (x, y) => y ?? x, default: () => ({}) },
        onStreamChunk: { value: (x, y) => y ?? x, default: () => () => {} },
        ragContext: { value: (x, y) => y ?? x, default: () => "" },
        toolResults: { value: (x, y) => y ?? x, default: () => [] },
        conversationHistory: { value: (x, y) => y ?? x, default: () => [] },
        finalResponse: { value: (x, y) => y ?? x, default: () => "" },
      }
    });

    graphBuilder.addNode("retrieve_context", async (state) => {
      const step1 = agentStateManager.addStep(
        state.conversationId,
        'RAG Vector Search',
        `Querying LangChain MemoryVectorStore for: "${state.userMessage.substring(0, 30)}..."`,
        'searchDocuments'
      );
      state.onStreamChunk({ type: 'agent_thought', step: step1 });

      const relevantDocs = await ragService.searchDocuments(state.userMessage);
      
      let ragContext = "";
      if (relevantDocs.length > 0) {
        ragContext = "\n\nRelevant Context retrieved from Vector Knowledge Base:\n" + 
          relevantDocs.map((doc: any, idx: number) => `[Doc ${idx + 1}] ${doc.title}: ${doc.content}`).join("\n\n") + "\n";
        step1.observation = `Retrieved ${relevantDocs.length} matching semantic chunks.`;
      } else {
        step1.observation = "Vector search yielded no close matches.";
      }
      state.onStreamChunk({ type: 'agent_thought', step: step1 });
      
      return { ragContext };
    });

    graphBuilder.addNode("discover_tools", async (state) => {
      const step2 = agentStateManager.addStep(
        state.conversationId,
        'Tool Discovery',
        `Analyzing intent for Topcoder MCP integrations.`,
        'analyzeToolRequirement'
      );
      state.onStreamChunk({ type: 'agent_thought', step: step2 });

      const toolAnalysis = await this.analyzeToolRequirement(state.userMessage);
      let toolResults: any[] = [];
      
      if (toolAnalysis.needsTools) {
        step2.action = `invokeTools: [${toolAnalysis.tools.join(', ')}]`;
        step2.observation = `Identified tools: [${toolAnalysis.tools.join(', ')}]. Dispatched REST request.`;
        state.onStreamChunk({ type: 'agent_thought', step: step2 });

        toolResults = await this.invokeTools(toolAnalysis.tools, state.userMessage, state.messageId);
        
        step2.observation += ` Received tool output payloads.`;
        state.onStreamChunk({ type: 'agent_thought', step: step2 });
      } else {
        step2.observation = "No keyword matches for registered tools.";
        state.onStreamChunk({ type: 'agent_thought', step: step2 });
      }

      return { toolResults };
    });

    graphBuilder.addNode("synthesize", async (state) => {
      const step3 = agentStateManager.addStep(
        state.conversationId,
        'Cognitive Synthesis',
        `Fusing memory history logs, RAG vector texts, and tool execution vectors via LangGraph.`
      );
      state.onStreamChunk({ type: 'agent_thought', step: step3 });

      const fullUserPrompt = state.userMessage + state.ragContext;
      const conversationHistory = [...state.conversationHistory];
      
      conversationHistory.push({
        role: 'user',
        content: fullUserPrompt,
      });

      if (state.toolResults.length > 0) {
        conversationHistory.push({
          role: 'assistant',
          content: `Tool Execution Results: ${JSON.stringify(state.toolResults)}`,
        });
      }

      let fullResponse = '';

      try {
        if (LLM_PROVIDER === "bedrock" && bedrockClient) {
          fullResponse = await this.streamBedrock(conversationHistory, state.userProfile, state.onStreamChunk);
        } else if (LLM_PROVIDER === "openai" && !process.env.OPENAI_API_KEY?.startsWith("mock")) {
          fullResponse = await this.streamOpenAI(conversationHistory, state.userProfile, state.onStreamChunk);
        } else {
          fullResponse = await this.streamMock(state.userProfile, state.ragContext, state.toolResults, state.onStreamChunk);
        }
      } catch (error) {
        console.error('AI streaming error:', error);
        fullResponse = "I apologize, but I encountered an error synthesizing the response. Please check the logs.";
        state.onStreamChunk({ type: 'content', content: fullResponse });
      }

      state.onStreamChunk({ type: 'complete', messageId: state.messageId });
      
      return { finalResponse: fullResponse };
    });

    graphBuilder.addEdge("retrieve_context", "discover_tools");
    graphBuilder.addEdge("discover_tools", "synthesize");
    graphBuilder.addEdge("synthesize", END);

    graphBuilder.setEntryPoint("retrieve_context");

    return graphBuilder.compile();
  }

  async processMessage(
    userMessage: string,
    conversationId: string,
    messageId: string,
    userProfile: any,
    onStreamChunk: (chunk: any) => void
  ): Promise<void> {
    try {
      agentStateManager.initializeState(conversationId, userProfile.id || "guest", userProfile);

      const messages = await storage.getConversationMessages(conversationId);
      const conversationHistory = messages
        .filter(m => !m.isStreaming)
        .map(m => ({
          role: m.role as 'user' | 'assistant',
          content: m.content,
        }));

      const initialState: Partial<AgentState> = {
        userMessage,
        conversationId,
        messageId,
        userProfile,
        onStreamChunk,
        conversationHistory,
        ragContext: "",
        toolResults: [],
        finalResponse: ""
      };

      const finalState = await this.graph.invoke(initialState);

      await storage.updateMessage(messageId, {
        content: finalState.finalResponse,
        isStreaming: false,
      });

    } catch (error) {
      console.error('AI graph execution error:', error);
      
      const friendlyError = "I apologize, but I encountered an error during LangGraph execution. Please check logs.";
      
      await storage.updateMessage(messageId, {
        content: friendlyError,
        isStreaming: false,
      });

      onStreamChunk({ type: 'content', content: friendlyError });
      onStreamChunk({ type: 'complete', messageId });
    }
  }

  private async streamBedrock(history: any[], userProfile: any, onStreamChunk: (chunk: any) => void): Promise<string> {
    let fullResponse = "";
    const titanModelId = "amazon.titan-text-express-v1";
    const historyText = history.map(m => `${m.role === 'user' ? 'User' : 'Bot'}: ${m.content}`).join("\n\n");
    
    const prompt = `System: You are an advanced AI assistant embedded inside Microsoft Teams using LangGraph workflows.
Active User Profile: ${userProfile.firstName} ${userProfile.lastName} (${userProfile.role})

${historyText}
Bot:`;

    const body = JSON.stringify({
      inputText: prompt,
      textGenerationConfig: { maxTokenCount: 1024, temperature: 0.7, stopSequences: ["User:"] }
    });

    const command = new InvokeModelWithResponseStreamCommand({
      modelId: titanModelId,
      contentType: "application/json",
      accept: "application/json",
      body: Buffer.from(body),
    });

    const response = await bedrockClient!.send(command);
    if (response.body) {
      for await (const chunk of response.body) {
        if (chunk.chunk?.bytes) {
          const decoded = JSON.parse(new TextDecoder().decode(chunk.chunk.bytes));
          const text = decoded.outputText || "";
          if (text) {
            fullResponse += text;
            onStreamChunk({ type: 'content', content: text });
          }
        }
      }
    }
    return fullResponse;
  }

  private async streamOpenAI(history: any[], userProfile: any, onStreamChunk: (chunk: any) => void): Promise<string> {
    let fullResponse = "";
    const stream = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: `You are an enterprise AI assistant integrated into a Microsoft Teams Tab utilizing a LangGraph workflow.
Active User: ${userProfile.firstName} ${userProfile.lastName} (${userProfile.role})`,
        },
        ...history as any,
      ],
      stream: true,
      max_tokens: 1000,
    });

    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta;
      if (delta?.content) {
        fullResponse += delta.content;
        onStreamChunk({ type: 'content', content: delta.content });
      }
    }
    return fullResponse;
  }

  private async streamMock(userProfile: any, ragContext: string, toolResults: any[], onStreamChunk: (chunk: any) => void): Promise<string> {
    let mockResponse = ``;
    
    if (ragContext || toolResults.length > 0) {
      mockResponse += `🧠 **LangGraph Agent Workflow Executed**\n`;
      mockResponse += `*System overview for ${userProfile.firstName} (${userProfile.role}):*\n\n`;
    }

    if (ragContext) {
      mockResponse += `📚 **Vector Knowledge Match (True RAG)**: Successfully retrieved context from semantic search.\n\n`;
      mockResponse += `**Synthesized Answer based on your Documents:**\n`;
      mockResponse += `I found the following relevant information in the knowledge base:\n`;
      mockResponse += `${ragContext.trim()}\n\n`;
    }

    if (toolResults.length > 0) {
      const toolNames = toolResults.map(r => r.toolName).join(', ');
      mockResponse += `⚙️ **Agent Tools Executed**: Successfully orchestrated JSON-RPC tools: **[${toolNames}]**.\n\n`;
      mockResponse += `**Tool Execution Results:**\n`;
      mockResponse += "```json\n" + JSON.stringify(toolResults, null, 2) + "\n```\n\n";
    } 

    if (!ragContext && toolResults.length === 0) {
      mockResponse += `Your LangGraph workflow is fully operational. Ask me questions, upload RAG documents, or trigger tools!`;
    }

    let fullResponse = "";
    const stream = createMockStream(mockResponse);
    for await (const chunk of stream) {
      if (chunk.type === "content") {
        fullResponse += chunk.content;
        onStreamChunk({ type: 'content', content: chunk.content });
      }
    }
    return fullResponse;
  }

  private async analyzeToolRequirement(message: string): Promise<{
    needsTools: boolean;
    tools: string[];
  }> {
    const lowerMessage = message.toLowerCase();
    const tools = [];
    if (lowerMessage.includes('project') || lowerMessage.includes('status')) tools.push('project_status');
    if (lowerMessage.includes('user') || lowerMessage.includes('team')) tools.push('user_management');
    if (lowerMessage.includes('data') || lowerMessage.includes('analysis')) tools.push('data_analysis');
    
    return { needsTools: tools.length > 0, tools };
  }

  private async invokeTools(tools: string[], message: string, messageId: string): Promise<any[]> {
    const results = [];
    for (const toolName of tools) {
      try {
        const result = await toolOrchestrator.invokeTool(toolName, message, messageId);
        results.push(result);
      } catch (error) {
        results.push({ toolName, error: `Failed to invoke ${toolName}`, result: null });
      }
    }
    return results;
  }
}

export const aiService = new AIService();
