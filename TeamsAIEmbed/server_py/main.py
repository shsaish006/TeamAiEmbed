import os
import json
from fastapi import FastAPI, Depends, Request, Response, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.responses import RedirectResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.sessions import SessionMiddleware
from sqlalchemy.orm import Session
from dotenv import load_dotenv

load_dotenv()

from server_py.database import (
    init_db, get_db, get_user_conversations, get_conversation,
    create_conversation, get_conversation_messages, create_message,
    search_conversations, create_document, search_documents, upsert_user
)
from server_py.auth import get_current_user
from server_py.ai_service import ai_service

app = FastAPI(title="Enterprise AI Assistant Backend", version="1.0.0")

# 1. Mount Session Middleware for cookie sessions (matching Express getSession)
app.add_middleware(
    SessionMiddleware,
    secret_key=os.getenv("SESSION_SECRET", "enterprise_session_secret_128_bit_key"),
    session_cookie="session",
    max_age=7 * 24 * 60 * 60, # 1 week
    same_site="lax",
    https_only=False
)

# Initialize database tables on startup
@app.on_event("startup")
def on_startup():
    init_db()

# ------------------------------------------------------------------------------
# REST API ENDPOINTS
# ------------------------------------------------------------------------------

@app.post("/api/login")
async def login(request: Request, db: Session = Depends(get_db)):
    """Passwordless custom user profile login bypass."""
    try:
        body = await request.json()
        email = body.get("email")
        if not email:
            raise HTTPException(status_code=400, detail="Email is required to sign in.")
            
        custom_user = {
            "email": email.strip(),
            "firstName": body.get("firstName", "Teams").strip(),
            "lastName": body.get("lastName", "User").strip(),
            "role": body.get("role", "Standard Staff").strip(),
            "department": body.get("department", "Operations").strip(),
            "profileImageUrl": None
        }
        
        db_user = upsert_user(db, custom_user)
        request.session["userId"] = db_user.id
        print(f"Custom user logged in via dev Python session: {db_user.email} ({db_user.role})")
        return {
            "id": db_user.id,
            "email": db_user.email,
            "firstName": db_user.first_name,
            "lastName": db_user.last_name,
            "role": db_user.role,
            "department": db_user.department
        }
    except HTTPException as he:
        raise he
    except Exception as e:
        print("Login failed:", e)
        raise HTTPException(status_code=500, detail="Login failed")

@app.get("/api/logout")
async def logout(request: Request):
    """Clear local session."""
    request.session.clear()
    return RedirectResponse(url="/")

@app.get("/api/auth/user")
async def get_user_profile(user = Depends(get_current_user)):
    """Returns authenticated user profile."""
    return {
        "id": user.id,
        "email": user.email,
        "firstName": user.first_name,
        "lastName": user.last_name,
        "role": user.role,
        "department": user.department,
        "profileImageUrl": user.profile_image_url
    }

@app.get("/api/conversations")
async def fetch_conversations(user = Depends(get_current_user), db: Session = Depends(get_db)):
    """Fetch user's conversation threads."""
    convs = get_user_conversations(db, user.id)
    return [{
        "id": c.id,
        "userId": c.user_id,
        "title": c.title,
        "createdAt": c.created_at.isoformat() if c.created_at else None,
        "updatedAt": c.updated_at.isoformat() if c.updated_at else None
    } for c in convs]

@app.post("/api/conversations")
async def start_conversation(request: Request, user = Depends(get_current_user), db: Session = Depends(get_db)):
    """Start a new chat thread."""
    body = await request.json()
    title = body.get("title", "New Conversation")
    c = create_conversation(db, title, user.id)
    return {
        "id": c.id,
        "userId": c.user_id,
        "title": c.title,
        "createdAt": c.created_at.isoformat() if c.created_at else None,
        "updatedAt": c.updated_at.isoformat() if c.updated_at else None
    }

@app.get("/api/conversations/{conv_id}/messages")
async def fetch_messages(conv_id: str, user = Depends(get_current_user), db: Session = Depends(get_db)):
    """Fetch all message threads for a conversation."""
    conv = get_conversation(db, conv_id)
    if not conv or conv.user_id != user.id:
        raise HTTPException(status_code=404, detail="Conversation not found")
        
    messages = get_conversation_messages(db, conv_id)
    return [{
        "id": m.id,
        "conversationId": m.conversation_id,
        "role": m.role,
        "content": m.content,
        "toolName": m.tool_name,
        "toolResult": m.tool_result,
        "isStreaming": m.is_streaming,
        "createdAt": m.created_at.isoformat() if m.created_at else None
    } for m in messages]

@app.get("/api/conversations/search")
async def search_chats(q: str = "", user = Depends(get_current_user), db: Session = Depends(get_db)):
    """Search conversation titles."""
    if not q:
        raise HTTPException(status_code=400, detail="Search query parameter 'q' is required")
    convs = search_conversations(db, user.id, q)
    return [{
        "id": c.id,
        "userId": c.user_id,
        "title": c.title,
        "createdAt": c.created_at.isoformat() if c.created_at else None,
        "updatedAt": c.updated_at.isoformat() if c.updated_at else None
    } for c in convs]

@app.post("/api/documents/ingest")
async def ingest_document(request: Request, user = Depends(get_current_user), db: Session = Depends(get_db)):
    """Ingests a text document into SQL RAG database."""
    body = await request.json()
    title = body.get("title")
    content = body.get("content")
    metadata = body.get("metadata", {})
    
    if not title or not content:
        raise HTTPException(status_code=400, detail="Title and content are required")
        
    doc = create_document(db, title, content, metadata)
    return {
        "id": doc.id,
        "title": doc.title,
        "content": doc.content,
        "metadata": doc.metadata,
        "createdAt": doc.created_at.isoformat() if doc.created_at else None
    }

@app.get("/api/documents/search")
async def search_docs(q: str = "", user = Depends(get_current_user), db: Session = Depends(get_db)):
    """Search matches in the RAG knowledge base."""
    if not q:
        raise HTTPException(status_code=400, detail="Query parameter 'q' is required")
    docs = search_documents(db, q)
    return [{
        "id": d.id,
        "title": d.title,
        "content": d.content,
        "metadata": d.metadata,
        "createdAt": d.created_at.isoformat() if d.created_at else None
    } for d in docs]

# ------------------------------------------------------------------------------
# WEBSOCKET STREAMING SERVER
# ------------------------------------------------------------------------------

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    print("WebSocket client connected")
    
    # Establish single session db transaction
    db = SessionLocal()
    
    try:
        while True:
            data = await websocket.receive_text()
            message = json.loads(data)
            
            if message.get("type") == "chat_message":
                conversation_id = message.get("conversationId")
                content = message.get("content")
                user_id = message.get("userId")
                
                # Check conversation access
                conv = get_conversation(db, conversation_id)
                if not conv or conv.user_id != user_id:
                    await websocket.send_json({"type": "error", "message": "Access denied"})
                    continue
                
                # 1. Save user message to SQL DB
                user_msg = create_message(db, conversation_id, "user", content)
                
                # Broadcast back user message confirmation
                await websocket.send_json({
                    "type": "message",
                    "message": {
                        "id": user_msg.id,
                        "conversationId": user_msg.conversation_id,
                        "role": user_msg.role,
                        "content": user_msg.content,
                        "isStreaming": user_msg.is_streaming,
                        "createdAt": user_msg.created_at.isoformat() if user_msg.created_at else None
                    }
                })
                
                # 2. Save assistant empty message and mark as streaming
                ai_msg = create_message(db, conversation_id, "assistant", "", is_streaming=True)
                
                # Broadcast back assistant message placeholder
                await websocket.send_json({
                    "type": "message",
                    "message": {
                        "id": ai_msg.id,
                        "conversationId": ai_msg.conversation_id,
                        "role": ai_msg.role,
                        "content": ai_msg.content,
                        "isStreaming": ai_msg.is_streaming,
                        "createdAt": ai_msg.created_at.isoformat() if ai_msg.created_at else None
                    }
                })
                
                # 3. Fetch user details to tailor reasoning and inject into agent_state
                from server_py.database import get_user
                db_user = get_user(db, user_id)
                user_profile = {
                    "id": user_id,
                    "email": db_user.email if db_user else "guest@enterprise.com",
                    "firstName": db_user.first_name if db_user else "Guest",
                    "lastName": db_user.last_name if db_user else "User",
                    "role": db_user.role if db_user else "Standard Staff",
                    "department": db_user.department if db_user else "Operations"
                }

                async def send_ws_chunk(chunk_data):
                    await websocket.send_json({
                        "type": "stream_chunk",
                        "messageId": ai_msg.id,
                        "chunk": chunk_data
                    })
                
                await ai_service.process_message(
                    db,
                    content,
                    conversation_id,
                    ai_msg.id,
                    user_profile,
                    send_ws_chunk
                )

    except WebSocketDisconnect:
        print("WebSocket client disconnected")
    except Exception as e:
        print("WebSocket transmission error:", e)
    finally:
        db.close()

# ------------------------------------------------------------------------------
# STATIC PUBLIC CLIENT MOUNT (Serving production build assets)
# ------------------------------------------------------------------------------

# Mount dist static files if they exist (production mode)
public_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "../dist/public"))
if os.path.exists(public_path):
    print(f"Mounting static files from: {public_path}")
    app.mount("/", StaticFiles(directory=public_path, html=True), name="static")
else:
    print(f"Warning: Static build directory not found at: {public_path}. Dev Mode active proxying.")
