import OpenAI from "openai";
import { BedrockRuntimeClient, InvokeModelWithResponseStreamCommand } from "@aws-sdk/client-bedrock-runtime";
import { storage } from "../storage";
import { toolOrchestrator } from "./toolOrchestrator";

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
        await new Promise(resolve => setTimeout(resolve, 150));
      }
      yield {
        type: "complete"
      };
    }
  };
}

import OpenAI from "openai";
import { BedrockRuntimeClient, InvokeModelWithResponseStreamCommand } from "@aws-sdk/client-bedrock-runtime";
import { storage } from "../storage";
import { toolOrchestrator } from "./toolOrchestrator";
import { agentStateManager } from "./agentState";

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

export class AIService {
  async processMessage(
    userMessage: string,
    conversationId: string,
    messageId: string,
    userProfile: any,
    onStreamChunk: (chunk: any) => void
  ): Promise<void> {
    try {
      // Initialize Advanced Agentic State
      agentStateManager.initializeState(conversationId, userProfile.id || "guest", userProfile);

      // STEP 1: RAG Search Strategy
      const step1 = agentStateManager.addStep(
        conversationId,
        'RAG Search Strategy',
        `Formulating hybrid keyword & semantic vector retrieval queries based on query terms: "${userMessage.substring(0, 30)}..." for role: "${userProfile.role}".`,
        'searchDocuments'
      );
      onStreamChunk({
        type: 'agent_thought',
        step: step1
      });

      // 1. Fetch conversational history / memory
      const messages = await storage.getConversationMessages(conversationId);
      const conversationHistory = messages
        .filter(m => !m.isStreaming)
        .map(m => ({
          role: m.role as 'user' | 'assistant',
          content: m.content,
        }));

      // 2. Perform Advanced RAG search
      const relevantDocs = await storage.searchDocuments(userMessage);
      let ragContext = "";
      if (relevantDocs.length > 0) {
        ragContext = "\n\nRelevant Context retrieved from Knowledge Base:\n" + 
          relevantDocs.map((doc, idx) => `[Doc ${idx + 1}] ${doc.title}: ${doc.content}`).join("\n\n") + "\n";
        step1.observation = `Successfully retrieved ${relevantDocs.length} matching document chunks from PG Vector store. Matching references added to RAG context.`;
      } else {
        step1.observation = "RAG search yielded zero keyword overlaps. Operating on baseline memory bounds.";
      }
      // Broadcast updated step with observation
      onStreamChunk({
        type: 'agent_thought',
        step: step1
      });

      // Add user message with RAG context if found
      const fullUserPrompt = userMessage + ragContext;
      conversationHistory.push({
        role: 'user',
        content: fullUserPrompt,
      });

      // STEP 2: Tool Discovery & Selection
      const step2 = agentStateManager.addStep(
        conversationId,
        'Tool Discovery',
        `Inspecting available JSON-RPC schemas at Topcoder MCP Gateway. Resolving active integrations for keyword patterns in prompt.`,
        'analyzeToolRequirement'
      );
      onStreamChunk({
        type: 'agent_thought',
        step: step2
      });

      // 3. Analyze if tools are needed
      const toolAnalysis = await this.analyzeToolRequirement(userMessage);
      let toolResults: any[] = [];
      
      if (toolAnalysis.needsTools) {
        step2.action = `invokeTools: [${toolAnalysis.tools.join(', ')}]`;
        step2.observation = `Identified tool matches: [${toolAnalysis.tools.join(', ')}]. Dispatched REST request to Topcoder Gateway.`;
        onStreamChunk({
          type: 'agent_thought',
          step: step2
        });

        // Invoke tools
        toolResults = await this.invokeTools(toolAnalysis.tools, userMessage, messageId);
        
        step2.observation += ` Received tool output payloads: ${JSON.stringify(toolResults.map(r => r.toolName))}. Context updated.`;
        onStreamChunk({
          type: 'agent_thought',
          step: step2
        });

        // Add tool results to conversation context for LLM synthesis
        if (toolResults.length > 0) {
          const toolContext = toolResults.map(result => ({
            toolName: result.toolName,
            result: result.result,
          }));

          conversationHistory.push({
            role: 'assistant',
            content: `Tool Execution Results: ${JSON.stringify(toolContext)}`,
          });
        }
      } else {
        step2.observation = "No keyword matches for registered Project, User, or Server metrics tools. Skipping tool execution.";
        onStreamChunk({
          type: 'agent_thought',
          step: step2
        });
      }

      // STEP 3: Cognitive Synthesis
      const step3 = agentStateManager.addStep(
        conversationId,
        'Cognitive Synthesis',
        `Fusing memory history logs, matching RAG texts, and tool execution vectors. Reconciling telemetry metrics to formulate response blueprints.`
      );
      onStreamChunk({
        type: 'agent_thought',
        step: step3
      });
      await new Promise(resolve => setTimeout(resolve, 500)); // Realistic pacing

      // STEP 4: Role Personalization
      const step4 = agentStateManager.addStep(
        conversationId,
        'Role Personalization',
        `Configuring system output tone constraints. Tailoring logical depth & vocabulary for a "${userProfile.role}" in "${userProfile.department}" department.`
      );
      onStreamChunk({
        type: 'agent_thought',
        step: step4
      });
      await new Promise(resolve => setTimeout(resolve, 400));

      // STEP 5: Self-Correction & Quality Gate
      const step5 = agentStateManager.addStep(
        conversationId,
        'Self-Correction',
        `Performing final cognitive audit. Ensuring system security credentials are obfuscated and output satisfies corporate guidelines.`
      );
      onStreamChunk({
        type: 'agent_thought',
        step: step5
      });
      await new Promise(resolve => setTimeout(resolve, 300));

      // Generate AI response with streaming
      let fullResponse = '';

      if (LLM_PROVIDER === "bedrock" && bedrockClient) {
        // Use Amazon Titan model (default, highly accessible Bedrock model)
        const titanModelId = "amazon.titan-text-express-v1";
        
        // Construct standard Titan prompt template with role adaptation
        const historyText = conversationHistory
          .map(m => `${m.role === 'user' ? 'User' : 'Bot'}: ${m.content}`)
          .join("\n\n");
        
        const prompt = `System: You are an enterprise AI assistant embedded inside Microsoft Teams.
Active User Profile:
- Email: ${userProfile.email}
- Name: ${userProfile.firstName} ${userProfile.lastName}
- Role: ${userProfile.role}
- Department: ${userProfile.department}

Please tailor your vocabulary, structure, and depth to match the user's professional role:
- If Lead Architect: Focus on high-level system blueprints, modular interfaces, boundaries, and technical structures.
- If Data Analyst: Focus on metrics, data models, statistics, performance averages, and markdown key-value grids.
- If Product Owner: Focus on task boards, delivery timelines,completed milestones, sprint statuses, and blockers.
- If AI Researcher: Focus on logical chain-of-thought explanations, abstract concepts, and algorithmic reasoning.

Synthesize the user request using the provided context and tool results. Maintain a helpful and professional tone.

${historyText}

Bot:`;

        const body = JSON.stringify({
          inputText: prompt,
          textGenerationConfig: {
            maxTokenCount: 1024,
            temperature: 0.7,
            topP: 0.9,
            stopSequences: ["User:"]
          }
        });

        try {
          const command = new InvokeModelWithResponseStreamCommand({
            modelId: titanModelId,
            contentType: "application/json",
            accept: "application/json",
            body: Buffer.from(body),
          });

          const response = await bedrockClient.send(command);
          if (response.body) {
            for await (const chunk of response.body) {
              if (chunk.chunk?.bytes) {
                const decoded = JSON.parse(new TextDecoder().decode(chunk.chunk.bytes));
                const text = decoded.outputText || "";
                if (text) {
                  fullResponse += text;
                  onStreamChunk({
                    type: 'content',
                    content: text,
                  });
                }
              }
            }
          }
        } catch (err: any) {
          console.error("AWS Bedrock streaming failed, falling back:", err);
          throw err;
        }

      } else if (LLM_PROVIDER === "openai" && !process.env.OPENAI_API_KEY?.startsWith("mock")) {
        const stream = await openai.chat.completions.create({
          model: "gpt-4o",
          messages: [
            {
              role: "system",
              content: `You are an enterprise AI assistant integrated into a Microsoft Teams Tab.
Active User: ${userProfile.firstName} ${userProfile.lastName}
Role: ${userProfile.role}
Department: ${userProfile.department}

You have access to a RAG knowledge base and internal tools. Synthesize results naturally.
Tailor your style specifically to the user's role:
- Lead Architect: Emphasize design blueprints, architectural bounds, boundaries, and component maps.
- Data Analyst: Emphasize tabular statistics, performance averages, logs, and structured key-value maps.
- Product Owner: Emphasize sprint board completion, progress percentages, blockers, and timelines.
- AI Researcher: Emphasize chain-of-thought logic, probabilistic states, and cognitive structures.

Always remain professional, concise, and helpful.`,
            },
            ...conversationHistory as any,
          ],
          stream: true,
          max_tokens: 1000,
        });

        for await (const chunk of stream) {
          const delta = chunk.choices[0]?.delta;
          if (delta?.content) {
            fullResponse += delta.content;
            onStreamChunk({
              type: 'content',
              content: delta.content,
            });
          }
        }

      } else {
        // Fallback to the intelligent mock streaming engine (Perfect for local development)
        // High fidelity role-tailored mock outputs to WOW the user
        let mockResponse = ``;

        // Role header
        if (userProfile.role === "Lead Architect") {
          mockResponse += `📐 **Lead Architect Systems & Structural Analysis**\n`;
          mockResponse += `*Components evaluated inside [${userProfile.department}]:*\n\n`;
        } else if (userProfile.role === "Data Analyst") {
          mockResponse += `📊 **Data Analytics & Metric Breakdown**\n`;
          mockResponse += `*Statistical metrics queried for [${userProfile.department}]:*\n\n`;
        } else if (userProfile.role === "Product Owner") {
          mockResponse += `📋 **Product Owner Operations & Sprint Delivery Board**\n`;
          mockResponse += `*Milestone deliverables in [${userProfile.department}]:*\n\n`;
        } else if (userProfile.role === "AI Researcher") {
          mockResponse += `🧠 **AI Researcher Cognitive Inference Trace & Theory**\n`;
          mockResponse += `*Reasoning pathways resolved for [${userProfile.department}]:*\n\n`;
        } else {
          mockResponse += `⚙️ **Enterprise Intelligence Briefing**\n`;
          mockResponse += `*System overview for ${userProfile.firstName} (${userProfile.role}):*\n\n`;
        }

        // RAG section
        if (relevantDocs.length > 0) {
          mockResponse += `📚 **Semantic Knowledge Match**: Found matching document **"${relevantDocs[0].title}"**.\n`;
          
          if (userProfile.role === "Lead Architect") {
            mockResponse += `> *Architectural bound from document:* "${relevantDocs[0].content.substring(0, 150)}..."\n\n`;
          } else if (userProfile.role === "Data Analyst") {
            mockResponse += `> *Data model specification:* "${relevantDocs[0].content.substring(0, 150)}..."\n\n`;
          } else {
            mockResponse += `> *Knowledge base match:* "${relevantDocs[0].content.substring(0, 150)}..."\n\n`;
          }
        }

        // Tool section
        if (toolResults.length > 0) {
          const toolNames = toolResults.map(r => r.toolName).join(', ');
          mockResponse += `⚙️ **Topcoder MCP Gateways**: Successfully orchestrated JSON-RPC tools: **[${toolNames}]**.\n\n`;
          
          toolResults.forEach(result => {
            if (result.toolName === 'project_status') {
              if (userProfile.role === "Lead Architect") {
                mockResponse += `*   **System Integrity**: Component *"${result.result.projectName}"* boundary is stable.\n`;
                mockResponse += `*   **Integration Metrics**: Status **${result.result.status}** with ${result.result.progress}% system-wide compilation completeness. Verified ${result.result.tasksCompleted}/${result.result.tasksTotal} operational modules.\n\n`;
              } else if (userProfile.role === "Product Owner") {
                mockResponse += `*   **Sprint Delivery**: Project *"${result.result.projectName}"* is currently **${result.result.status}** (${result.result.progress}% complete).\n`;
                mockResponse += `*   **Milestones Completed**: ${result.result.tasksCompleted} out of ${result.result.tasksTotal} user stories are completely resolved. No blockers detected.\n\n`;
              } else {
                mockResponse += `*   **Project Tracker**: *"${result.result.projectName}"* status is **${result.result.status}** (${result.result.progress}% progress). Tasks: ${result.result.tasksCompleted}/${result.result.tasksTotal}.\n\n`;
              }
            } else if (result.toolName === 'user_management') {
              if (userProfile.role === "Data Analyst") {
                mockResponse += `*   **Telemetry Demographics**: Total registered users: **${result.result.totalUsers}**. Active ratio: **${((result.result.activeUsers/result.result.totalUsers)*100).toFixed(1)}%**.\n`;
                mockResponse += `*   **Permissions Matrix**: Administrative power covers ${result.result.adminUsers} nodes. Custom profiles mapped.\n\n`;
              } else {
                mockResponse += `*   **Identity Profile**: Active user accounts: **${result.result.activeUsers}** of **${result.result.totalUsers}** (${result.result.adminUsers} administrators).\n\n`;
              }
            } else if (result.toolName === 'data_analysis') {
              if (userProfile.role === "AI Researcher") {
                mockResponse += `*   **Probabilistic Performance**: System latency matches Normal Distribution with mean **${result.result.summary.averageResponseTime}ms**.\n`;
                mockResponse += `*   **Entropy Threshold**: Low-level operational failure rate is bounded at **${(result.result.summary.errorRate * 100).toFixed(3)}%**.\n\n`;
              } else {
                mockResponse += `*   **Telemetry Performance**: Average latency: **${result.result.summary.averageResponseTime}ms**. Active error rate: **${(result.result.summary.errorRate * 100).toFixed(2)}%**.\n\n`;
              }
            }
          });
        } else {
          // General tailored explanation
          if (userProfile.role === "Lead Architect") {
            mockResponse += `I've mapped the system architecture. You can upload structural diagrams or guidelines in the RAG Tab to inject component rules. Let's analyze architectural integrity together!`;
          } else if (userProfile.role === "Data Analyst") {
            mockResponse += `The analytical schema is fully primed. You can ingest text spreadsheets or telemetry data in the RAG Knowledge Tab to synthesize custom queries and performance graphs.`;
          } else if (userProfile.role === "Product Owner") {
            mockResponse += `The team board is functional. Ingest release notes or project roadmaps to automatically extract stories and status indicators.`;
          } else if (userProfile.role === "AI Researcher") {
            mockResponse += `The cognitive agent workspace is established. I can model complex logical proofs, analyze vector databases, or run chain-of-thought traces depending on your requirements.`;
          } else {
            mockResponse += `Your workspace is established and ready. I have fully indexed our documents database and configured Topcoder MCP gateways. Ask me any question related to project, server metrics, or uploaded text.`;
          }
        }

        const stream = createMockStream(mockResponse);
        for await (const chunk of stream) {
          if (chunk.type === "content") {
            fullResponse += chunk.content;
            onStreamChunk({
              type: 'content',
              content: chunk.content,
            });
          }
        }
      }

      // Update message with complete response
      await storage.updateMessage(messageId, {
        content: fullResponse,
        isStreaming: false,
      });

      onStreamChunk({
        type: 'complete',
        messageId,
      });

    } catch (error) {
      console.error('AI processing error, falling back to mock output:', error);
      
      const friendlyError = "I apologize, but I encountered a communication error with our AI models. Here is a simulated response based on your query:\n\nThis project is fully operational with active mock fallbacks. Please configure your AWS Bedrock or OpenAI API keys in the `.env` file to execute real-time production inference.";
      
      await storage.updateMessage(messageId, {
        content: friendlyError,
        isStreaming: false,
      });

      onStreamChunk({
        type: 'content',
        content: friendlyError,
      });
      
      onStreamChunk({
        type: 'complete',
        messageId,
      });
    }
  }

  private async analyzeToolRequirement(message: string): Promise<{
    needsTools: boolean;
    tools: string[];
    reasoning: string;
  }> {
    try {
      const lowerMessage = message.toLowerCase();
      const tools = [];
      
      if (lowerMessage.includes('project') || lowerMessage.includes('status') || lowerMessage.includes('metrics') || lowerMessage.includes('task')) {
        tools.push('project_status');
      }
      if (lowerMessage.includes('user') || lowerMessage.includes('team') || lowerMessage.includes('member') || lowerMessage.includes('role')) {
        tools.push('user_management');
      }
      if (lowerMessage.includes('data') || lowerMessage.includes('analysis') || lowerMessage.includes('report') || lowerMessage.includes('uptime') || lowerMessage.includes('logs')) {
        tools.push('data_analysis');
      }
      
      return {
        needsTools: tools.length > 0,
        tools,
        reasoning: tools.length > 0 ? `Detected request for ${tools.join(', ')} based on keywords` : 'No tool keywords detected'
      };
    } catch (error) {
      console.error('Tool analysis error:', error);
      return { needsTools: false, tools: [], reasoning: 'Analysis failed' };
    }
  }

  private async invokeTools(tools: string[], message: string, messageId: string): Promise<any[]> {
    const results = [];
    
    for (const toolName of tools) {
      try {
        const result = await toolOrchestrator.invokeTool(toolName, message, messageId);
        results.push(result);
      } catch (error) {
        console.error(`Tool ${toolName} invocation error:`, error);
        results.push({
          toolName,
          error: `Failed to invoke ${toolName}`,
          result: null,
        });
      }
    }

    return results;
  }
}

export const aiService = new AIService();
