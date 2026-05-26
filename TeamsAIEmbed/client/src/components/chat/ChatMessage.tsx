import { formatDistanceToNow } from 'date-fns';
import { ToolResultCard } from './ToolResultCard';
import { Badge } from '@/components/ui/badge';
import type { Message } from '@shared/schema';

interface ChatMessageProps {
  message: Message;
  isStreaming?: boolean;
}

export function ChatMessage({ message, isStreaming = false }: ChatMessageProps) {
  const isUser = message.role === 'user';
  const isAssistant = message.role === 'assistant';
  
  return (
    <div className={`flex items-start space-x-3 chat-message ${isUser ? 'justify-end' : ''}`}>
      {!isUser && (
        <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center flex-shrink-0">
          <i className="fas fa-robot text-primary-foreground text-sm"></i>
        </div>
      )}
      
      <div className={`flex-1 space-y-3 ${isUser ? 'text-right' : ''}`}>
        {message.toolName && message.toolResult && (
          <ToolResultCard 
            toolName={message.toolName} 
            result={message.toolResult as any}
          />
        )}
        
        {message.content && (
          <div className={`${isUser ? 'inline-block' : ''}`}>
            <div className={`${
              isUser 
                ? 'inline-block bg-primary text-primary-foreground rounded-lg p-4 max-w-2xl'
                : 'bg-card border border-border rounded-lg p-4 shadow-sm'
            }`}>
              <p className={isUser ? 'text-primary-foreground' : 'text-foreground'}>
                {message.content}
                {isStreaming && (
                  <span className="streaming-text ml-1">|</span>
                )}
              </p>
            </div>
            
            <div className={`text-xs text-muted-foreground mt-1 ${isUser ? 'text-right' : ''}`}>
              {message.createdAt && (
                <span data-testid="message-timestamp">
                  {formatDistanceToNow(new Date(message.createdAt), { addSuffix: true })}
                </span>
              )}
              {isStreaming && (
                <Badge variant="outline" className="ml-2 text-xs">
                  <i className="fas fa-circle-notch fa-spin mr-1"></i>
                  Generating...
                </Badge>
              )}
            </div>
          </div>
        )}
      </div>
      
      {isUser && (
        <div className="w-8 h-8 bg-secondary rounded-full flex items-center justify-center flex-shrink-0">
          <i className="fas fa-user text-secondary-foreground text-sm"></i>
        </div>
      )}
    </div>
  );
}
