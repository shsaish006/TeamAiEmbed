# 🤖 Enterprise AI Assistant — Microsoft Teams Tab

> **A production-ready, full-stack agentic AI assistant** embedded in Microsoft Teams, powered by AWS Bedrock, LangChain, Topcoder MCP Gateway, Hybrid RAG, and real-time WebSocket thought-streaming — with stunning Outlook-inspired dark glassmorphism UI.

[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-blue?logo=typescript)](https://www.typescriptlang.org/)
[![Python](https://img.shields.io/badge/Python-3.11-green?logo=python)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.110-teal?logo=fastapi)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-18-blue?logo=react)](https://react.dev/)
[![AWS Bedrock](https://img.shields.io/badge/AWS_Bedrock-Amazon_Titan-orange?logo=amazonaws)](https://aws.amazon.com/bedrock/)
[![License](https://img.shields.io/badge/License-MIT-yellow)](LICENSE)

---

## 📑 Table of Contents

1. [Project Overview](#-project-overview)
2. [System Architecture](#-system-architecture)
3. [Component Deep-Dive](#-component-deep-dive)
4. [Database Schema & ERD](#-database-schema--erd)
5. [Agentic State Manager & Thought Streaming](#-agentic-state-manager--thought-streaming)
6. [Authentication — SSO & Passwordless Login](#-authentication--sso--passwordless-login)
7. [RAG (Retrieval-Augmented Generation) Pipeline](#-retrieval-augmented-generation-pipeline)
8. [Topcoder MCP Gateway Tool Orchestration](#-topcoder-mcp-gateway-tool-orchestration)
9. [Role-Based AI Personalization](#-role-based-ai-personalization)
10. [Entra ID (Azure AD) Configuration](#-entra-id-azure-ad-configuration)
11. [AWS IAM & Bedrock Configuration](#-aws-iam--bedrock-configuration)
12. [Environment Variables Reference](#-environment-variables-reference)
13. [Quick Start & Local Development](#-quick-start--local-development)
14. [Production Deployment](#-production-deployment)
15. [Frontend Component Tree](#-frontend-component-tree)
16. [Backend File Structure](#-backend-file-structure)
17. [API Endpoints Reference](#-api-endpoints-reference)
18. [WebSocket Protocol](#-websocket-protocol)
19. [Teams App Manifest Setup](#-teams-app-manifest-setup)
20. [User Guide](#-user-guide)

---

## 🚀 Project Overview

The **Enterprise AI Assistant** is a Microsoft Teams Tab application that delivers a next-generation conversational AI agent capable of:

- **Passwordless Custom Registration** — anybody can login by filling in their professional profile (email, name, role, department)
- **Microsoft Entra ID SSO** — automatic token injection when running inside Microsoft Teams
- **Advanced RAG** — upload documents to a knowledge base and have the AI cite them in answers
- **Agentic Thought Streaming** — watch the AI think step-by-step (RAG Search → Tool Discovery → Synthesis → Self-Correction) in real-time
- **Topcoder MCP Gateway** — pluggable JSON-RPC tools (Project Status, User Management, Data Analysis)
- **Role-Adaptive Responses** — the AI tailors vocabulary, depth, and structure to the user's professional role
- **Dual Backend** — TypeScript/Express (primary) + Python/FastAPI (parallel, portable)

---

## 🏗 System Architecture

### High-Level Architecture Diagram

```mermaid
graph TD
    subgraph "User Layer"
        U[👤 Teams / Web User]
    end

    subgraph "Microsoft Teams Platform"
        TEAMS_CLIENT[Teams Desktop / Mobile Client]
        TEAMS_SDK[Teams JS SDK v2.x]
        ENTRA[Microsoft Entra ID<br/>Azure AD]
    end

    subgraph "React Frontend  ─  Vite + Tailwind CSS"
        LANDING[Landing.tsx<br/>Glassmorphism Login Form]
        HOME[Home.tsx<br/>Main App Shell]
        CHAT_UI[ChatInterface.tsx<br/>Streaming Chat + Thought Accordion]
        SIDEBAR[ChatHistorySidebar.tsx<br/>Conversation History]
        HEADER[Header.tsx<br/>User Role/Dept Badges]
        HOOKS[Hooks Layer<br/>useAuth • useTeams • useWebSocket]
    end

    subgraph "TypeScript/Express Backend  ─  Port 5000"
        ROUTES[routes.ts<br/>REST + WebSocket Router]
        SESSION_AUTH[replitAuth.ts<br/>Session Manager]
        TEAMS_MW[teamsAuth.ts<br/>SSO Middleware]
        STORAGE[ResilientStorage<br/>DB → MemStorage fallback]
        AI_SVC[aiService.ts<br/>Modular LLM Orchestrator]
        AGENT_SM[agentState.ts<br/>Step-by-Step State Manager]
        TOOL_ORCH[toolOrchestrator.ts<br/>MCP Gateway Client]
    end

    subgraph "Python/FastAPI Backend  ─  Port 8000"
        PY_MAIN[main.py<br/>FastAPI Router + WebSocket]
        PY_AUTH[auth.py<br/>SSO + Session Validation]
        PY_AI[ai_service.py<br/>Python LLM Orchestrator]
        PY_AGENT[agent_state.py<br/>Python Agentic State]
        PY_TOOL[tool_orchestrator.py<br/>Python MCP Client]
        PY_DB[database.py<br/>SQLAlchemy Models]
    end

    subgraph "External Services"
        BEDROCK[AWS Bedrock<br/>Amazon Titan / Claude]
        OPENAI[OpenAI GPT-4o<br/>Fallback LLM]
        MCP[Topcoder MCP Gateway<br/>JSON-RPC Tool Hub]
        POSTGRES[PostgreSQL / Neon<br/>Cloud Database]
    end

    U --> TEAMS_CLIENT
    TEAMS_CLIENT --> TEAMS_SDK
    TEAMS_SDK --> ENTRA
    ENTRA -->|JWT Bearer Token| TEAMS_SDK
    TEAMS_SDK --> HOOKS

    LANDING -->|POST /api/login<br/>Custom Profile| ROUTES
    HOME --> CHAT_UI
    HOME --> SIDEBAR
    HOME --> HEADER
    CHAT_UI --> HOOKS
    HOOKS -->|REST + WS| ROUTES

    ROUTES --> SESSION_AUTH
    ROUTES --> TEAMS_MW
    TEAMS_MW --> ENTRA
    ROUTES --> AI_SVC
    AI_SVC --> AGENT_SM
    AI_SVC --> TOOL_ORCH
    AI_SVC --> BEDROCK
    AI_SVC --> OPENAI
    TOOL_ORCH --> MCP
    STORAGE --> POSTGRES

    PY_MAIN --> PY_AUTH
    PY_MAIN --> PY_AI
    PY_AI --> PY_AGENT
    PY_AI --> PY_TOOL
    PY_AI --> BEDROCK
    PY_TOOL --> MCP
    PY_DB --> POSTGRES
```

---

### Full Request Lifecycle Sequence

```mermaid
sequenceDiagram
    autonumber
    actor User as 👤 User (Teams / Browser)
    participant FE as React Frontend
    participant WS as WebSocket /ws
    participant BE as Express Backend
    participant ASM as AgentStateManager
    participant RAG as RAG Engine
    participant TOOL as Tool Orchestrator
    participant MCP as Topcoder MCP Gateway
    participant LLM as AWS Bedrock / OpenAI / Mock

    User->>FE: Opens App Tab
    alt Running in Microsoft Teams
        FE->>FE: Initialize Teams JS SDK
        FE->>FE: getAuthToken() → Azure AD JWT
        FE->>BE: Any API call with "Authorization: Bearer <JWT>"
        BE->>BE: teamsAuth.ts validates token signature & tenant
        BE-->>FE: 200 OK — SSO session established
    else Running in Browser (Dev / Standalone)
        FE->>FE: Show Glassmorphism Login Page
        User->>FE: Fill profile (email, name, role, dept)
        FE->>BE: POST /api/login {email, firstName, lastName, role, dept}
        BE->>BE: Upsert user in MemStorage/PostgreSQL
        BE-->>FE: 200 OK {userId, email, role, dept}
    end

    User->>FE: Type message and Send
    FE->>WS: WS: {type: "chat_message", conversationId, content, userId}
    WS->>BE: Message received
    BE->>BE: Validate conversation ownership
    BE->>BE: Save user message to storage
    BE-->>FE: WS: {type: "message", message: {userMessage}}
    BE->>BE: Create empty AI message (isStreaming=true)

    BE->>BE: storage.getUser(userId) → userProfile
    BE->>ASM: initializeState(conversationId, userId, userProfile)

    Note over BE,ASM: Step 1 — RAG Search Strategy
    BE->>ASM: addStep("RAG Search Strategy", thought, action)
    BE-->>FE: WS: {type: "agent_thought", step: {...}}
    FE->>FE: Render pulsing Accordion step #1

    BE->>RAG: storage.searchDocuments(userMessage)
    RAG-->>BE: Matching doc chunks (keyword + ilike)
    BE->>ASM: step1.observation = "Found N chunks"
    BE-->>FE: WS: {type: "agent_thought", step: {updated}}

    Note over BE,ASM: Step 2 — Tool Discovery
    BE->>ASM: addStep("Tool Discovery", thought, action)
    BE-->>FE: WS: {type: "agent_thought", step: {...}}
    FE->>FE: Render Accordion step #2

    BE->>BE: analyzeToolRequirement(userMessage) → keywords
    alt Tools needed
        BE->>TOOL: invokeTool("project_status" | "user_management" | "data_analysis")
        alt MCP_GATEWAY_URL configured
            TOOL->>MCP: POST {jsonrpc:"2.0", method:"tools/call", params}
            MCP-->>TOOL: JSON result
        else Mock fallback
            TOOL->>TOOL: _mockProjectStatus() / _mockUserManagement() etc.
            TOOL-->>TOOL: Simulated result (800ms delay)
        end
        TOOL-->>BE: {toolName, result, status}
        BE->>ASM: step2.observation = "Tool results received"
        BE-->>FE: WS: {type: "agent_thought", step: {updated}}
    end

    Note over BE,ASM: Step 3 — Cognitive Synthesis
    BE->>ASM: addStep("Cognitive Synthesis", thought)
    BE-->>FE: WS: {type: "agent_thought", step: {...}}

    Note over BE,ASM: Step 4 — Role Personalization
    BE->>ASM: addStep("Role Personalization", thought)
    BE-->>FE: WS: {type: "agent_thought", step: {...}}

    Note over BE,ASM: Step 5 — Self-Correction Quality Gate
    BE->>ASM: addStep("Self-Correction", thought)
    BE-->>FE: WS: {type: "agent_thought", step: {...}}

    BE->>LLM: Invoke LLM with full context prompt (role-adapted system prompt)
    loop Token Streaming
        LLM-->>BE: Token chunk
        BE-->>FE: WS: {type: "stream_chunk", chunk: {type:"content", content}}
        FE->>FE: Append token to AI message bubble
    end

    BE->>BE: storage.updateMessage(messageId, {content, isStreaming:false})
    BE-->>FE: WS: {type: "stream_chunk", chunk: {type:"complete"}}
    FE->>FE: Lock final message; collapse Thought accordion
```

---

## 🔬 Component Deep-Dive

### TypeScript/Node.js Backend

| File | Role |
|------|------|
| `server/index.ts` | Express app bootstrap, middleware, port binding |
| `server/routes.ts` | REST + WebSocket router, conversation management |
| `server/replitAuth.ts` | MemoryStore session manager, `/api/login`, `/api/logout` |
| `server/middleware/teamsAuth.ts` | Azure AD JWT validation, tenant-check, local session fallback |
| `server/storage.ts` | `IStorage` interface, `ResilientStorage` (DB → MemStorage fallback) |
| `server/db.ts` | Neon/PostgreSQL Drizzle ORM connection |
| `server/services/agentState.ts` | Agentic step tracker — categories, thoughts, actions, observations |
| `server/services/aiService.ts` | Modular LLM orchestrator (Bedrock / OpenAI / Mock), RAG integration, thought streaming |
| `server/services/toolOrchestrator.ts` | Topcoder MCP Gateway JSON-RPC client + mock tool engine |

### Python/FastAPI Backend

| File | Role |
|------|------|
| `server_py/main.py` | FastAPI application, REST endpoints, WebSocket handler |
| `server_py/auth.py` | Azure AD token validation, session-based user context |
| `server_py/database.py` | SQLAlchemy models (User, Conversation, Message, Document, ToolInvocation) |
| `server_py/agent_state.py` | Python mirror of TypeScript AgentStateManager |
| `server_py/ai_service.py` | Python LLM Orchestrator (Boto3 Bedrock, OpenAI, streaming mock) |
| `server_py/tool_orchestrator.py` | Topcoder MCP tool invocations + local mock fallbacks |
| `server_py/requirements.txt` | Python package dependencies |

### Frontend (React / Vite / Tailwind)

| File | Role |
|------|------|
| `client/src/App.tsx` | Router — Landing vs Home based on auth state |
| `client/src/pages/Landing.tsx` | Glassmorphism "Anybody Login" profile builder |
| `client/src/pages/Home.tsx` | Main shell with sidebar, RAG dialog, Teams status bar |
| `client/src/components/layout/Header.tsx` | Top navigation — user name, role badge, dept badge |
| `client/src/components/chat/ChatInterface.tsx` | Chat area, agent thought accordion, streaming rendering |
| `client/src/components/chat/ChatMessage.tsx` | Individual message bubble with markdown rendering |
| `client/src/components/chat/ChatInput.tsx` | Input bar with stop-streaming button |
| `client/src/components/sidebar/ChatHistorySidebar.tsx` | Conversation history sidebar |
| `client/src/hooks/useAuth.ts` | React Query hook for `/api/auth/user` |
| `client/src/hooks/useTeams.tsx` | Teams JS SDK initialization, SSO token retrieval |
| `client/src/hooks/useWebSocket.ts` | WebSocket connection manager with reconnection |

---

## 🗄 Database Schema & ERD

```mermaid
erDiagram
    sessions {
        varchar sid PK
        jsonb sess
        timestamp expire
    }

    users {
        varchar id PK
        varchar email UK
        varchar first_name
        varchar last_name
        varchar role
        varchar department
        varchar profile_image_url
        timestamp created_at
        timestamp updated_at
    }

    conversations {
        varchar id PK
        varchar user_id FK
        varchar title
        timestamp created_at
        timestamp updated_at
    }

    messages {
        varchar id PK
        varchar conversation_id FK
        varchar role
        text content
        varchar tool_name
        jsonb tool_result
        boolean is_streaming
        timestamp created_at
    }

    tool_invocations {
        varchar id PK
        varchar message_id FK
        varchar tool_name
        jsonb parameters
        jsonb result
        varchar status
        text error_message
        timestamp created_at
    }

    documents {
        varchar id PK
        varchar title
        text content
        jsonb metadata
        timestamp created_at
    }

    users ||--o{ conversations : "has many"
    conversations ||--o{ messages : "contains"
    messages ||--o{ tool_invocations : "triggers"
```

### Storage Resilience Strategy

```mermaid
flowchart TD
    START[Server Startup] --> TRY_DB[Try PostgreSQL Connection]
    TRY_DB --> DB_OK{Connection\nSuccessful?}
    DB_OK -->|Yes| DRIZZLE[DrizzleStorage\nFull ORM persistence]
    DB_OK -->|No| MEM[MemStorage\nIn-memory fallback]
    DRIZZLE --> SERVE[Serve Application]
    MEM --> SERVE
    SERVE --> REQUEST[Incoming API Request]
    REQUEST --> STORAGE[IStorage Interface]
    STORAGE --> DRIZZLE
    STORAGE --> MEM
```

---

## 🧠 Agentic State Manager & Thought Streaming

The `AgentStateManager` tracks a multi-step cognitive pipeline per conversation. Each step has a **category**, a **thought** (internal reasoning), an optional **action** (what was dispatched), and an **observation** (what was received).

### Agent Step Categories

```mermaid
graph LR
    subgraph "Agentic Reasoning Pipeline"
        S1[🔍 RAG Search Strategy<br/>Query formulation,<br/>vector retrieval planning]
        S2[⚙️ Tool Discovery<br/>MCP schema inspection,<br/>keyword matching]
        S3[🧩 Cognitive Synthesis<br/>Memory + RAG + Tool result fusion]
        S4[🎭 Role Personalization<br/>Tone & depth adaptation<br/>for user's professional role]
        S5[✅ Self-Correction<br/>Quality gate,<br/>security credential audit]
        S6[💬 LLM Streaming<br/>Final answer token streaming]
    end

    S1 --> S2 --> S3 --> S4 --> S5 --> S6
```

### WebSocket Event Flow for Thought Streaming

```mermaid
sequenceDiagram
    participant BE as Backend
    participant FE as Frontend UI

    BE->>FE: {type:"agent_thought", step:{category:"RAG Search Strategy", thought:"...", action:"searchDocuments"}}
    Note right of FE: Accordion Step 1 appears with pulsing green dot

    BE->>FE: {type:"agent_thought", step:{...observation:"Found 2 chunks"}}
    Note right of FE: Step 1 updated with observation badge

    BE->>FE: {type:"agent_thought", step:{category:"Tool Discovery", ...}}
    Note right of FE: Step 2 appears

    BE->>FE: {type:"agent_thought", step:{category:"Cognitive Synthesis", ...}}
    BE->>FE: {type:"agent_thought", step:{category:"Role Personalization", ...}}
    BE->>FE: {type:"agent_thought", step:{category:"Self-Correction", ...}}

    loop Token by Token
        BE->>FE: {type:"stream_chunk", chunk:{type:"content", content:"word "}}
        Note right of FE: Token appended to AI message bubble in real-time
    end

    BE->>FE: {type:"stream_chunk", chunk:{type:"complete"}}
    Note right of FE: Accordion collapses; message finalized
```

### TypeScript AgentStep Interface

```typescript
interface AgentStep {
  category: 'RAG Search Strategy' | 'Tool Discovery' | 'Cognitive Synthesis'
           | 'Role Personalization' | 'Self-Correction' | 'General';
  thought: string;          // Internal reasoning text
  action?: string;          // What was dispatched (e.g. "searchDocuments")
  observation?: string;     // What was received
  timestamp: string;        // ISO datetime
}
```

---

## 🔐 Authentication — SSO & Passwordless Login

The system supports two simultaneous authentication modes, unified under the same session contract:

### Authentication Flow Decision Tree

```mermaid
flowchart TD
    REQ[Incoming HTTP/WS Request] --> CHECK_BEARER{Has\nAuthorization:\nBearer token?}

    CHECK_BEARER -->|Yes| DECODE[Decode JWT without verify]
    DECODE --> EXTRACT_TID[Extract tid claim]
    EXTRACT_TID --> CHECK_TENANT{TEAMS_ALLOWED_TENANT_ID\nconfigured?}
    CHECK_TENANT -->|Yes| VERIFY_TENANT{tid matches\nallowed tenant?}
    VERIFY_TENANT -->|No| DENY_403[403 Forbidden]
    VERIFY_TENANT -->|Yes| VERIFY_SIG[Verify JWT signature<br/>via JWKS endpoint]
    CHECK_TENANT -->|No| VERIFY_SIG
    VERIFY_SIG --> SIG_OK{Valid\nsignature?}
    SIG_OK -->|No| DENY_401[401 Unauthorized]
    SIG_OK -->|Yes| UPSERT_USER[Upsert user in DB<br/>from token claims]
    UPSERT_USER --> SET_REQ[Set req.user, req.isAuthenticated]
    SET_REQ --> NEXT[next() — continue handler]

    CHECK_BEARER -->|No| STRICT_CHECK{TEAMS_SSO_STRICT\n= true?}
    STRICT_CHECK -->|Yes| DENY_401
    STRICT_CHECK -->|No| CHECK_SESSION{Session has\nuserId?}
    CHECK_SESSION -->|No| DENY_401
    CHECK_SESSION -->|Yes| LOAD_USER[storage.getUser(userId)]
    LOAD_USER --> USER_EXISTS{User found?}
    USER_EXISTS -->|No| DENY_401
    USER_EXISTS -->|Yes| SET_REQ
```

### Passwordless Login Flow

```mermaid
sequenceDiagram
    actor User
    participant Landing as Landing.tsx
    participant API as POST /api/login

    User->>Landing: Fill form (email, firstName, lastName, role, dept)
    Landing->>API: POST {email, firstName, lastName, role, dept}
    API->>API: storage.upsertUser(customUser)
    API->>API: req.session.userId = dbUser.id
    API-->>Landing: 200 {id, email, role, dept, ...}
    Landing->>Landing: queryClient.invalidateQueries(["/api/auth/user"])
    Landing->>Landing: Router redirects to Home
```

---

## 📚 Retrieval-Augmented Generation Pipeline

```mermaid
flowchart LR
    subgraph "Document Ingestion"
        UI_UPLOAD[User uploads .txt/.md via RAG Dialog]
        UI_UPLOAD --> POST_DOC[POST /api/documents/ingest]
        POST_DOC --> STORE_DOC[storage.createDocument\ndocuments table]
    end

    subgraph "RAG Retrieval at Query Time"
        USER_Q[User sends message]
        USER_Q --> SEARCH[storage.searchDocuments\nilike keyword search on title + content]
        SEARCH --> CHUNKS[Matching document chunks]
        CHUNKS --> CONTEXT[Prepend to system prompt:\n"Relevant Context retrieved from Knowledge Base:\n[Doc 1] Title: content..."]
    end

    subgraph "LLM Synthesis"
        CONTEXT --> CONV_HIST[Merge with conversation history]
        CONV_HIST --> LLM_CALL[AWS Bedrock / OpenAI / Mock]
        LLM_CALL --> RESPONSE[Role-personalized answer\nciting knowledge base]
    end
```

### RAG Ingestion API

```http
POST /api/documents/ingest
Authorization: Bearer <token> OR Session Cookie

{
  "title": "Q4 Release Notes",
  "content": "Full text of the document...",
  "metadata": {
    "source": "teams_tab_ui",
    "timestamp": "2026-05-26T00:00:00.000Z"
  }
}
```

### RAG Search API

```http
GET /api/documents/search?q=release+notes
Authorization: Bearer <token> OR Session Cookie

Response:
[
  { "id": "uuid", "title": "Q4 Release Notes", "content": "...", "metadata": {...} }
]
```

---

## ⚙️ Topcoder MCP Gateway Tool Orchestration

```mermaid
flowchart TD
    AI_SVC[aiService.ts\nanalyzeToolRequirement] --> KEYWORD{Keyword\nDetected?}
    KEYWORD -->|"project, status, task"| PT[project_status tool]
    KEYWORD -->|"user, team, member"| UM[user_management tool]
    KEYWORD -->|"data, analysis, logs"| DA[data_analysis tool]

    PT --> ORCH[toolOrchestrator.invokeTool]
    UM --> ORCH
    DA --> ORCH

    ORCH --> MCP_CFG{MCP_GATEWAY_URL\nconfigured?}
    MCP_CFG -->|Yes| MCP_CALL[POST MCP_GATEWAY_URL/call\nJSON-RPC 2.0]
    MCP_CALL --> MCP_RES{200 OK?}
    MCP_RES -->|Yes| RESULT[Return result]
    MCP_RES -->|No| FALLBACK[Fall back to mock]

    MCP_CFG -->|No| MOCK[Local Mock Tools\n800ms simulated latency]
    MOCK --> RESULT
    FALLBACK --> RESULT

    RESULT --> DB_LOG[createToolInvocation\nDB audit log]
    DB_LOG --> RETURN[Return {toolName, result, status}]
```

### JSON-RPC Tool Call Payload

```json
{
  "jsonrpc": "2.0",
  "method": "tools/call",
  "params": {
    "name": "project_status",
    "arguments": {
      "query": "Show current project progress"
    }
  },
  "id": 1716739200
}
```

### Registered Tool Capabilities

| Tool Name | Trigger Keywords | Returns |
|-----------|-----------------|---------|
| `project_status` | project, status, task, metric | Project name, progress %, tasks completed, velocity scores |
| `user_management` | user, team, member, role | Total users, active/admin counts, permissions matrix |
| `data_analysis` | data, analysis, report, uptime, log | Request counts, latency, error rates, trend data |

---

## 🎭 Role-Based AI Personalization

The AI adapts its **vocabulary, structure, depth, and content format** based on the authenticated user's professional role and department:

```mermaid
mindmap
  root((User Role))
    Lead Architect
      System blueprints
      Component boundaries
      Modular interface maps
      Integration metrics
    Data Analyst
      Statistical tables
      Performance averages
      Error rate distributions
      Key-value metric grids
    Product Owner
      Sprint board status
      Milestone completions
      Story point velocity
      Delivery timelines
    AI Researcher
      Chain-of-thought traces
      Probabilistic reasoning
      Algorithm analysis
      Entropy metrics
    Standard Staff
      General helpful summaries
      Plain language answers
      Step-by-step guides
```

---

## 🔑 Entra ID (Azure AD) Configuration

To enable SSO inside Microsoft Teams, register a multi-tenant app in **Microsoft Entra ID**:

### Step-by-Step Registration

```mermaid
flowchart TD
    A[Open Azure Portal\nhttps://portal.azure.com] --> B[Microsoft Entra ID\n→ App Registrations\n→ New Registration]
    B --> C[Set Supported Account Types:\n'Accounts in any organizational directory\nMultitenant']
    C --> D[Set Redirect URI:\nWeb → https://YOUR_DOMAIN/api/callback]
    D --> E[Copy Application Client ID\nand Directory Tenant ID]
    E --> F[Expose an API:\nSet App ID URI:\napi://YOUR_DOMAIN/CLIENT_ID]
    F --> G[Add scope: access_as_user\nAdmin + users consent]
    G --> H[Authorize Teams Clients:\n1fec8e78-bce4-4aaf-ab1b-5451cc387264\n5e3ce6c0-2b1f-4285-8d4b-75ee78787346]
    H --> I[API Permissions:\nMicrosoft Graph → User.Read\nopenid, profile, email, offline_access]
    I --> J[Update manifest.json\nwebApplicationInfo.id = CLIENT_ID\nresource = api://DOMAIN/CLIENT_ID]
    J --> K[Update .env:\nTEAMS_APP_CLIENT_ID=\nTEAMS_ALLOWED_TENANT_ID=]
```

### JWT Claims Mapping

| JWT Claim | Field | Description |
|-----------|-------|-------------|
| `oid` or `sub` | userId | Unique user object ID in tenant |
| `preferred_username` or `upn` | email | User Principal Name |
| `name` | firstName + lastName | Display name |
| `tid` | tenantId | Tenant organization ID |
| `aud` | audience | Must match TEAMS_APP_CLIENT_ID |

---

## ☁️ AWS IAM & Bedrock Configuration

### IAM Policy for Bedrock Access

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "BedrockFoundationModelAccess",
      "Effect": "Allow",
      "Action": [
        "bedrock:InvokeModel",
        "bedrock:InvokeModelWithResponseStream",
        "bedrock:ListFoundationModels"
      ],
      "Resource": [
        "arn:aws:bedrock:us-east-1::foundation-model/amazon.titan-text-express-v1",
        "arn:aws:bedrock:us-east-1::foundation-model/amazon.titan-text-lite-v1",
        "arn:aws:bedrock:us-east-1::foundation-model/anthropic.claude-3-haiku-20240307-v1:0",
        "arn:aws:bedrock:us-east-1::foundation-model/anthropic.claude-3-sonnet-20240229-v1:0"
      ]
    }
  ]
}
```

### Supported Bedrock Models

| Model ID | Type | Notes |
|----------|------|-------|
| `amazon.titan-text-express-v1` | Default | Cost-effective, streaming |
| `amazon.titan-text-lite-v1` | Fast | Lower latency |
| `anthropic.claude-3-haiku-20240307-v1:0` | Balanced | Fast + quality |
| `anthropic.claude-3-sonnet-20240229-v1:0` | Premium | Highest quality |

---

## 🔧 Environment Variables Reference

Create a `.env` file in `TeamsAIEmbed/` based on `.env.example`:

```bash
# ─── DATABASE ──────────────────────────────────────────────────────────────────
# Local PostgreSQL or Neon serverless connection string
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/teams_ai_assistant

# ─── SESSION ───────────────────────────────────────────────────────────────────
# Generate with: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
SESSION_SECRET=your-random-256-bit-key

# ─── MICROSOFT ENTRA ID SSO ────────────────────────────────────────────────────
TEAMS_APP_CLIENT_ID=00000000-0000-0000-0000-000000000000
TEAMS_ALLOWED_TENANT_ID=00000000-0000-0000-0000-000000000000
TEAMS_SSO_STRICT=false          # Set true in production Teams deployment

# ─── LLM PROVIDER ─────────────────────────────────────────────────────────────
LLM_PROVIDER=mock               # Options: mock | bedrock | openai

# ─── AWS BEDROCK ───────────────────────────────────────────────────────────────
AWS_ACCESS_KEY_ID=your-aws-access-key-id
AWS_SECRET_ACCESS_KEY=your-aws-secret-access-key
AWS_REGION=us-east-1

# ─── OPENAI (Alternative LLM) ─────────────────────────────────────────────────
OPENAI_API_KEY=your-openai-api-key

# ─── TOPCODER MCP GATEWAY ─────────────────────────────────────────────────────
MCP_GATEWAY_URL=https://api.topcoder.com/mcp
MCP_API_KEY=your-mcp-api-key
```

---

## ⚡ Quick Start & Local Development

### Prerequisites

```bash
node --version   # v18+ required
npm --version    # v9+ recommended
python --version # v3.10+ (for Python backend)
```

### 1. Clone and Install

```bash
git clone https://github.com/shsaish006/TeamAiEmbed.git
cd TeamAiEmbed/TeamsAIEmbed
npm install --legacy-peer-deps
```

### 2. Configure Environment

```bash
# Copy the provided .env template and fill your values
cp .env .env.local
# Edit .env.local with your specific configuration
```

### 3. Start TypeScript Backend + Frontend

```bash
# Run both Express backend (port 5000) + Vite frontend (port 5173 proxied)
npm run dev
```

> The app is now available at **http://localhost:5000**

### 4. (Optional) Start Python Backend

```bash
cd server_py
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

---

## 🚀 Production Deployment

```mermaid
flowchart TD
    DEV[Developer Machine] --> BUILD[npm run build]
    BUILD --> DIST[dist/public/ — Static Assets<br/>dist/index.js — Express Server]
    DIST --> DOCKER[Docker Multi-Stage Build]

    subgraph "Docker Build"
        STAGE1[Stage 1: Node Builder\nnpm ci && npm run build]
        STAGE2[Stage 2: Runtime Image\nCopy dist/ only]
        STAGE1 --> STAGE2
    end

    DOCKER --> REGISTRY[Container Registry\nAWS ECR / Docker Hub]
    REGISTRY --> ECS[AWS ECS / Azure App Service\nPort 5000]
    ECS --> DB_INIT[Run DB Migrations:\nnpx drizzle-kit push]

    subgraph "Production Checklist"
        C1[✅ Set TEAMS_SSO_STRICT=true]
        C2[✅ Configure HTTPS TLS]
        C3[✅ Set SESSION_SECRET to random 32+ chars]
        C4[✅ Set DATABASE_URL to Neon / RDS]
        C5[✅ Set LLM_PROVIDER=bedrock]
        C6[✅ Update manifest.json YOUR_DOMAIN]
    end
```

### Dockerfile Template

```dockerfile
# Stage 1: Build
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci --legacy-peer-deps
COPY . .
RUN npm run build

# Stage 2: Production
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/package*.json ./
RUN npm ci --omit=dev --legacy-peer-deps
EXPOSE 5000
CMD ["node", "dist/index.js"]
```

---

## 🌲 Frontend Component Tree

```
client/src/
├── App.tsx                          # Root router (Landing ↔ Home)
├── main.tsx                         # React DOM mount
├── index.css                        # Global dark theme tokens
│
├── pages/
│   ├── Landing.tsx                  # Glassmorphism profile login
│   ├── Home.tsx                     # Main app shell
│   └── not-found.tsx                # 404 page
│
├── components/
│   ├── layout/
│   │   └── Header.tsx               # Top bar with role/dept badges
│   ├── chat/
│   │   ├── ChatInterface.tsx        # Streaming chat + thought accordion
│   │   ├── ChatMessage.tsx          # Individual message bubble
│   │   └── ChatInput.tsx            # Input + stop button
│   ├── sidebar/
│   │   └── ChatHistorySidebar.tsx   # Conversation list
│   └── ui/                          # Shadcn/Radix UI primitives (47 components)
│
├── hooks/
│   ├── useAuth.ts                   # /api/auth/user query
│   ├── useTeams.tsx                 # Teams JS SDK + SSO token
│   ├── useWebSocket.ts              # WS connection manager
│   ├── use-toast.ts                 # Toast notifications
│   └── use-mobile.tsx               # Responsive breakpoint
│
└── lib/
    ├── queryClient.ts               # React Query + global SSO token setter
    ├── authUtils.ts                 # isUnauthorizedError helper
    └── utils.ts                     # cn() className merger
```

---

## 📁 Backend File Structure

```
TeamsAIEmbed/
├── server/                          # TypeScript/Express backend
│   ├── index.ts                     # App entry point
│   ├── routes.ts                    # REST + WS router
│   ├── replitAuth.ts                # Session + custom login
│   ├── storage.ts                   # IStorage + ResilientStorage
│   ├── db.ts                        # Drizzle ORM connection
│   ├── vite.ts                      # Dev proxy setup
│   └── middleware/
│       └── teamsAuth.ts             # Azure AD JWT middleware
│   └── services/
│       ├── agentState.ts            # 5-category agentic state manager
│       ├── aiService.ts             # LLM orchestrator + thought streaming
│       └── toolOrchestrator.ts      # MCP Gateway tool invoker
│
├── server_py/                       # Python/FastAPI backend (portable)
│   ├── main.py                      # FastAPI app + WebSocket
│   ├── auth.py                      # SSO + session validation
│   ├── database.py                  # SQLAlchemy models + CRUD
│   ├── agent_state.py               # Python agentic state manager
│   ├── ai_service.py                # Python LLM orchestrator
│   ├── tool_orchestrator.py         # Python MCP client + mocks
│   └── requirements.txt             # Python dependencies
│
├── shared/
│   └── schema.ts                    # Drizzle schema + TypeScript types
│
├── client/                          # React frontend (see Frontend tree)
│
├── manifest.json                    # Teams App Manifest v1.16
├── package.json                     # Node.js dependencies + scripts
├── tsconfig.json                    # TypeScript configuration
├── vite.config.ts                   # Vite build + proxy config
├── tailwind.config.ts               # Tailwind CSS design tokens
├── drizzle.config.ts                # Drizzle ORM push configuration
└── .env                             # Environment configuration
```

---

## 📡 API Endpoints Reference

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `POST` | `/api/login` | None | Passwordless profile registration |
| `GET` | `/api/logout` | Session | Clear session and redirect |
| `GET` | `/api/auth/user` | Session/SSO | Get current user profile |
| `GET` | `/api/conversations` | Session/SSO | List user conversations |
| `POST` | `/api/conversations` | Session/SSO | Create a new conversation |
| `GET` | `/api/conversations/:id/messages` | Session/SSO | Get conversation messages |
| `GET` | `/api/conversations/search?q=` | Session/SSO | Search conversations by title |
| `POST` | `/api/documents/ingest` | Session/SSO | Ingest document to RAG base |
| `GET` | `/api/documents/search?q=` | Session/SSO | Search RAG knowledge base |
| `WS` | `/ws` | Session/SSO | Real-time chat + thought streaming |

---

## 🔌 WebSocket Protocol

### Client → Server Messages

```json
{
  "type": "chat_message",
  "conversationId": "uuid-of-conversation",
  "content": "Show me the current project status",
  "userId": "user-id-from-session"
}
```

### Server → Client Messages

```json
// User message confirmation
{ "type": "message", "message": { "id": "...", "role": "user", "content": "..." } }

// Agent thought step (streams before content)
{
  "type": "stream_chunk",
  "messageId": "ai-message-id",
  "chunk": {
    "type": "agent_thought",
    "step": {
      "category": "RAG Search Strategy",
      "thought": "Formulating hybrid retrieval...",
      "action": "searchDocuments",
      "observation": "Found 2 matching chunks",
      "timestamp": "2026-05-26T16:00:00.000Z"
    }
  }
}

// LLM content stream token
{
  "type": "stream_chunk",
  "messageId": "ai-message-id",
  "chunk": { "type": "content", "content": "Here is " }
}

// Completion signal
{
  "type": "stream_chunk",
  "messageId": "ai-message-id",
  "chunk": { "type": "complete" }
}

// Error
{ "type": "error", "message": "Access denied" }
```

---

## 📋 Teams App Manifest Setup

```json
{
  "$schema": "https://developer.microsoft.com/en-us/json-schemas/teams/v1.16/MicrosoftTeams.schema.json",
  "manifestVersion": "1.16",
  "version": "1.0.0",
  "id": "your-app-guid",
  "staticTabs": [{
    "entityId": "ai_assistant_tab",
    "name": "AI Assistant Hub",
    "contentUrl": "https://YOUR_DOMAIN/",
    "websiteUrl": "https://YOUR_DOMAIN/"
  }],
  "webApplicationInfo": {
    "id": "<<TEAMS_APP_CLIENT_ID>>",
    "resource": "api://<<YOUR_DOMAIN>>/<<TEAMS_APP_CLIENT_ID>>"
  }
}
```

**Deployment Steps:**
1. Replace `<<YOUR_DOMAIN>>` and `<<TEAMS_APP_CLIENT_ID>>` with real values
2. Zip: `manifest.json + outline.png + color.png`
3. Upload to Teams Admin Center → Manage Apps → Upload custom app

---

## 📖 User Guide

### 🔐 Signing In

1. Open the app in your browser or via Microsoft Teams tab
2. Fill in your **Corporate Email**, **Name**, **Role**, and **Department**
3. Click **"Sign In & Register"** — your personalized AI workspace activates instantly
4. Inside Teams, SSO handles login automatically using your Microsoft account

### 💬 Chatting with the AI Agent

1. Click **"New Conversation"** in the sidebar
2. Type any question — the AI will search your uploaded documents and invoke tools
3. Watch the **Agent Thoughts** panel expand showing each reasoning step live
4. The final answer adapts vocabulary and depth for your specific role

### 📚 RAG Knowledge Ingestion

1. Click **"RAG Knowledge Base"** button in the top bar
2. Upload a `.txt`, `.md`, `.json`, or `.html` file — or paste text directly
3. Add a document title and click **"Ingest Data"**
4. The document is stored and instantly available for AI retrieval

### ⚙️ Triggering Enterprise Tools

Type natural language queries:

| Intent | Example Query |
|--------|--------------|
| Project status | `"Show current project progress"` |
| User management | `"How many active users do we have?"` |
| Performance analysis | `"Analyze server error rate for May"` |
| Combined | `"Show project tasks and team members"` |

### 🛑 Stopping AI Streaming

Click the **"Stop"** button (appears during active AI generation) to immediately interrupt token streaming.

---

## 🧪 Tech Stack Summary

| Layer | Technology |
|-------|-----------|
| **Frontend Framework** | React 18 + Vite |
| **UI Styling** | Tailwind CSS + Shadcn/Radix UI |
| **State Management** | React Query (TanStack Query v5) |
| **Teams Integration** | @microsoft/teams-js v2.53 |
| **TypeScript Backend** | Express.js 4 + tsx runtime |
| **Python Backend** | FastAPI 0.110 + Uvicorn |
| **Database ORM (TS)** | Drizzle ORM + Neon serverless |
| **Database ORM (Py)** | SQLAlchemy 2.0 |
| **Database** | PostgreSQL (Neon cloud or local) |
| **LLM Primary** | AWS Bedrock (Amazon Titan Text Express) |
| **LLM Fallback** | OpenAI GPT-4o |
| **LLM Dev Mode** | Built-in role-adaptive streaming mock |
| **Tool Orchestration** | Topcoder MCP Gateway (JSON-RPC 2.0) |
| **Auth** | Microsoft Entra ID SSO + MemoryStore sessions |
| **Real-time** | WebSocket (ws library) |
| **Validation** | Zod + Drizzle-Zod |

---

## 📄 License

MIT License — Copyright © 2026 Topcoder Enterprise

---

*Built with ❤️ by the Topcoder AI Engineering Team — powered by AWS Bedrock, Microsoft Teams, and LangChain*