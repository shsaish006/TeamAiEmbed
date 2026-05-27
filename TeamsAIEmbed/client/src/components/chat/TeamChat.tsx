import { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { motion, AnimatePresence } from 'framer-motion';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { User, DirectMessage } from '@shared/schema';

export function TeamChat() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [messageInput, setMessageInput] = useState('');
  const wsRef = useRef<WebSocket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Fetch all users
  const { data: users = [], isLoading: isLoadingUsers } = useQuery<User[]>({
    queryKey: ['/api/users'],
  });

  // Fetch DMs for selected user
  const { data: messages = [], isLoading: isLoadingMessages } = useQuery<DirectMessage[]>({
    queryKey: ['/api/direct-messages', selectedUser?.id],
    enabled: !!selectedUser,
  });

  // Seed users mutation
  const seedUsersMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', '/api/seed-users');
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/users'] });
      toast({
        title: "Database Seeded",
        description: data.message,
      });
    },
    onError: () => {
      toast({
        title: "Failed to Seed",
        description: "Could not seed Indian employee profiles.",
        variant: "destructive",
      });
    }
  });

  // WebSocket Connection
  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    const ws = new WebSocket(wsUrl);

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === 'direct_message') {
        // Add message to cache if it involves the current user and the selected user
        queryClient.setQueryData(
          ['/api/direct-messages', selectedUser?.id],
          (old: DirectMessage[] | undefined) => {
            if (!old) return [data.message];
            // Check if this message is already in the list
            if (old.some(m => m.id === data.message.id)) return old;
            return [...old, data.message];
          }
        );
      }
    };

    wsRef.current = ws;

    return () => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.close();
      }
    };
  }, [selectedUser?.id, queryClient]);

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageInput.trim() || !selectedUser || !user || !wsRef.current) return;

    if (wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'direct_message',
        senderId: user.id,
        receiverId: selectedUser.id,
        content: messageInput
      }));
      setMessageInput('');
    } else {
      toast({
        title: "Connection Error",
        description: "WebSocket is not connected.",
        variant: "destructive"
      });
    }
  };

  const filteredUsers = users.filter(u => 
    u.id !== user?.id && // Don't show current user
    (u.firstName?.toLowerCase().includes(searchQuery.toLowerCase()) || 
     u.lastName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
     u.department?.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="flex h-full w-full glass rounded-xl border border-white/5 shadow-2xl overflow-hidden">
      {/* Sidebar: User List */}
      <div className="w-80 border-r border-border/50 flex flex-col bg-background/30">
        <div className="p-4 border-b border-border/50 flex items-center justify-between">
          <h2 className="font-semibold text-foreground">Organization</h2>
          {users.length < 10 && (
            <Button size="sm" variant="outline" onClick={() => seedUsersMutation.mutate()} disabled={seedUsersMutation.isPending} className="h-8 text-xs">
              <i className="fas fa-seedling mr-2"></i>Seed
            </Button>
          )}
        </div>
        
        <div className="p-3 border-b border-border/50">
          <div className="relative">
            <i className="fas fa-search absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground text-xs"></i>
            <Input 
              placeholder="Search people..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 bg-background/50 border-border/50 h-9 text-sm"
            />
          </div>
        </div>

        <ScrollArea className="flex-1">
          {isLoadingUsers ? (
            <div className="p-6 text-center text-muted-foreground text-sm">
              <i className="fas fa-circle-notch fa-spin mr-2"></i>Loading directory...
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="p-6 text-center text-muted-foreground text-sm">
              No users found.
            </div>
          ) : (
            <div className="p-2 space-y-1">
              {filteredUsers.map((u) => (
                <button
                  key={u.id}
                  onClick={() => setSelectedUser(u)}
                  className={`w-full flex items-center p-3 rounded-lg transition-all ${selectedUser?.id === u.id ? 'bg-primary/20 border border-primary/30' : 'hover:bg-white/5 border border-transparent'}`}
                >
                  <Avatar className="h-10 w-10 border border-border">
                    <AvatarImage src={u.profileImageUrl || ''} />
                    <AvatarFallback className="bg-primary/10 text-primary">
                      {u.firstName?.[0]}{u.lastName?.[0]}
                    </AvatarFallback>
                  </Avatar>
                  <div className="ml-3 text-left">
                    <p className="text-sm font-medium text-foreground">{u.firstName} {u.lastName}</p>
                    <p className="text-xs text-muted-foreground line-clamp-1">{u.role} @ {u.department}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </ScrollArea>
      </div>

      {/* Chat Area */}
      <div className="flex-1 flex flex-col bg-background/10">
        {selectedUser ? (
          <>
            <div className="p-4 border-b border-border/50 flex items-center bg-background/20 backdrop-blur-md">
              <Avatar className="h-10 w-10 border border-border">
                <AvatarImage src={selectedUser.profileImageUrl || ''} />
                <AvatarFallback className="bg-primary/10 text-primary">
                  {selectedUser.firstName?.[0]}{selectedUser.lastName?.[0]}
                </AvatarFallback>
              </Avatar>
              <div className="ml-3">
                <h3 className="font-semibold text-foreground">{selectedUser.firstName} {selectedUser.lastName}</h3>
                <p className="text-xs text-muted-foreground">{selectedUser.department}</p>
              </div>
            </div>

            <ScrollArea className="flex-1 p-6">
              {isLoadingMessages ? (
                <div className="flex justify-center items-center h-full">
                  <i className="fas fa-circle-notch fa-spin text-primary text-xl"></i>
                </div>
              ) : messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center space-y-3 opacity-50">
                  <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                    <i className="fas fa-paper-plane text-2xl text-primary"></i>
                  </div>
                  <div>
                    <p className="font-medium text-foreground">Say hello to {selectedUser.firstName}!</p>
                    <p className="text-sm text-muted-foreground">Start a conversation.</p>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <AnimatePresence>
                    {messages.map((msg) => {
                      const isMe = msg.senderId === user?.id;
                      return (
                        <motion.div
                          key={msg.id}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}
                        >
                          <div className={`max-w-[70%] p-3 rounded-2xl shadow-sm ${isMe ? 'bg-primary text-primary-foreground rounded-tr-sm' : 'glass-card text-foreground rounded-tl-sm border border-border/50'}`}>
                            <p className="text-sm whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                            <div className={`text-[10px] mt-1 ${isMe ? 'text-primary-foreground/70' : 'text-muted-foreground'} flex justify-end`}>
                              {new Date(msg.createdAt!).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </div>
                          </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                  <div ref={messagesEndRef} />
                </div>
              )}
            </ScrollArea>

            <div className="p-4 border-t border-border/50 bg-background/20 backdrop-blur-md">
              <form onSubmit={handleSendMessage} className="flex gap-2 relative">
                <Input
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  placeholder={`Message ${selectedUser.firstName}...`}
                  className="bg-background/50 border-border/50 h-12 pr-12 rounded-xl focus-visible:ring-primary/50"
                />
                <Button 
                  type="submit" 
                  size="icon" 
                  className="absolute right-1 top-1 h-10 w-10 rounded-lg mesh-accent shadow-lg shadow-primary/20"
                  disabled={!messageInput.trim()}
                >
                  <i className="fas fa-paper-plane text-xs"></i>
                </Button>
              </form>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
            <div className="w-24 h-24 rounded-full bg-primary/5 flex items-center justify-center mb-6 border border-primary/10">
              <i className="fas fa-comments text-4xl text-primary/40"></i>
            </div>
            <h2 className="text-2xl font-bold text-foreground mb-2">Team Chat</h2>
            <p className="text-muted-foreground max-w-md">
              Connect with your colleagues across different organizations. Select someone from the directory to start messaging.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
