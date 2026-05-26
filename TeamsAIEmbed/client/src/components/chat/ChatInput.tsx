import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';

interface ChatInputProps {
  onSendMessage: (message: string) => void;
  isStreaming: boolean;
  onStopStreaming: () => void;
}

export function ChatInput({ onSendMessage, isStreaming, onStopStreaming }: ChatInputProps) {
  const [message, setMessage] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const quickActions = [
    "📊 Show project metrics",
    "👥 List team members", 
    "📈 Generate report",
    "🔍 Search documents"
  ];

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`;
    }
  }, [message]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || isStreaming) return;
    
    onSendMessage(message.trim());
    setMessage('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const handleQuickAction = (action: string) => {
    setMessage(action);
    textareaRef.current?.focus();
  };

  return (
    <div className="border-t border-border bg-muted/30 p-4">
      {/* Status Bar */}
      <div className="mb-3 flex items-center justify-between text-sm">
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <div className="w-2 h-2 bg-green-500 rounded-full" data-testid="connection-status"></div>
            <span className="text-muted-foreground">Connected to MCP Gateway</span>
          </div>
          <div className="flex items-center space-x-2">
            <i className="fas fa-tools text-chart-1"></i>
            <span className="text-muted-foreground">3 tools available</span>
          </div>
        </div>
        <div className="text-muted-foreground">
          <span data-testid="tokens-used">Ready to assist</span>
        </div>
      </div>

      {/* Input Form */}
      <form onSubmit={handleSubmit} className="flex space-x-3">
        <div className="flex-1 relative">
          <Textarea
            ref={textareaRef}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask me about projects, users, data analysis, or any other task..."
            className="min-h-[48px] max-h-[120px] pr-12 resize-none"
            data-testid="input-message"
          />
          <button type="button" className="absolute right-3 top-3 text-muted-foreground hover:text-foreground">
            <i className="fas fa-paperclip"></i>
          </button>
        </div>
        
        {!isStreaming ? (
          <Button
            type="submit"
            disabled={!message.trim()}
            className="px-6 py-3"
            data-testid="button-send"
          >
            <span>Send</span>
            <i className="fas fa-paper-plane ml-2"></i>
          </Button>
        ) : (
          <Button
            type="button"
            onClick={onStopStreaming}
            variant="destructive"
            className="px-6 py-3"
            data-testid="button-stop"
          >
            <span>Stop</span>
            <i className="fas fa-stop ml-2"></i>
          </Button>
        )}
      </form>

      {/* Quick Actions */}
      <div className="mt-3 flex flex-wrap gap-2">
        {quickActions.map((action, index) => (
          <Button
            key={index}
            variant="ghost"
            size="sm"
            onClick={() => handleQuickAction(action)}
            className="text-muted-foreground hover:text-foreground"
            data-testid={`quick-action-${index}`}
          >
            {action}
          </Button>
        ))}
      </div>
    </div>
  );
}
