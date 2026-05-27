import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import { Header } from '@/components/layout/Header';
import { ChatHistorySidebar } from '@/components/sidebar/ChatHistorySidebar';
import { ChatInterface } from '@/components/chat/ChatInterface';
import { TeamChat } from '@/components/chat/TeamChat';
import { apiRequest } from '@/lib/queryClient';
import { useAuth } from '@/hooks/useAuth';
import { useTeams } from '@/hooks/useTeams';
import { isUnauthorizedError } from '@/lib/authUtils';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { motion } from 'framer-motion';
import { Document } from '@shared/schema';

export default function Home() {
  const { isLoading } = useAuth();
  const { inTeams } = useTeams();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [selectedConversationId, setSelectedConversationId] = useState<string | undefined>();
  const [activeTab, setActiveTab] = useState<'ai' | 'team'>('ai');
  const [isIngesting, setIsIngesting] = useState(false);
  const [ragTitle, setRagTitle] = useState('');
  const [ragContent, setRagContent] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);

  // Fetch ingested documents
  const { data: documents = [] } = useQuery<Document[]>({
    queryKey: ['/api/documents'],
    enabled: dialogOpen,
  });

  // Conversation mutation
  const createConversationMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', '/api/conversations', {
        title: 'New Conversation',
      });
      return response.json();
    },
    onSuccess: (conversation) => {
      setSelectedConversationId(conversation.id);
      queryClient.invalidateQueries({ queryKey: ['/api/conversations'] });
      toast({
        title: "Conversation Started",
        description: "Your enterprise assistant is ready.",
      });
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Re-authenticating...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "Failure",
        description: "Failed to establish conversation. Please retry.",
        variant: "destructive",
      });
    },
  });

  const handleNewConversation = () => {
    createConversationMutation.mutate();
  };

  const handleConversationSelect = (conversationId: string) => {
    setSelectedConversationId(conversationId);
    setActiveTab('ai');
  };

  // RAG document ingestion
  const handleIngestDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ragTitle || !ragContent) {
      toast({
        title: "Validation Error",
        description: "Please specify both a document title and the knowledge content.",
        variant: "destructive",
      });
      return;
    }

    setIsIngesting(true);
    try {
      const response = await apiRequest('POST', '/api/documents/ingest', {
        title: ragTitle,
        content: ragContent,
        metadata: { source: 'teams_tab_ui', timestamp: new Date().toISOString() }
      });

      if (response.ok) {
        toast({
          title: "Document Ingested",
          description: `"${ragTitle}" has been added to the LangChain Vector Store.`,
        });
        queryClient.invalidateQueries({ queryKey: ['/api/documents'] });
        setRagTitle('');
        setRagContent('');
      } else {
        throw new Error("Ingestion HTTP failure");
      }
    } catch (error) {
      console.error("Ingestion failed:", error);
      toast({
        title: "Ingestion Failed",
        description: "Could not add document to RAG base. Please check logs.",
        variant: "destructive",
      });
    } finally {
      setIsIngesting(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setRagTitle(file.name.replace(/\.[^/.]+$/, "")); 

    const reader = new FileReader();
    reader.onload = (event) => {
      if (event.target?.result) {
        setRagContent(event.target.result as string);
      }
    };
    reader.readAsText(file);
  };

  if (isLoading) {
    return (
      <div className="h-screen flex items-center justify-center bg-background mesh-bg">
        <div className="text-center glass-card p-10 rounded-2xl">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-muted-foreground font-medium text-lg">Authenticating & Connecting...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col max-w-7xl mx-auto border-x border-border shadow-2xl overflow-hidden mesh-bg">
      <Header />
      
      {/* Sub Header for Advanced Controls */}
      <div className="glass border-b border-border/50 px-6 py-3 flex items-center justify-between text-xs text-muted-foreground shadow-sm z-10 relative">
        <div className="flex items-center space-x-3">
          <span className="flex h-2.5 w-2.5 relative">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]"></span>
          </span>
          <span className="font-medium">{inTeams ? "Running inside Microsoft Teams Tab (SSO Active)" : "Running in Web Browser Fallback (LangGraph Engine)"}</span>
        </div>
        
        <div className="flex items-center space-x-2 bg-background/50 p-1 rounded-lg border border-border/50">
          <button 
            onClick={() => setActiveTab('ai')}
            className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-all duration-300 ${activeTab === 'ai' ? 'bg-primary text-primary-foreground shadow-md' : 'text-muted-foreground hover:text-foreground hover:bg-white/5'}`}
          >
            <i className="fas fa-robot mr-2"></i>AI Assistant
          </button>
          <button 
            onClick={() => setActiveTab('team')}
            className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-all duration-300 ${activeTab === 'team' ? 'bg-primary text-primary-foreground shadow-md' : 'text-muted-foreground hover:text-foreground hover:bg-white/5'}`}
          >
            <i className="fas fa-users mr-2"></i>Team Chat
          </button>
        </div>

        {/* RAG Knowledge Base Dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
              <Button size="sm" variant="outline" className="h-8 text-xs bg-primary/10 hover:bg-primary/20 border-primary/20 text-primary transition-all duration-300">
                <i className="fas fa-brain mr-2"></i>
                Vector RAG Database
              </Button>
            </motion.div>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[450px] glass-card border-white/10 shadow-2xl overflow-hidden p-0">
            <div className="h-2 w-full mesh-accent"></div>
            <form onSubmit={handleIngestDocument} className="p-6">
              <DialogHeader className="mb-4">
                <DialogTitle className="text-xl flex items-center gap-2">
                  <div className="p-2 bg-primary/20 rounded-lg">
                    <i className="fas fa-cubes text-primary"></i>
                  </div>
                  Ingest RAG Knowledge
                </DialogTitle>
                <DialogDescription className="text-muted-foreground pt-2">
                  Upload txt/md files or paste text to index documents into the LangChain Vector Store for semantic search.
                </DialogDescription>
              </DialogHeader>
              
              <div className="grid gap-5 py-2">
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-foreground/80 uppercase tracking-wider">Direct File Upload</label>
                  <Input 
                    type="file" 
                    accept=".txt,.md,.json,.html" 
                    onChange={handleFileUpload} 
                    className="cursor-pointer bg-background/50 border-border/50 focus-visible:ring-primary/50 transition-all"
                  />
                </div>
                
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-foreground/80 uppercase tracking-wider">Document Title</label>
                  <Input 
                    type="text" 
                    placeholder="e.g. Architecture Guidelines" 
                    value={ragTitle}
                    onChange={(e) => setRagTitle(e.target.value)}
                    className="bg-background/50 border-border/50 focus-visible:ring-primary/50 transition-all"
                    required
                  />
                </div>
                
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-foreground/80 uppercase tracking-wider">Knowledge Content Chunks</label>
                  <Textarea 
                    placeholder="Paste full text details to generate embeddings..." 
                    value={ragContent}
                    onChange={(e) => setRagContent(e.target.value)}
                    className="h-24 resize-none bg-background/50 border-border/50 focus-visible:ring-primary/50 transition-all"
                    required
                  />
                </div>
              </div>

              <div className="flex justify-end space-x-3 pt-4 border-b border-border/30 pb-4">
                <Button type="button" variant="ghost" onClick={() => setDialogOpen(false)} className="hover:bg-white/5">
                  Cancel
                </Button>
                <Button type="submit" disabled={isIngesting} className="mesh-accent hover:opacity-90 shadow-lg shadow-primary/20 transition-all">
                  {isIngesting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin mr-2"></div>
                      Indexing...
                    </>
                  ) : (
                    <>
                      <i className="fas fa-magic mr-2"></i>
                      Ingest to Vector DB
                    </>
                  )}
                </Button>
              </div>
            </form>
            
            <div className="px-6 pb-6 bg-background/30">
              <h4 className="text-xs font-semibold text-foreground/80 uppercase tracking-wider mb-3 pt-4">Indexed Documents Database</h4>
              <ScrollArea className="h-[200px] w-full rounded-md border border-border/50 bg-background/50 p-2">
                {documents.length === 0 ? (
                  <div className="text-center text-sm text-muted-foreground mt-10">No documents ingested yet.</div>
                ) : (
                  <div className="space-y-2">
                    {documents.map((doc) => (
                      <div key={doc.id} className="p-3 rounded-md bg-card/50 border border-white/5 flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-foreground">{doc.title}</p>
                          <p className="text-xs text-muted-foreground line-clamp-1">{doc.content}</p>
                        </div>
                        <i className="fas fa-database text-primary/60 text-lg"></i>
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </div>
          </DialogContent>
        </Dialog>
      </div>
      
      <div className="flex-1 flex overflow-hidden relative">
        {activeTab === 'ai' ? (
          <>
            <ChatHistorySidebar
              selectedConversationId={selectedConversationId}
              onConversationSelect={handleConversationSelect}
              onNewConversation={handleNewConversation}
            />
            
            <div className="flex-1 flex flex-col relative z-10 glass m-4 rounded-xl border border-white/5 shadow-2xl overflow-hidden">
              <ChatInterface conversationId={selectedConversationId} />
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col relative z-10 m-4 overflow-hidden">
            <TeamChat />
          </div>
        )}
      </div>
    </div>
  );
}
