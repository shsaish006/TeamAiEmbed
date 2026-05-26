# Enterprise AI Assistant Tab: Architecture, Security & Operations Guide

Welcome to the comprehensive technical documentation for the **Enterprise Microsoft Teams AI Assistant Tab**. This application leverages **AWS Bedrock**, **LangChain JS**, **Topcoder MCP Gateway**, and **Neon PostgreSQL** to deliver real-time RAG (Retrieval-Augmented Generation) and tool orchestration within Microsoft Teams.

---

## 1. System Architecture

The application is built on a modern decoupled architecture designed for secure token authentication, low-latency streaming via WebSockets, and pluggable tool-use.

```mermaid
graph TD
    subgraph MS Teams Client
        UI[React Tab UI] --> |Initialize & SSO| SDK[Teams JS SDK]
        UI --> |Real-time Chats| WS[WS Connection /ws]
        UI --> |RAG upload / fetch| API[REST APIs /api/*]
    end

    subgraph Node.js Backend Server
        WS_Srv[WebSocket Server] --> Auth[SSO / Auth Validation]
        API_Srv[Express Router] --> Auth
        Auth --> |Query / Ingest| DB[Neon PostgreSQL]
        
        subgraph Agent Orchestrator
            AI_Srv[Modular AI Service] --> |RAG Context Lookup| DB
            AI_Srv --> |Inference Prompt| Bedrock[AWS Bedrock Runtime]
            AI_Srv --> |Tool Calls| MCP_Orch[Tool Orchestrator]
        end
    end

    subgraph External Services
        MCP_Orch --> |JSON-RPC HTTP POST| Topcoder[Topcoder MCP Gateway]
        Entra[Microsoft Entra ID] --> |Validate Keys| Auth
    end
```

### Data Flow for User Request (RAG + MCP Tool Execution)
1. **SSO Hook**: The React frontend initializes the Microsoft Teams SDK, triggers `getAuthToken()`, and secures a Microsoft Entra ID JWT.
2. **REST / WS Handshake**: The frontend opens a WebSocket connection or issues REST calls, passing the JWT in the `Authorization: Bearer <token>` header.
3. **SSO Validation Middleware**: The backend decodes the token, fetches signing keys from Microsoft's public endpoints, checks tenant ownership (`tid`), and authenticates the user, caching their profile in the database.
4. **RAG Hook**: When the user enters a prompt, the **AI Service** queries PostgreSQL for matching document chunks.
5. **LLM Orchestration**: The prompt, conversation history, and RAG context are parsed. If keywords require a tool, the **Tool Orchestrator** calls the Topcoder MCP Gateway JSON-RPC endpoint.
6. **Token Streaming**: While the tool results compile, "Thinking..." statuses stream to the UI. Once evaluated, final synthesized responses stream token-by-token using WebSockets.

---

## 2. Security and IAM Configuration

### A. Microsoft Entra ID (Azure AD) App Registration
To configure SSO inside Microsoft Teams, you must register a Multi-Tenant Application:
1. Navigate to **Azure Portal > Microsoft Entra ID > App Registrations**.
2. Click **New Registration**:
   - Supported account types: **Accounts in any organizational directory (Any Microsoft Entra ID tenant - Multitenant)**.
   - Redirect URI: Select **Web** and input `https://<YOUR_DOMAIN>/api/callback`.
3. Configure **Expose an API**:
   - Set the Application ID URI: `api://<YOUR_DOMAIN>/<CLIENT_ID>`.
   - Add a scope: `access_as_user` (Who can consent: Admins and users).
   - Authorized client applications: Add Teams clients (`1fec8e78-bce4-4aaf-ab1b-5451cc387264` and `5e3ce6c0-2b1f-4285-8d4b-75ee78787346`) with scope `api://<YOUR_DOMAIN>/<CLIENT_ID>/access_as_user`.
4. Configure **API Permissions**:
   - Add `Microsoft Graph > User.Read` and `openid`, `profile`, `email`, `offline_access`.

### B. AWS IAM Configuration (AWS Bedrock access)
The AI agent interacts with AWS Bedrock. Create a dedicated IAM user or role with the following policy:

```json
{
    "Version": "2012-10-17",
    "Statement": [
        {
            "Sid": "BedrockInference",
            "Effect": "Allow",
            "Action": [
                "bedrock:InvokeModel",
                "bedrock:InvokeModelWithResponseStream"
            ],
            "Resource": [
                "arn:aws:bedrock:*:*:foundation-model/amazon.titan-text-express-v1",
                "arn:aws:bedrock:*:*:foundation-model/anthropic.claude-3-*"
            ]
        }
    ]
}
```

Ensure AWS Access Key ID, Secret Key, and Region are exposed via your hosting environment.

---

## 3. Environment Variables Configuration

Deploy the following configuration variables inside a Secure Key Store (Azure Key Vault, AWS Secrets Manager, or Replit secrets):

| Variable Name | Description | Example / Default |
| :--- | :--- | :--- |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://user:pass@host:5432/db` |
| `SESSION_SECRET` | Secret key for Express session cookie signing | `your-random-32-char-key` |
| `TEAMS_APP_CLIENT_ID` | Entra ID App Application (Client) ID | `e932314a-579c-45fb-a5fc-eb69d2d09dfb` |
| `TEAMS_ALLOWED_TENANT_ID` | Restricts access to a single corporate tenant | `Optional` |
| `TEAMS_SSO_STRICT` | Force block if Teams token is absent | `false` (set `true` in prod) |
| `LLM_PROVIDER` | LLM backend (options: `bedrock`, `openai`, `mock`) | `mock` (dev) / `bedrock` (prod) |
| `AWS_ACCESS_KEY_ID` | AWS credential key for Bedrock | `your-key` |
| `AWS_SECRET_ACCESS_KEY`| AWS credential secret for Bedrock | `your-secret` |
| `AWS_REGION` | AWS Region hosting Bedrock models | `us-east-1` |
| `MCP_GATEWAY_URL` | Topcoder MCP Gateway Endpoint | `https://api.topcoder.com/mcp` |
| `MCP_API_KEY` | Topcoder secure authorization header key | `mcp-api-secret-key` |

---

## 4. Deployment Instructions

### Local Development / Quick Start
1. Ensure Node.js (v18+) is installed.
2. Install packages:
   ```bash
   npm install --legacy-peer-deps
   ```
3. Run the application:
   ```bash
   npm run dev
   ```
4. Access the portal locally on `http://localhost:5000`.

### Production Deployment (AWS ECS / Container)
The application compiles frontend assets to a static build served by the Express backend, enabling deployment as a single container.

1. **Build Assets**:
   ```bash
   npm run build
   ```
2. **Dockerfile**:
   Create a standard multi-stage build running `node dist/index.js` on port `5000`.
3. **Database Setup**:
   Ensure PostgreSQL server has tables initialized by running migrations:
   ```bash
   npx drizzle-kit push
   ```

---

## 5. User Guide

### 📚 Getting Started with RAG Knowledge Ingestion
1. Open the **AI Assistant Hub** in Teams.
2. Click the **"RAG Knowledge Base"** button at the top.
3. Upload a `.txt` or `.md` document (e.g. `release_notes.txt`) or paste text chunks.
4. Click **"Ingest Data"** to automatically vectorize and index the document.
5. In the chat input, ask **"What are the release notes for Q4?"** and watch the AI search the database and synthesise answers!

### ⚙️ Invoking External MCP Tools
- Type **"Show current project status"** to query Topcoder MCP's Project Status tool.
- Type **"Give me total user counts"** to trigger the User Management tool.
- Type **"Analyze server performance logs"** to fetch performance indicators.
- During tool processing, the UI will display real-time thoughts: *`Thinking... Invoking Tools: [project_status]`*.
- You can click the **"Stop"** button to immediately interrupt active reasoning.
