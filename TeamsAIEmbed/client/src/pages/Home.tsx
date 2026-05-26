import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import { Header } from '@/components/layout/Header';
import { ChatHistorySidebar } from '@/components/sidebar/ChatHistorySidebar';
import { ChatInterface } from '@/components/chat/ChatInterface';
import { apiRequest } from '@/lib/queryClient';
import { useAuth } from '@/hooks/useAuth';
import { useTeams } from '@/hooks/useTeams';
import { isUnauthorizedError } from '@/lib/authUtils';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

export default function Home() {
  const { isLoading } = useAuth();
  const { inTeams } = useTeams();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [selectedConversationId, setSelectedConversationId] = useState<string | undefined>();
  const [isIngesting, setIsIngesting] = useState(false);
  const [ragTitle, setRagTitle] = useState('');
  const [ragContent, setRagContent] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);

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
          description: `"${ragTitle}" has been added to the AI Agent's RAG knowledge base.`,
        });
        setRagTitle('');
        setRagContent('');
        setDialogOpen(false);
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

  // Handle local text file reads for ingestion
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setRagTitle(file.name.replace(/\.[^/.]+$/, "")); // Strip extension for title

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
      <div className="h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-muted-foreground font-medium">Authenticating & Connecting...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col max-w-7xl mx-auto border-x border-border bg-background shadow-lg overflow-hidden">
      <Header />
      
      {/* Sub Header for Advanced Controls */}
      <div className="bg-muted/40 border-b border-border px-6 py-2 flex items-center justify-between text-xs text-muted-foreground">
        <div className="flex items-center space-x-2">
          <span className="flex h-2 w-2 relative">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
          </span>
          <span>{inTeams ? "Running inside Microsoft Teams Tab (SSO Active)" : "Running in Web Browser Fallback"}</span>
        </div>
        
        {/* RAG Knowledge Base Dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button size="sm" variant="outline" className="h-7 text-xs bg-card hover:bg-muted">
              <i className="fas fa-book-open mr-1.5 text-primary"></i>
              RAG Knowledge Base
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[425px]">
            <form onSubmit={handleIngestDocument}>
              <DialogHeader>
                <DialogTitle>📚 Ingest RAG Knowledge</DialogTitle>
                <DialogDescription>
                  Upload txt/md files or input custom paragraphs to index documents into the AI Agent's RAG database.
                </DialogDescription>
              </DialogHeader>
              
              <div className="grid gap-4 py-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">Direct File Upload</label>
                  <Input 
                    type="file" 
                    accept=".txt,.md,.json,.html" 
                    onChange={handleFileUpload} 
                    className="cursor-pointer"
                  />
                </div>
                
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">Document Title</label>
                  <Input 
                    type="text" 
                    placeholder="e.g. Q4 Release Policy" 
                    value={ragTitle}
                    onChange={(e) => setRagTitle(e.target.value)}
                    required
                  />
                </div>
                
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">Knowledge Content Chunks</label>
                  <Textarea 
                    placeholder="Paste full text details to vector index..." 
                    value={ragContent}
                    onChange={(e) => setRagContent(e.target.value)}
                    className="h-32 resize-none"
                    required
                  />
                </div>
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-border">
                <Button type="button" variant="ghost" onClick={() => setDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isIngesting}>
                  {isIngesting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin mr-2"></div>
                      Indexing...
                    </>
                  ) : (
                    <>
                      <i className="fas fa-magic mr-1.5"></i>
                      Ingest Data
                    </>
                  )}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>
      
      <div className="flex-1 flex overflow-hidden">
        <ChatHistorySidebar
          selectedConversationId={selectedConversationId}
          onConversationSelect={handleConversationSelect}
          onNewConversation={handleNewConversation}
        />
        
        <ChatInterface conversationId={selectedConversationId} />
      </div>
    </div>
  );
}
