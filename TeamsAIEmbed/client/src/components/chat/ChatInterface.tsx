import { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ChatMessage } from './ChatMessage';
import { ChatInput } from './ChatInput';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { useWebSocket } from '@/hooks/useWebSocket';
import { useAuth } from '@/hooks/useAuth';
import { apiRequest } from '@/lib/queryClient';
import type { Message } from '@shared/schema';
import { motion } from 'framer-motion';

interface ChatInterfaceProps {
  conversationId?: string;
}

export function ChatInterface({ conversationId }: ChatInterfaceProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [messages, setMessages] = useState<Message[]>([]);
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null);
  const [toolStatus, setToolStatus] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Fetch messages for the current conversation
  const { data: fetchedMessages = [] } = useQuery<Message[]>({
    queryKey: ['/api/conversations', conversationId, 'messages'],
    enabled: !!conversationId,
  });

  useEffect(() => {
    setMessages(fetchedMessages);
  }, [fetchedMessages]);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, toolStatus]);

  // WebSocket handling
  const { sendMessage: sendWebSocketMessage, isConnected } = useWebSocket((wsMessage) => {
    switch (wsMessage.type) {
      case 'message':
        setMessages(prev => [...prev, wsMessage.message]);
        break;
        
      case 'stream_chunk':
        if (wsMessage.messageId) {
          setStreamingMessageId(wsMessage.messageId);
        }
        if (wsMessage.chunk?.type === 'tool_status') {
          setToolStatus(wsMessage.chunk.status);
        } else if (wsMessage.chunk?.type === 'content') {
          setMessages(prev => prev.map(msg => 
            msg.id === wsMessage.messageId 
              ? { ...msg, content: (msg.content || '') + wsMessage.chunk.content }
              : msg
          ));
        } else if (wsMessage.chunk?.type === 'complete') {
          setStreamingMessageId(null);
          setToolStatus(null);
          // Update message to not be streaming
          setMessages(prev => prev.map(msg => 
            msg.id === wsMessage.messageId 
              ? { ...msg, isStreaming: false }
              : msg
          ));
        }
        break;
        
      case 'error':
        console.error('WebSocket error:', wsMessage.error);
        setStreamingMessageId(null);
        setToolStatus(null);
        break;
    }
  });

  const handleSendMessage = (content: string) => {
    if (!conversationId || !user || !isConnected) return;

    // Send via WebSocket
    sendWebSocketMessage({
      type: 'chat_message',
      conversationId,
      content,
      userId: user.id,
    });
  };

  const handleStopStreaming = () => {
    setStreamingMessageId(null);
    setToolStatus(null);
  };

  // Show welcome message if no conversation is selected
  if (!conversationId) {
    return (
      <main className="flex-1 flex flex-col items-center justify-center p-6">
        <div className="text-center max-w-md">
          <div className="w-16 h-16 bg-primary rounded-full flex items-center justify-center mx-auto mb-4">
            <i className="fas fa-robot text-primary-foreground text-2xl"></i>
          </div>
          <h2 className="text-2xl font-semibold mb-2">Welcome to AI Assistant</h2>
          <p className="text-muted-foreground mb-6">
            Select a conversation from the sidebar or start a new chat to begin interacting with our AI assistant.
          </p>
          <div className="flex flex-wrap gap-2 justify-center">
            <Badge variant="secondary">Project Management</Badge>
            <Badge variant="secondary">User Management</Badge>
            <Badge variant="secondary">Data Analysis</Badge>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 flex flex-col">
      {/* Chat Messages Area */}
      <ScrollArea className="flex-1 p-6">
        <div className="space-y-6" data-testid="chat-messages">
          {messages.length === 0 ? (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex items-start space-x-3">
              <div className="w-10 h-10 mesh-accent rounded-full flex items-center justify-center flex-shrink-0 shadow-lg">
                <i className="fas fa-robot text-white text-sm"></i>
              </div>
              <div className="flex-1">
                <div className="glass-card rounded-2xl p-5 shadow-sm text-sm">
                  <p className="text-foreground leading-relaxed">
                    Hello! I'm your enterprise AI assistant powered by LangGraph. I can help you with various tasks using our integrated tools. 
                    Try asking me about project status, user management, or upload data to the Vector RAG database.
                  </p>
                </div>
              </div>
            </motion.div>
          ) : (
            messages.map((message) => (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} key={message.id}>
                <ChatMessage
                  message={message}
                  isStreaming={message.id === streamingMessageId}
                />
              </motion.div>
            ))
          )}
          
          {/* Tool Status Indicator */}
          {toolStatus && (
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="flex items-start space-x-3">
              <div className="w-8 h-8 mesh-accent rounded-full flex items-center justify-center flex-shrink-0 opacity-80">
                <i className="fas fa-cog fa-spin text-white text-xs"></i>
              </div>
              <div className="flex-1">
                <div className="bg-primary/10 border border-primary/20 rounded-xl p-3 inline-block">
                  <div className="flex items-center space-x-2 text-xs text-primary font-medium tracking-wide uppercase">
                    <div className="w-1.5 h-1.5 bg-primary rounded-full animate-pulse"></div>
                    <span data-testid="tool-status">{toolStatus}</span>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
          
          <div ref={messagesEndRef} />
        </div>
      </ScrollArea>

      {/* Chat Input */}
      <ChatInput
        onSendMessage={handleSendMessage}
        isStreaming={!!streamingMessageId}
        onStopStreaming={handleStopStreaming}
      />
    </main>
  );
}
