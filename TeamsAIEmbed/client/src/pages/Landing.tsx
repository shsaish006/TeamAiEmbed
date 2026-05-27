import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function Landing() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [role, setRole] = useState("Lead Architect");
  const [department, setDepartment] = useState("AI Engineering");

  // Local login mutation
  const loginMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          email: email.trim(),
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          role: role,
          department: department,
        }),
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || "Login failed");
      }
      return res.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Authenticated Successfully",
        description: `Welcome, ${data.firstName || "User"}! Setup completed.`,
      });
      // Directly set the cached user so Router switches instantly without a 401 round-trip
      queryClient.setQueryData(["/api/auth/user"], data);
    },
    onError: (error: any) => {
      console.error("Login error:", error);
      toast({
        title: "Login Failed",
        description: error?.message || "Please check your inputs and try again.",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      toast({
        title: "Missing fields",
        description: "Email is required.",
        variant: "destructive",
      });
      return;
    }
    loginMutation.mutate();
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-slate-900 via-zinc-950 to-black text-white flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Background Decorative Glowing Grids */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px] pointer-events-none"></div>
      
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-indigo-500/10 rounded-full blur-[120px] pointer-events-none animate-pulse"></div>
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-emerald-500/5 rounded-full blur-[120px] pointer-events-none animate-pulse duration-5000"></div>

      <div className="max-w-4xl w-full grid grid-cols-1 md:grid-cols-12 gap-8 items-center z-10">
        
        {/* Left column: Hero info */}
        <div className="md:col-span-6 space-y-6 text-left p-4">
          <div className="inline-flex items-center space-x-2 bg-indigo-500/10 border border-indigo-500/20 px-3 py-1.5 rounded-full">
            <span className="flex h-2 w-2 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-500"></span>
            </span>
            <span className="text-xs font-semibold text-indigo-300 uppercase tracking-wider">Next-Gen Agentic Ecosystem</span>
          </div>

          <div className="space-y-4">
            <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight bg-gradient-to-r from-white via-slate-200 to-indigo-400 bg-clip-text text-transparent">
              Enterprise AI Assistant
            </h1>
            <p className="text-lg text-zinc-400 leading-relaxed">
              Unlock a seamless collaborative agent framework. Complete passwordless profile setup to access project trackers, knowledge bases, and Topcoder MCP Gateway tools.
            </p>
          </div>

          <div className="space-y-4 border-t border-zinc-800/80 pt-6">
            <h3 className="text-sm font-semibold text-zinc-300">INTEGRATED TECHNOLOGIES</h3>
            <div className="flex flex-wrap gap-2">
              <Badge className="bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800">Microsoft Teams SSO</Badge>
              <Badge className="bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800">AWS Bedrock</Badge>
              <Badge className="bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800">Topcoder MCP Gateway</Badge>
              <Badge className="bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800">LangChain Core</Badge>
              <Badge className="bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800">Hybrid RAG</Badge>
            </div>
          </div>
        </div>

        {/* Right column: Passwordless Sign-In Glassmorphism Card */}
        <div className="md:col-span-6 p-4">
          <Card className="bg-zinc-900/50 backdrop-blur-xl border-zinc-800/80 shadow-2xl relative overflow-hidden max-w-md mx-auto">
            {/* Ambient card top border glow */}
            <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-indigo-500 via-purple-500 to-emerald-500"></div>

            <CardHeader className="space-y-1">
              <CardTitle className="text-2xl font-bold text-white flex items-center gap-2">
                <i className="fas fa-fingerprint text-indigo-400"></i>
                Create Profile
              </CardTitle>
              <CardDescription className="text-zinc-400">
                Setup your credentials. Anyone can log in instantly.
              </CardDescription>
            </CardHeader>

            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email" className="text-zinc-300">Corporate Email</Label>
                  <div className="relative">
                    <i className="fas fa-envelope absolute left-3 top-3 text-zinc-500"></i>
                    <Input
                      id="email"
                      type="email"
                      placeholder="e.g. developer@company.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="pl-9 bg-zinc-950/60 border-zinc-800 text-white placeholder-zinc-600 focus:border-indigo-500 focus:ring-indigo-500"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="firstName" className="text-zinc-300">First Name</Label>
                    <Input
                      id="firstName"
                      type="text"
                      placeholder="Jane"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      className="bg-zinc-950/60 border-zinc-800 text-white placeholder-zinc-600"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="lastName" className="text-zinc-300">Last Name</Label>
                    <Input
                      id="lastName"
                      type="text"
                      placeholder="Doe"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      className="bg-zinc-950/60 border-zinc-800 text-white placeholder-zinc-600"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="role" className="text-zinc-300">Professional Role</Label>
                  <Select value={role} onValueChange={setRole}>
                    <SelectTrigger className="bg-zinc-950/60 border-zinc-800 text-white">
                      <SelectValue placeholder="Select Role" />
                    </SelectTrigger>
                    <SelectContent className="bg-zinc-950 border-zinc-800 text-white">
                      <SelectItem value="Lead Architect">Lead Architect (System blueprints)</SelectItem>
                      <SelectItem value="Data Analyst">Data Analyst (Structured metrics)</SelectItem>
                      <SelectItem value="Product Owner">Product Owner (Progress timelines)</SelectItem>
                      <SelectItem value="AI Researcher">AI Researcher (Cognitive chains)</SelectItem>
                      <SelectItem value="Standard Staff">Standard Staff (General support)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="department" className="text-zinc-300">Department</Label>
                  <Select value={department} onValueChange={setDepartment}>
                    <SelectTrigger className="bg-zinc-950/60 border-zinc-800 text-white">
                      <SelectValue placeholder="Select Department" />
                    </SelectTrigger>
                    <SelectContent className="bg-zinc-950 border-zinc-800 text-white">
                      <SelectItem value="AI Engineering">AI Engineering</SelectItem>
                      <SelectItem value="R&D Lab">R&D Lab</SelectItem>
                      <SelectItem value="DevOps">DevOps</SelectItem>
                      <SelectItem value="Product Management">Product Management</SelectItem>
                      <SelectItem value="Operations">Operations</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <Button
                  type="submit"
                  className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-semibold py-2.5 rounded-lg transition-all duration-300 hover:shadow-lg hover:shadow-indigo-500/20 active:scale-95"
                  disabled={loginMutation.isPending}
                  data-testid="button-login"
                >
                  {loginMutation.isPending ? (
                    <div className="flex items-center justify-center space-x-2">
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      <span>Provisioning Profile...</span>
                    </div>
                  ) : (
                    <div className="flex items-center justify-center space-x-2">
                      <i className="fas fa-sign-in-alt"></i>
                      <span>Sign In & Register</span>
                    </div>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>

      </div>
    </div>
  );
}
