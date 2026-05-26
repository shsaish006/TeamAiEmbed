import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export function Header() {
  const { user } = useAuth();

  const handleLogout = () => {
    window.location.href = "/api/logout";
  };

  return (
    <header className="bg-zinc-950 text-white px-6 py-4 shadow-md border-b border-zinc-800 relative">
      {/* Top micro glowing strip */}
      <div className="absolute top-0 left-0 right-0 h-[1.5px] bg-gradient-to-r from-indigo-500 via-purple-500 to-emerald-500"></div>

      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <i className="fas fa-robot text-lg text-white"></i>
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight bg-gradient-to-r from-white to-zinc-300 bg-clip-text text-transparent">AI Assistant</h1>
            <p className="text-xs text-zinc-400">Powered by AWS Bedrock & MCP Gateway</p>
          </div>
        </div>

        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-3 bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2">
            <div className="w-8 h-8 rounded-full bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-xs font-bold text-indigo-300 uppercase">
              {user?.firstName ? user.firstName[0] : "U"}
            </div>
            
            <div className="text-left">
              <div className="text-sm font-semibold text-zinc-100 leading-tight" data-testid="user-name">
                {user?.firstName && user?.lastName 
                  ? `${user.firstName} ${user.lastName}` 
                  : user?.email || 'User'}
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-[10px] text-zinc-400 bg-zinc-800/80 px-1.5 py-0.2 rounded border border-zinc-700 font-medium">
                  {user?.role || "Lead Architect"}
                </span>
                <span className="text-[10px] text-indigo-400 bg-indigo-950/40 px-1.5 py-0.2 rounded border border-indigo-900/60 font-medium">
                  {user?.department || "AI Engineering"}
                </span>
              </div>
            </div>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={handleLogout}
            className="hover:bg-zinc-800/80 text-zinc-400 hover:text-white rounded-xl h-9 w-9 p-0 border border-zinc-800/60 transition-colors"
            title="Sign Out"
            data-testid="button-logout"
          >
            <i className="fas fa-sign-out-alt"></i>
          </Button>
        </div>
      </div>
    </header>
  );
}
