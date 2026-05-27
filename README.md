# Enterprise AI Assistant — Microsoft Teams Tab Application

A production-grade, full-stack agentic AI assistant embedded in Microsoft Teams. The system is built on a dual-stack architecture combining a TypeScript/Express primary backend with a Python/FastAPI secondary backend, unified by a shared PostgreSQL schema, real-time WebSocket communication, and a multi-stage cognitive reasoning pipeline powered by AWS Bedrock and the Topcoder MCP Gateway.

---

## Table of Contents

1. [Project Philosophy and Design Goals](#1-project-philosophy-and-design-goals)
2. [System Architecture](#2-system-architecture)
3. [Request Lifecycle and Data Flow](#3-request-lifecycle-and-data-flow)
4. [Database Schema and Relational Model](#4-database-schema-and-relational-model)
5. [Agentic State Machine and Cognitive Pipeline](#5-agentic-state-machine-and-cognitive-pipeline)
6. [Authentication Theory — SSO and Passwordless Login](#6-authentication-theory--sso-and-passwordless-login)
7. [Retrieval-Augmented Generation Pipeline](#7-retrieval-augmented-generation-pipeline)
8. [Topcoder MCP Gateway and Tool Orchestration](#8-topcoder-mcp-gateway-and-tool-orchestration)
9. [Role-Based Adaptive Intelligence](#9-role-based-adaptive-intelligence)
10. [Storage Resilience Architecture](#10-storage-resilience-architecture)
11. [WebSocket Streaming Protocol](#11-websocket-streaming-protocol)
12. [Microsoft Entra ID Configuration](#12-microsoft-entra-id-configuration)
13. [AWS Bedrock and IAM Configuration](#13-aws-bedrock-and-iam-configuration)
14. [Environment Variables Reference](#14-environment-variables-reference)
15. [Component Structure](#15-component-structure)
16. [API Endpoints Reference](#16-api-endpoints-reference)
17. [Teams App Manifest and Deployment](#17-teams-app-manifest-and-deployment)
18. [Local Development and Quick Start](#18-local-development-and-quick-start)
19. [Production Deployment](#19-production-deployment)

---

## Recent Updates

- **Premium UI Overhaul:** Switched from generic blue to a premium monochrome white/dark theme featuring mesh gradients and glassmorphism.
- **RAG Document Ingestion UI:** Added a dedicated 'Vector RAG Database' dialog for manual `.txt`/`.md` document upload and embedding indexing.
- **Improved AI Assistant Workflow:** Enhanced the mock LLM streaming provider to seamlessly output RAG text context in the synthesized answer for increased cognitive transparency.
- **Team Chat Integration:** Implemented an internal user directory sidebar and Real-Time WebSocket Direct Messaging to colleagues.
- **Auto-Reply Engine:** Mocked a 3-second auto-reply hook that simulates conversational endpoints during Team Chat DMs.
- **Drizzle Validation Fixes:** Patched Langchain Vector Store and Zod exports for reliable ingestion.
2. [System Architecture](#2-system-architecture)
3. [Request Lifecycle and Data Flow](#3-request-lifecycle-and-data-flow)
4. [Database Schema and Relational Model](#4-database-schema-and-relational-model)
5. [Agentic State Machine and Cognitive Pipeline](#5-agentic-state-machine-and-cognitive-pipeline)
6. [Authentication Theory — SSO and Passwordless Login](#6-authentication-theory--sso-and-passwordless-login)
7. [Retrieval-Augmented Generation Pipeline](#7-retrieval-augmented-generation-pipeline)
8. [Topcoder MCP Gateway and Tool Orchestration](#8-topcoder-mcp-gateway-and-tool-orchestration)
9. [Role-Based Adaptive Intelligence](#9-role-based-adaptive-intelligence)
10. [Storage Resilience Architecture](#10-storage-resilience-architecture)
11. [WebSocket Streaming Protocol](#11-websocket-streaming-protocol)
12. [Microsoft Entra ID Configuration](#12-microsoft-entra-id-configuration)
13. [AWS Bedrock and IAM Configuration](#13-aws-bedrock-and-iam-configuration)
14. [Environment Variables Reference](#14-environment-variables-reference)
15. [Component Structure](#15-component-structure)
16. [API Endpoints Reference](#16-api-endpoints-reference)
17. [Teams App Manifest and Deployment](#17-teams-app-manifest-and-deployment)
18. [Local Development and Quick Start](#18-local-development-and-quick-start)
19. [Production Deployment](#19-production-deployment)

---

## 1. Project Philosophy and Design Goals

This application was designed around three governing principles.

**Universal Accessibility.** Rather than restricting access to a specific corporate identity provider, the system supports a dual-mode authentication strategy. When deployed inside Microsoft Teams, the application leverages the native Single Sign-On mechanism built into the Teams JavaScript SDK, silently obtaining a Microsoft Entra ID token. When accessed from a standard web browser or during local development, the system presents a passwordless profile registration form that allows any professional — regardless of organizational affiliation — to create a personalized workspace. This approach ensures that the application is usable in hackathon, demo, and enterprise contexts without changing a single line of code.

**Cognitive Transparency.** Traditional AI chat interfaces hide the reasoning process from the user, presenting only the final synthesized answer. This application exposes the full internal monologue of the AI agent as it executes. Each stage of reasoning — from formulating a retrieval query, to dispatching an enterprise tool, to synthesizing role-adapted prose — is streamed to the frontend in real time and rendered as a collapsible thought accordion. This transparency builds user trust and enables operators to audit the decision-making process of the agent.

**Operational Resilience.** The system is designed to degrade gracefully at every layer. If the PostgreSQL database is unavailable, the storage layer falls back to a high-performance in-memory implementation with an identical interface. If the live Topcoder MCP Gateway is unreachable, the tool orchestrator falls back to a structured local simulation with realistic data and artificial latency. If the AWS Bedrock endpoint is not configured, the LLM service switches to a streaming mock that exercises every code path of the agent pipeline. This ensures that the application is always functional regardless of infrastructure availability.

---

## 2. System Architecture

The architecture is organized into four horizontal layers: the Microsoft Teams client layer, the React frontend layer, the backend server layer, and the external services layer. These layers communicate exclusively through well-defined contracts: REST over HTTP, binary WebSocket frames, and JSON-RPC over HTTP to external services.

```mermaid
graph TD
    subgraph "Client Layer"
        U[User via Teams or Browser]
    end

    subgraph "Microsoft Identity Platform"
        TEAMS_SDK[Teams JavaScript SDK v2]
        ENTRA[Microsoft Entra ID - Azure AD]
    end

    subgraph "React Frontend - Vite Build System"
        LANDING[Landing Page - Profile Registration Form]
        HOME[Home Shell - Conversation Workspace]
        CHAT_UI[Chat Interface - Thought Accordion and Streaming Renderer]
        SIDEBAR[Conversation History Sidebar]
        HEADER[Application Header - Role and Department Badges]
        HOOKS[React Hooks - useAuth, useTeams, useWebSocket]
    end

    subgraph "TypeScript Primary Backend - Express on Port 5000"
        ROUTES[Route Controller - REST and WebSocket Multiplexer]
        SESSION_AUTH[Session Manager - Custom Passwordless Login]
        TEAMS_MW[Teams SSO Middleware - JWT Validation]
        STORAGE[Resilient Storage Interface]
        AI_SVC[AI Service - LLM Orchestrator and Thought Emitter]
        AGENT_SM[Agent State Manager - 5-Stage Cognitive Pipeline]
        TOOL_ORCH[Tool Orchestrator - MCP Gateway Client]
    end

    subgraph "Python Secondary Backend - FastAPI on Port 8000"
        PY_MAIN[FastAPI Application - REST and WebSocket]
        PY_AUTH[Auth Module - SSO and Session Validation]
        PY_AI[Python AI Service - Boto3 Bedrock and LangChain]
        PY_AGENT[Python Agent State Manager]
        PY_TOOL[Python Tool Orchestrator]
        PY_DB[SQLAlchemy ORM - Database Access Layer]
    end

    subgraph "External Services"
        BEDROCK[AWS Bedrock - Amazon Titan and Anthropic Claude]
        OPENAI[OpenAI API - GPT-4o Fallback]
        MCP[Topcoder MCP Gateway - JSON-RPC Tool Registry]
        POSTGRES[PostgreSQL - Neon Serverless or Local]
    end

    U --> TEAMS_SDK
    TEAMS_SDK --> ENTRA
    ENTRA -->|Signed JWT Bearer Token| TEAMS_SDK
    TEAMS_SDK --> HOOKS

    LANDING -->|POST profile to /api/login| ROUTES
    HOME --> CHAT_UI
    HOME --> SIDEBAR
    HOME --> HEADER
    CHAT_UI --> HOOKS
    HOOKS -->|HTTP REST and WebSocket| ROUTES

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

The TypeScript and Python backends share an identical database schema, meaning that either backend can serve a given frontend session without loss of conversation state. The Python backend is provided as a portable, cloud-agnostic alternative that can be containerized independently and deployed on platforms that do not support the Node.js runtime.

---

## 3. Request Lifecycle and Data Flow

This sequence describes the complete lifecycle of a single conversational turn, from the moment the user presses Send to the moment the final token appears in the message bubble.

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant FE as React Frontend
    participant WS as WebSocket Channel /ws
    participant BE as Express Backend
    participant ASM as Agent State Manager
    participant RAG as Document Store
    participant TOOL as Tool Orchestrator
    participant MCP as Topcoder MCP Gateway
    participant LLM as LLM Provider

    User->>FE: Opens application tab

    alt Session inside Microsoft Teams
        FE->>FE: Teams SDK initializes and calls getAuthToken()
        FE->>BE: Any request with Authorization: Bearer JWT
        BE->>BE: teamsAuth middleware decodes and validates JWT
        BE->>BE: Extracts oid, upn, name, tid from token claims
        BE->>BE: Upserts user record in storage
        BE-->>FE: 200 OK — SSO session bound to userId
    else Session in standard browser
        FE->>FE: Renders passwordless profile registration form
        User->>FE: Submits email, name, role, department
        FE->>BE: POST /api/login with profile data
        BE->>BE: Creates or updates user in storage
        BE->>BE: Binds userId to Express session cookie
        BE-->>FE: 200 OK — session established
    end

    User->>FE: Types message and presses Send
    FE->>WS: Sends JSON frame with type chat_message, conversationId, content, userId
    WS->>BE: Frame received and parsed
    BE->>BE: Validates session ownership of conversation
    BE->>BE: Persists user message to storage
    BE-->>FE: Confirms user message via stream_chunk frame
    BE->>BE: Creates AI assistant message record with isStreaming true

    BE->>BE: Loads userProfile from storage
    BE->>ASM: Initializes agent state for this conversationId and userId

    Note over BE,ASM: Stage 1 — RAG Search Strategy
    BE->>ASM: Registers step with category RAG Search Strategy
    BE-->>FE: Emits agent_thought WebSocket frame for Stage 1
    BE->>RAG: Executes searchDocuments with user message as keyword query
    RAG-->>BE: Returns matching document chunks ranked by relevance
    BE->>ASM: Updates Stage 1 observation with retrieved chunk count
    BE-->>FE: Emits updated agent_thought frame

    Note over BE,ASM: Stage 2 — Tool Discovery
    BE->>ASM: Registers step with category Tool Discovery
    BE-->>FE: Emits agent_thought frame for Stage 2
    BE->>BE: analyzeToolRequirement scans message for trigger keywords
    alt Tool keyword detected
        BE->>TOOL: Calls invokeTool with tool name and query string
        alt MCP Gateway is configured and reachable
            TOOL->>MCP: Posts JSON-RPC 2.0 tools/call payload with tool name and arguments
            MCP-->>TOOL: Returns structured JSON result object
        else Gateway unreachable or not configured
            TOOL->>TOOL: Executes local mock function with 800ms simulated latency
        end
        TOOL-->>BE: Returns toolName, result, and status
        BE->>ASM: Updates Stage 2 observation with tool result summary
        BE-->>FE: Emits updated agent_thought frame
    end

    Note over BE,ASM: Stage 3 — Cognitive Synthesis
    BE->>ASM: Registers step with category Cognitive Synthesis
    BE-->>FE: Emits agent_thought frame for Stage 3

    Note over BE,ASM: Stage 4 — Role Personalization
    BE->>ASM: Registers step with category Role Personalization
    BE-->>FE: Emits agent_thought frame for Stage 4

    Note over BE,ASM: Stage 5 — Self-Correction Quality Gate
    BE->>ASM: Registers step with category Self-Correction
    BE-->>FE: Emits agent_thought frame for Stage 5

    BE->>LLM: Invokes model with role-adapted system prompt, conversation history, RAG context, and tool results
    loop Token streaming
        LLM-->>BE: Yields one token chunk
        BE-->>FE: Emits stream_chunk frame with type content
        FE->>FE: Appends token to AI message bubble in real time
    end

    BE->>BE: Updates message record in storage with final content and isStreaming false
    BE-->>FE: Emits stream_chunk frame with type complete
    FE->>FE: Locks message bubble and collapses thought accordion
```

---

## 4. Database Schema and Relational Model

The database is composed of six tables. The schema is defined in TypeScript using Drizzle ORM and mirrored in Python using SQLAlchemy. Both definitions are intentionally kept in sync so that either backend can read and write the same physical tables.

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

    users ||--o{ conversations : "owns"
    conversations ||--o{ messages : "contains"
    messages ||--o{ tool_invocations : "triggers"
```

**Sessions** stores signed session cookies managed by Express Session with a MemoryStore or database-backed store. Each session record maps to a user identity.

**Users** stores both SSO-derived identities (populated from JWT claims) and custom profile registrations (populated from the login form). The `role` and `department` fields drive the AI personalization engine.

**Conversations** represents a named dialogue thread owned by exactly one user. Each conversation accumulates an ordered sequence of messages.

**Messages** stores individual turns in a conversation. The `role` field distinguishes user input from assistant output from tool-generated content. The `is_streaming` flag is set true at message creation and flipped false once the LLM finishes generating.

**Tool Invocations** is an audit log of every external tool call made during a message generation cycle. It records the tool name, the input parameters, the result payload, and the final status. This enables full traceability of tool-assisted answers.

**Documents** is the knowledge base for the RAG pipeline. Each document record stores a title, the full text content, and a JSON metadata blob that can hold source attribution, timestamps, and classification labels.

---

## 5. Agentic State Machine and Cognitive Pipeline

The agent does not issue a single monolithic prompt to the language model. Instead, it executes a structured five-stage pipeline before the LLM call is made. Each stage is represented as a discrete step in the `AgentStateManager`, which is instantiated per conversation turn and serializes its state as WebSocket events for frontend rendering.

```mermaid
graph LR
    subgraph "Five-Stage Cognitive Pipeline"
        S1[Stage 1 — RAG Search Strategy]
        S2[Stage 2 — Tool Discovery]
        S3[Stage 3 — Cognitive Synthesis]
        S4[Stage 4 — Role Personalization]
        S5[Stage 5 — Self-Correction Quality Gate]
        S6[LLM Inference and Token Streaming]
    end

    S1 --> S2 --> S3 --> S4 --> S5 --> S6
```

**Stage 1 — RAG Search Strategy.** The agent formulates a retrieval query from the user's raw input and executes a keyword-based search against the documents table. The query uses a case-insensitive `ILIKE` pattern match against both the `title` and `content` columns. Retrieved chunks are ranked by relevance and the top results are selected for context injection. The thought recorded at this stage describes the retrieval intent; the observation records the number of chunks retrieved and their titles.

**Stage 2 — Tool Discovery.** The agent scans the user message for domain-specific trigger keywords. The keyword taxonomy is organized by tool: project management vocabulary triggers the `project_status` tool, organizational vocabulary triggers `user_management`, and systems observability vocabulary triggers `data_analysis`. When a keyword match is found, the tool orchestrator dispatches an invocation to the Topcoder MCP Gateway. If no keyword is matched, this stage is recorded as a pass-through with a null action.

**Stage 3 — Cognitive Synthesis.** At this stage the agent has assembled all available context: the conversation history, the RAG-retrieved document chunks, and any tool result payloads. The thought recorded here describes the fusion strategy — how the agent will weigh structured tool data against unstructured document context and conversational history to form a coherent answer.

**Stage 4 — Role Personalization.** The agent constructs the final system prompt, injecting role-specific instructions derived from the authenticated user's profile. A Lead Architect receives answers structured as system blueprints with component boundaries. A Data Analyst receives tabular metric grids. A Product Owner receives sprint-board-style status summaries. A researcher receives chain-of-thought traces with probabilistic annotations. Standard users receive plain-language summaries. This personalization is implemented as conditional prompt injection, not as a separate model call.

**Stage 5 — Self-Correction Quality Gate.** Before invoking the LLM, the agent performs a pre-flight check on the assembled prompt. This stage verifies that no sensitive credentials appear in the context, that the role prompt is grammatically coherent, and that tool result payloads conform to the expected schema. If an anomaly is detected, the agent removes or rewrites the offending fragment before proceeding.

**LLM Inference.** The final assembled prompt is submitted to the configured LLM provider. Tokens are streamed back asynchronously and forwarded over the WebSocket connection one chunk at a time. The frontend appends each token to the live message bubble, producing the typewriter streaming effect.

---

## 6. Authentication Theory — SSO and Passwordless Login

The authentication subsystem implements two parallel trust paths that converge on a unified session model. Both paths ultimately produce the same session contract: a server-side session record containing a `userId` that maps to a row in the `users` table.

```mermaid
flowchart TD
    REQ[Incoming HTTP or WebSocket Request]
    REQ --> HAS_BEARER{Authorization: Bearer header present?}

    HAS_BEARER -->|Yes| DECODE[Decode JWT without signature verification]
    DECODE --> EXTRACT[Extract tid, oid, upn, name claims]
    EXTRACT --> TENANT_CFG{TEAMS_ALLOWED_TENANT_ID configured?}
    TENANT_CFG -->|Yes| TENANT_MATCH{tid matches configured tenant?}
    TENANT_MATCH -->|No| DENY_403[403 Forbidden — Cross-tenant access blocked]
    TENANT_MATCH -->|Yes| VERIFY_SIG[Verify signature against Microsoft JWKS endpoint]
    TENANT_CFG -->|No| VERIFY_SIG
    VERIFY_SIG --> SIG_OK{Signature valid?}
    SIG_OK -->|No| DENY_401[401 Unauthorized — Token integrity failed]
    SIG_OK -->|Yes| UPSERT[Upsert user record from JWT claims]
    UPSERT --> BIND[Bind userId to session]
    BIND --> NEXT[Proceed to route handler]

    HAS_BEARER -->|No| STRICT{TEAMS_SSO_STRICT = true?}
    STRICT -->|Yes| DENY_401
    STRICT -->|No| SESSION{Session contains userId?}
    SESSION -->|No| DENY_401
    SESSION -->|Yes| LOAD[Load user from storage by userId]
    LOAD --> EXISTS{User record found?}
    EXISTS -->|No| DENY_401
    EXISTS -->|Yes| BIND
```

**SSO Path — Microsoft Teams Identity.** When the application runs inside the Teams desktop or mobile client, the Teams JavaScript SDK exposes a `getAuthToken()` method that silently retrieves a Microsoft Entra ID access token. This token is a signed JSON Web Token containing the user's object ID, user principal name, display name, and tenant ID as verified claims. The token is attached as a Bearer token on every HTTP request. The server-side `teamsAuth` middleware intercepts this token, fetches the current signing keys from Microsoft's JWKS endpoint, verifies the token signature, validates the audience claim against the registered application client ID, and optionally restricts access to a specific tenant. On successful validation, the JWT claims are used to upsert the user record and bind the session.

**Passwordless Path — Custom Profile Registration.** When the application is accessed outside Teams, the frontend renders a profile registration form. The user provides their corporate email address, full name, professional role, and department. This information is submitted to the `/api/login` endpoint, which creates or updates the user record in the storage layer and binds the user's database ID to an encrypted Express session cookie. On subsequent requests, the session middleware reads the cookie, extracts the `userId`, and loads the full user profile from storage. This path requires no external identity provider and works in any environment.

**Unified Session Contract.** Regardless of which path was used for authentication, every downstream route handler receives a `req.user` object and a `req.isAuthenticated` flag. The AI service, tool orchestrator, and storage layer reference only these normalized fields, making the downstream logic completely agnostic to the authentication method.

---

## 7. Retrieval-Augmented Generation Pipeline

RAG addresses the fundamental limitation of language models: their knowledge is frozen at training time and they have no awareness of organization-specific documents, policies, or proprietary data. By retrieving relevant document fragments at query time and injecting them into the model's context window, the system grounds the AI's responses in factual, current, and domain-specific information.

```mermaid
flowchart LR
    subgraph "Document Ingestion Phase"
        UI_UPLOAD[User uploads document via RAG Knowledge Base dialog]
        UI_UPLOAD --> POST_API[POST /api/documents/ingest]
        POST_API --> STORE_DOC[Persists title, content, metadata to documents table]
    end

    subgraph "Retrieval Phase — executed per user message"
        MSG[User message arrives at AI Service]
        MSG --> SEARCH[storage.searchDocuments — ILIKE keyword search on title and content]
        SEARCH --> CHUNKS[Top matching document records returned]
        CHUNKS --> FORMAT[Format as numbered context blocks with titles]
    end

    subgraph "Prompt Assembly and Inference"
        FORMAT --> SYSTEM_PROMPT[Inject into system prompt as Relevant Knowledge Base Context section]
        SYSTEM_PROMPT --> CONV_HIST[Append full conversation history]
        CONV_HIST --> TOOL_RES[Append tool result payloads if present]
        TOOL_RES --> LLM_CALL[Submit assembled context to LLM provider]
        LLM_CALL --> ANSWER[Role-adapted answer grounded in retrieved documents]
    end
```

The current implementation uses a keyword-based retrieval strategy. Each document stored in the knowledge base is searched using a case-insensitive substring match (`ILIKE`) against both the `title` and `content` fields. Documents where either field contains any word from the user's message are returned as candidate chunks. This approach is computationally inexpensive, requires no external vector database, and is immediately effective for documents with distinctive domain terminology.

A production upgrade path exists to replace keyword retrieval with dense vector retrieval. Document content would be embedded using a sentence transformer model (or the AWS Bedrock Titan Embeddings API), and the resulting embedding vectors stored in a `pgvector`-enabled PostgreSQL extension. At query time, the user message would be embedded using the same model, and a cosine similarity search would retrieve the semantically nearest document fragments regardless of surface-level vocabulary differences.

---

## 8. Topcoder MCP Gateway and Tool Orchestration

The Model Context Protocol (MCP) is an emerging standard for structuring the interface between AI agents and enterprise services. Rather than hardcoding API integrations inside the agent logic, MCP defines a registry of named tools with structured schemas. The agent discovers available tools from the registry and invokes them using a standardized JSON-RPC 2.0 call format.

```mermaid
flowchart TD
    AI_SVC[AI Service — analyzeToolRequirement]
    AI_SVC --> KEYWORD{Trigger keyword detected in user message?}

    KEYWORD -->|project, status, task, milestone| PT[Dispatch project_status tool]
    KEYWORD -->|user, team, member, role, permission| UM[Dispatch user_management tool]
    KEYWORD -->|data, analysis, logs, uptime, performance| DA[Dispatch data_analysis tool]
    KEYWORD -->|No match| SKIP[Skip tool invocation — proceed to synthesis]

    PT --> ORCH[Tool Orchestrator — invokeTool]
    UM --> ORCH
    DA --> ORCH

    ORCH --> MCP_CFG{MCP_GATEWAY_URL configured and MCP_API_KEY is not mock?}

    MCP_CFG -->|Yes| MCP_CALL[POST to MCP Gateway endpoint with JSON-RPC 2.0 payload]
    MCP_CALL --> MCP_RESP{HTTP 200 and result field present?}
    MCP_RESP -->|Yes| RESULT[Return structured result to AI Service]
    MCP_RESP -->|No| FALLBACK[Fallback to local mock — log gateway error]

    MCP_CFG -->|No| MOCK[Execute local mock function — 800ms artificial latency]
    MOCK --> RESULT
    FALLBACK --> RESULT

    RESULT --> DB_AUDIT[Record invocation in tool_invocations table with status and result]
    DB_AUDIT --> RETURN[Return toolName, result, status to AI Service for context assembly]
```

**MCP Gateway Communication.** When the gateway URL is configured, the tool orchestrator constructs a JSON-RPC 2.0 request body containing the method name `tools/call`, the tool name, and a `arguments` object carrying the user's query string. The request is submitted as an HTTP POST to the gateway endpoint with a six-second timeout. The response is expected to contain a `result` field with the structured tool payload. If the gateway returns an HTTP error or a JSON-RPC `error` field, the orchestrator catches the exception and falls back to the local simulation.

**Local Mock Simulation.** Each of the three built-in tools has a corresponding local mock function that returns a realistic, fully-populated data structure indistinguishable from a live gateway response. The `project_status` mock returns a project record with named tasks, completion percentages, assignees, and a velocity score. The `user_management` mock returns a paginated user directory with roles, departments, and permission matrices. The `data_analysis` mock returns request volume trends, average response times, error rates, and diagnostic recommendations. An artificial 800ms delay is introduced in the mock path to simulate real network latency and ensure that the frontend's loading states are exercised correctly.

**Audit Logging.** Every tool invocation — whether it succeeds, fails, or falls back — is recorded in the `tool_invocations` table with its input parameters, result payload, and status. This provides a complete audit trail of which tool calls were made during which conversational turns, enabling operators to diagnose unexpected AI behavior by replaying the exact inputs and outputs.

---

## 9. Role-Based Adaptive Intelligence

The system implements role-based personalization at the prompt level. Rather than training a separate model for each professional role, the AI Service constructs a role-specific instruction block that is prepended to the system prompt at inference time. This instruction block modifies the model's output style, vocabulary, structural format, and technical depth without changing the underlying model weights.

```mermaid
mindmap
    root((Professional Role from User Profile))
        Lead Architect
            System blueprint format
            Component boundary diagrams in prose
            Integration interface specifications
            Performance and scalability metrics
        Data Analyst
            Tabular metric grids
            Statistical distribution summaries
            Error rate and throughput breakdowns
            Trend analysis with period comparisons
        Product Owner
            Sprint board status format
            Milestone completion percentages
            Story point velocity and burn-down
            Delivery risk and timeline projections
        AI Researcher
            Chain-of-thought reasoning traces
            Probabilistic confidence annotations
            Algorithm complexity analysis
            Entropy and information-theoretic framing
        Standard Staff
            Plain language summaries
            Step-by-step procedural guides
            Jargon-free explanations
            Action-oriented recommendations
```

The role-detection logic reads the `role` field from the authenticated user's profile record. This field is populated either from the Teams SSO token's job title claim (when SSO is active) or from the value entered in the profile registration form. The system performs a case-insensitive keyword match against the role string to select the appropriate instruction block. If no role-specific instruction matches, the system defaults to a general professional communication style.

The department field provides a secondary dimension of personalization. An individual with the role of Data Analyst in the IT Security department will receive the same metric-grid formatting style as an analyst in Operations, but the system prompt additionally instructs the model to weight security and compliance terminology more heavily when selecting vocabulary and framing recommendations.

---

## 10. Storage Resilience Architecture

The storage layer is implemented as a dependency-injected interface (`IStorage`) with two concrete implementations: `DrizzleStorage`, which delegates to a PostgreSQL database via the Drizzle ORM, and `MemStorage`, which maintains all data in JavaScript `Map` objects in process memory.

```mermaid
flowchart TD
    STARTUP[Server Startup — server/index.ts] --> TRY[Attempt Drizzle PostgreSQL connection]
    TRY --> CONN_OK{Connection and schema verification successful?}
    CONN_OK -->|Yes| DRIZZLE[Instantiate DrizzleStorage — full ORM persistence]
    CONN_OK -->|No| MEM[Instantiate MemStorage — in-memory fallback]
    DRIZZLE --> INJECT[Inject into storage singleton]
    MEM --> INJECT
    INJECT --> APP[Application serves all routes via IStorage interface]

    APP --> OP[Storage operation called by route handler]
    OP --> DRIZZLE
    OP --> MEM
```

Both implementations expose an identical method signature. Route handlers, the AI service, and the tool orchestrator call methods such as `getUser`, `createConversation`, `createMessage`, `searchDocuments`, and `createToolInvocation` without any knowledge of which concrete implementation is active. This design pattern, derived from the repository pattern in domain-driven design, ensures that the application logic is never coupled to a specific persistence technology.

The `MemStorage` implementation maintains all records in `Map` objects keyed by UUID. Insert operations generate a UUID using `crypto.randomUUID()` and store the record. Query operations iterate the map and apply filter predicates. Search operations perform case-insensitive substring matching. The implementation is not persistent across server restarts, but it is sufficient for development and demonstration environments, and for short-lived production deployments where all users are active within a single server process lifetime.

---

## 11. WebSocket Streaming Protocol

All real-time communication between the frontend and backend occurs over a single persistent WebSocket connection established at the `/ws` path. The connection is shared for both sending user messages and receiving AI-generated content, agent thought events, and error notifications.

```mermaid
sequenceDiagram
    participant FE as Frontend
    participant BE as Backend WebSocket Handler

    FE->>BE: Connect to ws://localhost:5000/ws

    FE->>BE: JSON frame — type: chat_message, conversationId, content, userId

    BE-->>FE: JSON frame — type: message, message object with user role and content

    BE-->>FE: JSON frame — type: stream_chunk, messageId, chunk type: agent_thought, step object
    Note right of FE: Accordion step renders with pulsing indicator

    BE-->>FE: JSON frame — type: stream_chunk, messageId, chunk type: agent_thought, step with observation
    Note right of FE: Step observation badge updates

    BE-->>FE: JSON frame — type: stream_chunk, messageId, chunk type: content, single token string
    Note right of FE: Token appended to message bubble character by character

    BE-->>FE: JSON frame — type: stream_chunk, messageId, chunk type: complete
    Note right of FE: Message bubble finalized, accordion collapses

    BE-->>FE: JSON frame — type: error, message string
    Note right of FE: Toast notification displayed
```

The protocol is intentionally asymmetric. The client sends only `chat_message` frames. The server emits multiple frame types: `message` to confirm receipt of the user's input, `stream_chunk` to deliver progressive content (subdivided into `agent_thought`, `content`, and `complete` subtypes), and `error` for exceptional conditions.

The `agent_thought` frame carries a `step` object with four fields: `category` (one of the five pipeline stage names), `thought` (the internal reasoning text), `action` (the operation dispatched, if any), and `observation` (the result of that operation, populated asynchronously after the action completes). The frontend renders each step as an accordion row. The step appears immediately when its `thought` is available, and the `observation` badge is added when the update arrives. This creates a progressive disclosure pattern that accurately reflects the asynchronous nature of the agent's execution.

---

## 12. Microsoft Entra ID Configuration

Enabling SSO inside Microsoft Teams requires registering a multi-tenant application in Microsoft Entra ID and configuring the Teams app manifest to reference it.

```mermaid
flowchart TD
    A[Open portal.azure.com] --> B[Navigate to Microsoft Entra ID then App Registrations then New Registration]
    B --> C[Set Name to Enterprise AI Assistant Teams Tab]
    C --> D[Set supported account types to Accounts in any organizational directory — Multitenant]
    D --> E[Set Redirect URI to Web — https://YOUR_DOMAIN/api/callback]
    E --> F[Copy Application client ID and Directory tenant ID from Overview page]
    F --> G[Navigate to Expose an API]
    G --> H[Set Application ID URI to api://YOUR_DOMAIN/CLIENT_ID]
    H --> I[Add scope named access_as_user with Admin and users consent]
    I --> J[Add authorized client applications for Teams desktop and mobile clients]
    J --> K[Navigate to API Permissions]
    K --> L[Add Microsoft Graph delegated permissions — User.Read, openid, profile, email, offline_access]
    L --> M[Update manifest.json in the project with CLIENT_ID and YOUR_DOMAIN]
    M --> N[Update .env with TEAMS_APP_CLIENT_ID and TEAMS_ALLOWED_TENANT_ID]
```

The two Teams client application IDs that must be added as authorized clients are `1fec8e78-bce4-4aaf-ab1b-5451cc387264` (Teams desktop and mobile) and `5e3ce6c0-2b1f-4285-8d4b-75ee78787346` (Teams web). Both must be authorized for the `access_as_user` scope under the Application ID URI.

**JWT Claims Mapping.** The token issued by Entra ID contains the following claims that the server-side middleware extracts.

| JWT Claim | Purpose |
|-----------|---------|
| `oid` or `sub` | Stable unique identifier for the user across sessions |
| `preferred_username` or `upn` | The user's corporate email address |
| `name` | The user's display name for profile population |
| `tid` | The tenant identifier, used for optional tenant restriction |
| `aud` | The audience, which must equal the registered TEAMS_APP_CLIENT_ID |
| `exp` | The token expiry timestamp, verified by the JWT library |

---

## 13. AWS Bedrock and IAM Configuration

AWS Bedrock is the primary LLM provider. The service exposes foundation models through a unified API that supports both synchronous invocation and asynchronous streaming. The AI Service uses the streaming endpoint to receive tokens progressively and relay them over the WebSocket connection.

**IAM Policy.** The IAM user or role executing the application must be granted the following permissions at minimum.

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

**Supported Models.** The application supports four Bedrock foundation models. The active model is selected by the `BEDROCK_MODEL_ID` environment variable or defaults to `amazon.titan-text-express-v1`.

| Model Identifier | Characteristics |
|-----------------|-----------------|
| amazon.titan-text-express-v1 | Default — cost-effective, supports streaming, suitable for most enterprise queries |
| amazon.titan-text-lite-v1 | Fastest — lower latency, appropriate for short factual responses |
| anthropic.claude-3-haiku-20240307-v1:0 | Balanced — higher reasoning quality with moderate latency |
| anthropic.claude-3-sonnet-20240229-v1:0 | Premium — highest quality reasoning, suitable for complex analysis tasks |

**Model Access.** Foundation models in Bedrock are not enabled by default. Each model must be explicitly enabled in the Bedrock console under Model Access for the target AWS region before the application can invoke it.

---

## 14. Environment Variables Reference

The following table documents every environment variable recognized by the application.

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `DATABASE_URL` | Yes | None | PostgreSQL connection string in the format `postgresql://user:password@host:port/database` |
| `SESSION_SECRET` | Yes | None | A cryptographically random string of at least 32 characters used to sign session cookies |
| `TEAMS_APP_CLIENT_ID` | SSO only | None | The Application (client) ID from the Azure App Registration |
| `TEAMS_ALLOWED_TENANT_ID` | No | None | If set, restricts access to users from this specific Entra ID tenant |
| `TEAMS_SSO_STRICT` | No | false | When true, rejects any request that does not carry a valid Teams SSO Bearer token |
| `LLM_PROVIDER` | No | mock | Selects the LLM backend. Accepted values are `mock`, `bedrock`, and `openai` |
| `AWS_ACCESS_KEY_ID` | Bedrock only | None | AWS IAM access key with Bedrock InvokeModel permissions |
| `AWS_SECRET_ACCESS_KEY` | Bedrock only | None | AWS IAM secret key corresponding to the access key above |
| `AWS_REGION` | Bedrock only | us-east-1 | AWS region where Bedrock models are enabled |
| `OPENAI_API_KEY` | OpenAI only | None | OpenAI platform API key for GPT-4o access |
| `MCP_GATEWAY_URL` | No | None | Base URL of the Topcoder MCP Gateway, for example `https://api.topcoder.com/mcp` |
| `MCP_API_KEY` | No | mock | Authorization key for the MCP Gateway. Set to a value beginning with `mock` to force local simulation |
| `PORT` | No | 5000 | TCP port on which the Express server listens |

---

## 15. Component Structure

### TypeScript Backend

| File | Responsibility |
|------|---------------|
| `server/index.ts` | Application bootstrap, middleware registration, server listen |
| `server/routes.ts` | REST route definitions and WebSocket upgrade handler |
| `server/replitAuth.ts` | Custom session management and `/api/login` passwordless endpoint |
| `server/middleware/teamsAuth.ts` | Azure AD JWT validation middleware with JWKS verification |
| `server/storage.ts` | `IStorage` interface definition, `DrizzleStorage` and `MemStorage` implementations, `ResilientStorage` factory |
| `server/db.ts` | Drizzle ORM client instantiation against the Neon or local PostgreSQL endpoint |
| `server/services/agentState.ts` | `AgentStateManager` class — step registration, thought and observation recording, state serialization |
| `server/services/aiService.ts` | `AIService` class — five-stage pipeline orchestration, RAG context assembly, LLM provider switching, token streaming |
| `server/services/toolOrchestrator.ts` | `ToolOrchestrator` class — MCP Gateway client, keyword-to-tool mapping, mock tool implementations, audit logging |
| `server/vite.ts` | Vite development server proxy integration for hot module replacement |

### Python Backend

| File | Responsibility |
|------|---------------|
| `server_py/main.py` | FastAPI application instantiation, CORS configuration, REST route handlers, WebSocket endpoint |
| `server_py/auth.py` | Azure AD token validation using PyJWT, session-based user context extraction |
| `server_py/database.py` | SQLAlchemy model definitions, session factory, CRUD operation implementations |
| `server_py/agent_state.py` | Python implementation of `AgentStateManager`, step data class definitions |
| `server_py/ai_service.py` | Python AI orchestrator using Boto3 for Bedrock streaming, LangChain for chain composition |
| `server_py/tool_orchestrator.py` | Python MCP Gateway client with `requests` library, mock tool functions with 800ms sleep |
| `server_py/requirements.txt` | Pinned Python package dependencies |

### React Frontend

| File | Responsibility |
|------|---------------|
| `client/src/App.tsx` | Root component — renders `Landing` when unauthenticated, `Home` when authenticated |
| `client/src/pages/Landing.tsx` | Glassmorphism profile registration form with animated background |
| `client/src/pages/Home.tsx` | Main workspace shell — sidebar, RAG knowledge base dialog, Teams status bar |
| `client/src/components/layout/Header.tsx` | Top navigation bar with user avatar, role badge, and department badge |
| `client/src/components/chat/ChatInterface.tsx` | Primary chat area — renders messages, thought accordion, and streaming indicator |
| `client/src/components/chat/ChatMessage.tsx` | Individual message bubble with markdown rendering and tool result card attachment |
| `client/src/components/chat/ChatInput.tsx` | Text input bar with send button and streaming stop button |
| `client/src/components/sidebar/ChatHistorySidebar.tsx` | Scrollable list of past conversations with create and search controls |
| `client/src/hooks/useAuth.ts` | React Query hook that fetches and caches the current user from `/api/auth/user` |
| `client/src/hooks/useTeams.tsx` | Teams SDK initialization hook that retrieves and stores the SSO Bearer token |
| `client/src/hooks/useWebSocket.ts` | WebSocket connection lifecycle manager with automatic reconnection |

---

## 16. API Endpoints Reference

| Method | Path | Auth Required | Description |
|--------|------|--------------|-------------|
| POST | `/api/login` | None | Creates or updates a user record from the submitted profile data and establishes a session |
| GET | `/api/logout` | Session | Destroys the current session and redirects to the root path |
| GET | `/api/auth/user` | Session or SSO | Returns the full profile of the currently authenticated user |
| GET | `/api/conversations` | Session or SSO | Returns all conversations owned by the authenticated user, ordered by last update |
| POST | `/api/conversations` | Session or SSO | Creates a new conversation with an auto-generated title |
| GET | `/api/conversations/:id/messages` | Session or SSO | Returns all messages in the specified conversation, ordered by creation time |
| GET | `/api/conversations/search` | Session or SSO | Searches conversation titles using the `q` query parameter |
| POST | `/api/documents/ingest` | Session or SSO | Ingests a document into the RAG knowledge base with title, content, and optional metadata |
| GET | `/api/documents/search` | Session or SSO | Searches the knowledge base using the `q` query parameter |
| WebSocket | `/ws` | Session or SSO | Bidirectional real-time channel for chat messages and AI streaming |

---

## 17. Teams App Manifest and Deployment

The `manifest.json` file at the project root defines the application's identity within the Microsoft Teams app catalog. It conforms to the Teams manifest schema version 1.16 and declares a single static tab that renders the application's frontend in a full-screen personal tab context.

Before packaging the manifest for upload, two placeholder values must be replaced with real deployment-specific values. The string `<<YOUR_DOMAIN>>` must be replaced with the publicly accessible hostname where the application is hosted, for example `enterprise-ai.azurewebsites.net`. The string `<<TEAMS_APP_CLIENT_ID>>` must be replaced with the Application (client) ID from the Azure App Registration.

The `webApplicationInfo` section of the manifest links the Teams app to the Entra ID registration. The `resource` field must exactly match the Application ID URI configured in the Expose an API section of the Azure portal: `api://YOUR_DOMAIN/CLIENT_ID`. A mismatch between these values is the most common cause of SSO token validation failures.

To publish the application to Teams, create a ZIP archive containing exactly three files: `manifest.json`, `color.png` (192x192 pixel full-color icon), and `outline.png` (32x32 pixel transparent outline icon). Upload this archive through the Microsoft Teams Admin Center under Manage Apps, or use the Developer Portal for Teams for individual developer publishing.

---

## 18. Local Development and Quick Start

**Prerequisites.** Node.js version 18 or higher and npm version 9 or higher are required. Python 3.10 or higher is required only if the Python backend is used.

**Installation.** Clone the repository, navigate to the `TeamsAIEmbed` directory, and install Node.js dependencies.

```bash
git clone https://github.com/shsaish006/TeamAiEmbed.git
cd TeamAiEmbed/TeamsAIEmbed
npm install --legacy-peer-deps
```

**Configuration.** Copy the `.env.example` file to `.env` and populate the required values. For local development with the mock LLM provider, only `DATABASE_URL` and `SESSION_SECRET` are strictly required. Setting `LLM_PROVIDER=mock` allows the application to operate without any AWS or OpenAI credentials.

**Running the Development Server.** The single `npm run dev` command starts the Express backend on port 5000 and the Vite development server in proxy mode. The application is accessible at `http://localhost:5000`.

**Database Initialization.** If a PostgreSQL database is configured, the Drizzle ORM schema must be pushed to create the required tables before the first run.

```bash
npx drizzle-kit push
```

If no database is configured, the application automatically uses the in-memory storage fallback and no database setup is required.

---

## 19. Production Deployment

**Build Process.** The production build compiles the React frontend into optimized static assets and bundles the TypeScript Express server into a single JavaScript file. Both outputs are placed in the `dist/` directory. The Express server then serves both the API routes and the static frontend assets from the same process on the same port.

**Container Deployment.** The application is designed to be containerized as a single Docker image using a multi-stage build. The first stage installs all dependencies and executes the build. The second stage copies only the compiled `dist/` directory and the production dependency manifest, resulting in a minimal final image. The container exposes port 5000 and expects all environment variables to be injected through the container runtime environment, not baked into the image.

**Production Configuration Checklist.** Before deploying to production, the following configuration items must be verified.

| Item | Requirement |
|------|------------|
| `TEAMS_SSO_STRICT` | Set to `true` to block all non-Teams requests |
| `SESSION_SECRET` | Must be a unique random value of at least 32 characters, not the development placeholder |
| `DATABASE_URL` | Must point to a persistent database, not a local development instance |
| `LLM_PROVIDER` | Set to `bedrock` or `openai` — the mock provider is not appropriate for production |
| `manifest.json` | Both `<<YOUR_DOMAIN>>` placeholders must be replaced with the live domain |
| TLS | The application domain must be served over HTTPS — Teams SSO will not function over plain HTTP |
| Bedrock model access | Required models must be explicitly enabled in the AWS Bedrock console for the target region |

---

## Technology Stack Summary

| Layer | Technology | Version |
|-------|-----------|---------|
| Frontend framework | React | 18 |
| Build tool | Vite | 5 |
| UI component library | Shadcn UI with Radix primitives | Latest |
| CSS framework | Tailwind CSS | 3 |
| Teams integration | @microsoft/teams-js | 2.53 |
| Server-side state | React Query (TanStack Query) | 5 |
| TypeScript runtime | Express.js with tsx | 4 |
| Python runtime | FastAPI with Uvicorn | 0.110 |
| TypeScript ORM | Drizzle ORM | Latest |
| Python ORM | SQLAlchemy | 2.0 |
| Database | PostgreSQL via Neon serverless or local instance | 15+ |
| Primary LLM | AWS Bedrock — Amazon Titan Text Express | v1 |
| Fallback LLM | OpenAI GPT-4o | Latest |
| Development LLM | Built-in streaming mock with role-adaptive output | Internal |
| Tool orchestration | Topcoder MCP Gateway — JSON-RPC 2.0 | Internal |
| Authentication | Microsoft Entra ID SSO plus custom passwordless session | — |
| Real-time transport | WebSocket via the ws library | 8 |
| Schema validation | Zod with drizzle-zod integration | Latest |
| Python LLM integration | LangChain with langchain-aws | 0.1 |
| Python HTTP client | requests | 2.31 |

---

*Enterprise AI Assistant — Microsoft Teams Tab Application. Built for the Topcoder Challenge: AI Agent Embedding in Microsoft Teams.*