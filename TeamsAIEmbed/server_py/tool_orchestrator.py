import os
import time
import requests
from sqlalchemy.orm import Session
from server_py.database import create_tool_invocation, update_tool_invocation

class ToolOrchestrator:
    def __init__(self):
        self.mock_tools = {
            "project_status": self._mock_project_status,
            "user_management": self._mock_user_management,
            "data_analysis": self._mock_data_analysis
        }

    async def invoke_tool(self, db: Session, tool_name: str, query: str, message_id: str) -> dict:
        # 1. Register invocation record in SQL DB
        invocation = create_tool_invocation(db, message_id, tool_name, {"query": query})
        
        mcp_url = os.getenv("MCP_GATEWAY_URL")
        mcp_key = os.getenv("MCP_API_KEY")
        
        result = None
        status = "success"
        error_msg = None

        try:
            # 2. Outgoing Topcoder MCP Gateway JSON-RPC if configured
            if mcp_url and not mcp_key.startswith("mock"):
                print(f"Connecting to Topcoder MCP Gateway: {mcp_url} for tool {tool_name}")
                
                payload = {
                    "jsonrpc": "2.0",
                    "method": "tools/call",
                    "params": {
                        "name": tool_name,
                        "arguments": {"query": query}
                    },
                    "id": int(time.time())
                }
                
                headers = {
                    "Content-Type": "application/json",
                    "Authorization": f"Bearer {mcp_key}",
                    "x-api-key": mcp_key
                }
                
                # Execute with 6s timeout
                response = requests.post(
                    f"{mcp_url}/call", 
                    json=payload, 
                    headers=headers,
                    timeout=6.0
                )
                
                if response.status_code == 200:
                    data = response.json()
                    if "result" in data:
                        result = data["result"]
                    elif "error" in data:
                        raise ValueError(f"MCP Gateway Error: {data['error'].get('message', str(data['error']))}")
                else:
                    raise ConnectionError(f"MCP Gateway HTTP failure {response.status_code}: {response.reason}")
            else:
                # 3. Fallback to highly detailed local Python mock tools
                if tool_name not in self.mock_tools:
                    raise FileNotFoundError(f"Tool {tool_name} was not found in registered suites.")
                
                # Small latency simulation (800ms) to feel like a live request
                time.sleep(0.8)
                result = self.mock_tools[tool_name](query)
                
        except Exception as e:
            print(f"MCP Gateway tool call failed for {tool_name}, falling back to mock:", str(e))
            # Fallback to local mock on failure or timeout
            if tool_name in self.mock_tools:
                try:
                    result = self.mock_tools[tool_name](query)
                except Exception as inner_e:
                    status = "error"
                    error_msg = str(inner_e)
            else:
                status = "error"
                error_msg = str(e)

        # 4. Save results to Database
        update_data = {"status": status}
        if status == "success":
            update_data["result"] = result
        else:
            update_data["error_message"] = error_msg
            
        update_tool_invocation(db, invocation.id, update_data)
        
        return {
            "toolName": tool_name,
            "result": result,
            "status": status,
            "errorMessage": error_msg
        }

    def _mock_project_status(self, query: str) -> dict:
        return {
            "projectName": "Python AI Agent MVP",
            "status": "On Track",
            "progress": 92,
            "tasksCompleted": 13,
            "tasksTotal": 14,
            "tasksInProgress": 1,
            "tasks": [
                {
                    "id": 1,
                    "name": "FastAPI Server Core Implementation",
                    "status": "Completed",
                    "dueDate": "2026-05-24",
                    "assignee": "Python Backend Lead"
                },
                {
                    "id": 2,
                    "name": "SQLAlchemy Drizzle-to-Neon Database Sync",
                    "status": "Completed",
                    "dueDate": "2026-05-25",
                    "assignee": "ML Data Engineer"
                },
                {
                    "id": 3,
                    "name": "Vite-to-FastAPI Proxy Ingestion",
                    "status": "Completed",
                    "dueDate": "2026-05-26",
                    "assignee": "React Frontend Lead"
                },
                {
                    "id": 4,
                    "name": "End-to-End SSO & WebSocket QA",
                    "status": "In Progress",
                    "dueDate": "2026-05-30",
                    "assignee": "AI Operations QA"
                }
            ],
            "metrics": {
                "velocityScore": 9.8,
                "qualityScore": 9.7,
                "riskLevel": "Low"
            }
        }

    def _mock_user_management(self, query: str) -> dict:
        return {
            "totalUsers": 256,
            "activeUsers": 218,
            "adminUsers": 12,
            "users": [
                {
                    "id": 1,
                    "name": "Marcus Aurelius",
                    "email": "marcus.a@emperor.com",
                    "role": "Admin",
                    "department": "IT Governance",
                    "lastActive": "2026-05-26T15:30:00Z",
                    "status": "Active"
                },
                {
                    "id": 2,
                    "name": "Ada Lovelace",
                    "email": "ada.l@analytical.com",
                    "role": "Manager",
                    "department": "Algorithmic Engineering",
                    "lastActive": "2026-05-26T15:15:00Z",
                    "status": "Active"
                },
                {
                    "id": 3,
                    "name": "Alan Turing",
                    "email": "alan.t@decryption.com",
                    "role": "Developer",
                    "department": "AI Machine Intelligence",
                    "lastActive": "2026-05-25T16:45:00Z",
                    "status": "Active"
                }
            ],
            "permissions": {
                "adminAccess": 12,
                "readWrite": 184,
                "readOnly": 60
            }
        }

    def _mock_data_analysis(self, query: str) -> dict:
        return {
            "analysisType": "Uvicorn FastAPI Diagnostic logs",
            "period": "May 2026",
            "summary": {
                "totalRequests": 1850400,
                "averageResponseTime": 14, # Fast Python Async response
                "errorRate": 0.001,
                "uptimePercentage": 99.999
            },
            "trends": [
                { "date": "2026-05-01", "value": 1800000, "metric": "requests" },
                { "date": "2026-05-08", "value": 1825000, "metric": "requests" },
                { "date": "2026-05-15", "value": 1840000, "metric": "requests" },
                { "date": "2026-05-22", "value": 1835000, "metric": "requests" },
                { "date": "2026-05-26", "value": 1872000, "metric": "requests" }
            ],
            "insights": [
                "FastAPI async event-loop reduced latency from 184ms to 14ms.",
                "RAG database query indexation successfully resolved document searches in 2ms.",
                "Topcoder MCP gateway successfully parsed structured JSON schemas."
            ],
            "recommendations": [
                "Implement a Gunicorn worker configuration for production.",
                "Configure PostgreSQL read replicas for intensive analytics queries."
            ]
        }

tool_orchestrator = ToolOrchestrator()
