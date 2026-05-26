import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { formatDistanceToNow } from 'date-fns';
import type { Conversation } from '@shared/schema';

interface ChatHistorySidebarProps {
  selectedConversationId?: string;
  onConversationSelect: (conversationId: string) => void;
  onNewConversation: () => void;
}

export function ChatHistorySidebar({ 
  selectedConversationId, 
  onConversationSelect,
  onNewConversation 
}: ChatHistorySidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'today' | 'week'>('today');

  const { data: conversations = [], isLoading } = useQuery<Conversation[]>({
    queryKey: ['/api/conversations'],
  });

  const { data: searchResults = [] } = useQuery<Conversation[]>({
    queryKey: [`/api/conversations/search?q=${searchQuery}`],
    enabled: searchQuery.length > 0,
  });

  const displayConversations = searchQuery ? searchResults : conversations;

  const filteredConversations = displayConversations.filter(conv => {
    if (filter === 'all') return true;
    
    const convDate = new Date(conv.createdAt!);
    const now = new Date();
    
    if (filter === 'today') {
      return convDate.toDateString() === now.toDateString();
    }
    
    if (filter === 'week') {
      const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      return convDate >= weekAgo;
    }
    
    return true;
  });

  return (
    <aside className="w-80 bg-muted border-r border-border flex flex-col">
      <div className="p-4 border-b border-border">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-lg">Chat History</h2>
          <Button
            variant="ghost"
            size="sm"
            onClick={onNewConversation}
            data-testid="button-new-conversation"
          >
            <i className="fas fa-plus"></i>
          </Button>
        </div>
        
        <div className="relative">
          <i className="fas fa-search absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground text-sm"></i>
          <Input
            type="text"
            placeholder="Search conversations..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
            data-testid="input-search-conversations"
          />
        </div>
        
        <div className="flex space-x-2 mt-3">
          <Button
            variant={filter === 'today' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setFilter('today')}
            data-testid="filter-today"
          >
            Today
          </Button>
          <Button
            variant={filter === 'week' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setFilter('week')}
            data-testid="filter-week"
          >
            This Week
          </Button>
          <Button
            variant={filter === 'all' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setFilter('all')}
            data-testid="filter-all"
          >
            All
          </Button>
        </div>
      </div>
      
      <ScrollArea className="flex-1">
        {isLoading ? (
          <div className="p-4 text-center text-muted-foreground">
            Loading conversations...
          </div>
        ) : filteredConversations.length === 0 ? (
          <div className="p-4 text-center text-muted-foreground">
            {searchQuery ? 'No conversations found' : 'No conversations yet'}
          </div>
        ) : (
          <div className="space-y-1">
            {filteredConversations.map((conversation) => (
              <div
                key={conversation.id}
                onClick={() => onConversationSelect(conversation.id)}
                className={`p-4 border-b border-border cursor-pointer transition-colors hover:bg-accent ${
                  selectedConversationId === conversation.id ? 'bg-accent' : ''
                }`}
                data-testid={`conversation-${conversation.id}`}
              >
                <div className="flex items-start justify-between mb-2">
                  <h3 className="font-medium text-sm line-clamp-2" data-testid="conversation-title">
                    {conversation.title}
                  </h3>
                  <span className="text-xs text-muted-foreground" data-testid="conversation-time">
                    {formatDistanceToNow(new Date(conversation.updatedAt!), { addSuffix: true })}
                  </span>
                </div>
                <div className="flex items-center space-x-2">
                  <Badge variant="secondary" className="text-xs">
                    <i className="fas fa-comment mr-1"></i>
                    Conversation
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </ScrollArea>
    </aside>
  );
}
