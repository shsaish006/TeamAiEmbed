import os
import json
import boto3
from sqlalchemy.orm import Session
from server_py.database import get_conversation_messages, search_documents, update_message
from server_py.tool_orchestrator import tool_orchestrator

LLM_PROVIDER = os.getenv("LLM_PROVIDER", "mock")

# Initialize Bedrock Runtime Client
bedrock_client = None
if LLM_PROVIDER == "bedrock":
    try:
        bedrock_client = boto3.client(
            service_name="bedrock-runtime",
            region_name=os.getenv("AWS_REGION", "us-east-1"),
            aws_access_key_id=os.getenv("AWS_ACCESS_KEY_ID"),
            aws_secret_access_key=os.getenv("AWS_SECRET_ACCESS_KEY")
        )
    except Exception as e:
        print("Failed to initialize AWS Bedrock client:", e)

class AIService:
    async def process_message(
        self,
        db: Session,
        user_message: str,
        conversation_id: str,
        message_id: str,
        on_stream_chunk
    ):
        try:
            # 1. Fetch conversational history / memory
            history_msgs = get_conversation_messages(db, conversation_id)
            conversation_history = []
            for m in history_msgs:
                if not m.is_streaming:
                    conversation_history.append({
                        "role": m.role,
                        "content": m.content
                    })

            # 2. Perform Advanced RAG Search
            await on_stream_chunk({
                "type": "tool_status",
                "status": "Searching RAG knowledge base..."
            })
            
            relevant_docs = search_documents(db, user_message)
            rag_context = ""
            if len(relevant_docs) > 0:
                rag_context = "\n\nRelevant Context retrieved from Knowledge Base:\n" + \
                    "\n\n".join([f"[Doc {idx+1}] {doc.title}: {doc.content}" for idx, doc in enumerate(relevant_docs)]) + "\n"

            # Append current user prompt along with RAG context
            full_user_prompt = user_message + rag_context
            conversation_history.append({
                "role": "user",
                "content": full_user_prompt
            })

            # 3. Analyze if tools are needed
            tool_analysis = self._analyze_tool_requirement(user_message)
            tool_results = []
            
            if tool_analysis["needs_tools"]:
                await on_stream_chunk({
                    "type": "tool_status",
                    "status": f"Thinking... Invoking Tools: [{', '.join(tool_analysis['tools'])}]"
                })

                # Invoke tools
                for tool_name in tool_analysis["tools"]:
                    res = await tool_orchestrator.invoke_tool(db, tool_name, user_message, message_id)
                    tool_results.append(res)
                
                # Add tool results to conversation history context for LLM synthesis
                if len(tool_results) > 0:
                    tool_context = [{"toolName": r["toolName"], "result": r["result"]} for r in tool_results]
                    conversation_history.append({
                        "role": "assistant",
                        "content": f"Tool Execution Results: {json.dumps(tool_context)}"
                    })

            # 4. Generate streaming responses
            await on_stream_chunk({
                "type": "tool_status",
                "status": "Formulating final answer..."
            })

            full_response = ""

            # AWS Bedrock Titan Stream Inference
            if LLM_PROVIDER == "bedrock" and bedrock_client:
                titan_model_id = "amazon.titan-text-express-v1"
                
                history_text = "\n\n".join([f"{'User' if m['role']=='user' else 'Bot'}: {m['content']}" for m in conversation_history])
                prompt = f"System: You are an enterprise AI assistant embedded inside Microsoft Teams. Synthesize the user request using the provided context and tool results. Maintain a helpful, brief, and business-focused tone.\n\n{history_text}\n\nBot:"
                
                body = json.dumps({
                    "inputText": prompt,
                    "textGenerationConfig": {
                        "maxTokenCount": 1024,
                        "temperature": 0.7,
                        "topP": 0.9,
                        "stopSequences": ["User:"]
                    }
                })

                try:
                    response = bedrock_client.invoke_model_with_response_stream(
                        modelId=titan_model_id,
                        contentType="application/json",
                        accept="application/json",
                        body=body
                    )
                    
                    for event in response.get("body"):
                        chunk = event.get("chunk")
                        if chunk:
                            decoded = json.loads(chunk.get("bytes").decode("utf-8"))
                            text = decoded.get("outputText", "")
                            if text:
                                full_response += text
                                await on_stream_chunk({
                                    "type": "content",
                                    "content": text
                                })
                                
                except Exception as bedrock_err:
                    print("AWS Bedrock streaming failed, falling back:", bedrock_err)
                    raise bedrock_err

            # OpenAI Stream Inference
            elif LLM_PROVIDER == "openai" and os.getenv("OPENAI_API_KEY") and not os.getenv("OPENAI_API_KEY").startswith("mock"):
                from openai import OpenAI
                client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))
                
                messages_param = [
                    {"role": "system", "content": "You are an enterprise AI assistant integrated into a Microsoft Teams Tab. You have access to a RAG knowledge base and internal tools. Summarize tool results and knowledge contexts naturally. Be concise, expert, and professional."}
                ]
                for m in conversation_history:
                    messages_param.append({
                        "role": "user" if m["role"] == "user" else "assistant",
                        "content": m["content"]
                    })
                    
                stream = client.chat.completions.create(
                    model="gpt-4o",
                    messages=messages_param,
                    stream=True,
                    max_tokens=1000
                )
                
                for chunk in stream:
                    delta_content = chunk.choices[0].delta.content
                    if delta_content:
                        full_response += delta_content
                        await on_stream_chunk({
                            "type": "content",
                            "content": delta_content
                        })

            # Premium Mock Streaming Fallback (highly interactive)
            else:
                mock_text = "Here is what I accomplished for you:\n\n"
                
                if len(relevant_docs) > 0:
                    mock_text += f"📚 **RAG Search Insights**:\nFound relevant documentation on **\"{relevant_docs[0].title}\"**. Based on our knowledge base: *\"{relevant_docs[0].content[:120]}...\"*\n\n"
                    
                if len(tool_results) > 0:
                    tool_names = ", ".join([r["toolName"] for r in tool_results])
                    mock_text += f"⚙️ **MCP Tools Executed**: Successfully queried **[{tool_names}]** via Topcoder MCP Gateway.\n\n"
                    
                    for r in tool_results:
                        if r["toolName"] == "project_status":
                            mock_text += f"📊 **Project Status**: The project *\"{r['result']['projectName']}\"* is currently **{r['result']['status']}** ({r['result']['progress']}% complete). {r['result']['tasksCompleted']}/{r['result']['tasksTotal']} tasks have been finalized.\n\n"
                        elif r["toolName"] == "user_management":
                            mock_text += f"👥 **User Management**: I located {r['result']['totalUsers']} profiles in this tenant. There are currently **{r['result']['activeUsers']} active users** and {r['result']['adminUsers']} administrator accounts configured.\n\n"
                        elif r["toolName"] == "data_analysis":
                            mock_text += f"📈 **Data Performance**: Average server response latency is **{r['result']['summary']['averageResponseTime']}ms** with an exceptionally low error rate of **{(r['result']['summary']['errorRate'] * 100):.3f}%**.\n\n"
                else:
                    mock_text += "I'm your RAG-enabled Enterprise Python AI Assistant! You can ask me to search documents (e.g. upload documents in the tab UI and query them) or trigger MCP tools such as checking project metrics, user counts, or server logs. What would you like me to do?"

                # Emulate word-by-word streaming
                words = mock_text.split(" ")
                for i in range(0, len(words), 3):
                    chunk_str = " ".join(words[i:i+3]) + " "
                    full_response += chunk_str
                    await on_stream_chunk({
                        "type": "content",
                        "content": chunk_str
                    })
                    import asyncio
                    await asyncio.sleep(0.15)

            # Update final synthesized message content in SQL Database
            update_message(db, message_id, {
                "content": full_response,
                "is_streaming": False
            })

            await on_stream_chunk({
                "type": "complete",
                "messageId": message_id
            })

        except Exception as e:
            print("Python AI processing error, returning fallback message:", e)
            friendly_err = "I apologize, but I encountered a communication error with our AI models. Please configure your AWS Bedrock or OpenAI API keys in the `.env` file to execute real-time production inference."
            
            update_message(db, message_id, {
                "content": friendly_err,
                "is_streaming": False
            })
            
            await on_stream_chunk({
                "type": "content",
                "content": friendly_err
            })
            await on_stream_chunk({
                "type": "complete",
                "messageId": message_id
            })

    def _analyze_tool_requirement(self, message: str) -> dict:
        lower_msg = message.lower()
        tools = []
        
        if any(w in lower_msg for w in ["project", "status", "metric", "task"]):
            tools.append("project_status")
        if any(w in lower_msg for w in ["user", "team", "member", "role"]):
            tools.append("user_management")
        if any(w in lower_msg for w in ["data", "analysis", "report", "uptime", "log"]):
            tools.append("data_analysis")
            
        return {
            "needs_tools": len(tools) > 0,
            "tools": tools,
            "reasoning": f"Detected requests for {tools} based on keywords" if tools else "No tools needed"
        }

ai_service = AIService()
