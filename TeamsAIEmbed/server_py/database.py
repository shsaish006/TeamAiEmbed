import os
import uuid
from datetime import datetime
from sqlalchemy import create_engine, Column, String, DateTime, Boolean, Text, ForeignKey, JSON
from sqlalchemy.orm import declarative_base, sessionmaker, relationship
from sqlalchemy.sql import func
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")
if not DATABASE_URL:
    raise ValueError("DATABASE_URL must be configured in your env environment.")

# Neon or standard postgres connection pooling
engine = create_engine(DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

class User(Base):
    __tablename__ = "users"
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    email = Column(String, unique=True, index=True)
    first_name = Column(String, nullable=True)
    last_name = Column(String, nullable=True)
    role = Column(String, default="Standard Staff")
    department = Column(String, default="Operations")
    profile_image_url = Column(String, nullable=True)
    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())

    conversations = relationship("Conversation", back_populates="user")

class Conversation(Base):
    __tablename__ = "conversations"
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    title = Column(String, nullable=False)
    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())

    user = relationship("User", back_populates="conversations")
    messages = relationship("Message", back_populates="conversation", cascade="all, delete-orphan")

class Message(Base):
    __tablename__ = "messages"
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    conversation_id = Column(String, ForeignKey("conversations.id"), nullable=False)
    role = Column(String, nullable=False) # 'user', 'assistant', 'tool'
    content = Column(Text, nullable=False)
    tool_name = Column(String, nullable=True)
    tool_result = Column(JSON, nullable=True)
    is_streaming = Column(Boolean, default=False)
    created_at = Column(DateTime, default=func.now())

    conversation = relationship("Conversation", back_populates="messages")
    tool_invocations = relationship("ToolInvocation", back_populates="message", cascade="all, delete-orphan")

class ToolInvocation(Base):
    __tablename__ = "tool_invocations"
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    message_id = Column(String, ForeignKey("messages.id"), nullable=False)
    tool_name = Column(String, nullable=False)
    parameters = Column(JSON, nullable=True)
    result = Column(JSON, nullable=True)
    status = Column(String, nullable=False) # 'pending', 'success', 'error'
    error_message = Column(Text, nullable=True)
    created_at = Column(DateTime, default=func.now())

    message = relationship("Message", back_populates="tool_invocations")

class Document(Base):
    __tablename__ = "documents"
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    title = Column(String, nullable=False)
    content = Column(Text, nullable=False)
    metadata = Column(JSON, default=dict)
    created_at = Column(DateTime, default=func.now())

# Initialize Tables (FastAPI runs this on startup)
def init_db():
    Base.metadata.create_all(bind=engine)

# DB Session dependency helper
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# ------------------------------------------------------------------------------
# DB OPERATIONS INTERFACE
# ------------------------------------------------------------------------------

def get_user(db, user_id: str):
    return db.query(User).filter(User.id == user_id).first()

def upsert_user(db, user_data: dict):
    user = db.query(User).filter(User.email == user_data["email"]).first()
    if user:
        user.first_name = user_data.get("firstName") or user_data.get("first_name")
        user.last_name = user_data.get("lastName") or user_data.get("last_name")
        user.role = user_data.get("role", user.role)
        user.department = user_data.get("department", user.department)
        user.profile_image_url = user_data.get("profileImageUrl")
        user.updated_at = datetime.utcnow()
    else:
        user = User(
            id=user_data.get("id") or str(uuid.uuid4()),
            email=user_data["email"],
            first_name=user_data.get("firstName") or user_data.get("first_name"),
            last_name=user_data.get("lastName") or user_data.get("last_name"),
            role=user_data.get("role") or "Standard Staff",
            department=user_data.get("department") or "Operations",
            profile_image_url=user_data.get("profileImageUrl"),
        )
        db.add(user)
    db.commit()
    db.refresh(user)
    return user

def get_user_conversations(db, user_id: str):
    return db.query(Conversation).filter(Conversation.user_id == user_id).order_by(Conversation.updated_at.desc()).all()

def get_conversation(db, conv_id: str):
    return db.query(Conversation).filter(Conversation.id == conv_id).first()

def create_conversation(db, title: str, user_id: str):
    conv = Conversation(title=title, user_id=user_id)
    db.add(conv)
    db.commit()
    db.refresh(conv)
    return conv

def get_conversation_messages(db, conv_id: str):
    return db.query(Message).filter(Message.conversation_id == conv_id).order_by(Message.created_at.asc()).all()

def create_message(db, conversation_id: str, role: str, content: str, tool_name=None, tool_result=None, is_streaming=False):
    msg = Message(
        conversation_id=conversation_id,
        role=role,
        content=content,
        tool_name=tool_name,
        tool_result=tool_result,
        is_streaming=is_streaming
    )
    db.add(msg)
    db.commit()
    db.refresh(msg)
    return msg

def update_message(db, message_id: str, updates: dict):
    msg = db.query(Message).filter(Message.id == message_id).first()
    if msg:
        for k, v in updates.items():
            setattr(msg, k, v)
        db.commit()
        db.refresh(msg)
    return msg

def create_tool_invocation(db, message_id: str, tool_name: str, parameters: dict):
    inv = ToolInvocation(
        message_id=message_id,
        tool_name=tool_name,
        parameters=parameters,
        status="pending"
    )
    db.add(inv)
    db.commit()
    db.refresh(inv)
    return inv

def update_tool_invocation(db, invocation_id: str, updates: dict):
    inv = db.query(ToolInvocation).filter(ToolInvocation.id == invocation_id).first()
    if inv:
        for k, v in updates.items():
            setattr(inv, k, v)
        db.commit()
        db.refresh(inv)
    return inv

def search_conversations(db, user_id: str, query: str):
    return db.query(Conversation).filter(
        Conversation.user_id == user_id,
        Conversation.title.ilike(f"%{query}%")
    ).order_by(Conversation.updated_at.desc()).all()

def create_document(db, title: str, content: str, metadata: dict = None):
    doc = Document(title=title, content=content, metadata=metadata or {})
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return doc

def search_documents(db, query: str):
    return db.query(Document).filter(
        (Document.title.ilike(f"%{query}%")) |
        (Document.content.ilike(f"%{query}%"))
    ).order_by(Document.created_at.desc()).all()
