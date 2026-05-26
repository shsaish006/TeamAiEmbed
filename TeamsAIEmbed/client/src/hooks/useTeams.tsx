import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import * as microsoftTeams from "@microsoft/teams-js";
import { setGlobalSsoToken } from "../lib/queryClient";

interface TeamsContextType {
  inTeams: boolean;
  teamsContext: microsoftTeams.app.Context | null;
  ssoToken: string | null;
  isLoading: boolean;
  error: string | null;
}

const TeamsContext = createContext<TeamsContextType>({
  inTeams: false,
  teamsContext: null,
  ssoToken: null,
  isLoading: true,
  error: null,
});

export function TeamsProvider({ children }: { children: ReactNode }) {
  const [inTeams, setInTeams] = useState(false);
  const [teamsContext, setTeamsContext] = useState<microsoftTeams.app.Context | null>(null);
  const [ssoToken, setSsoToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const initializeTeams = async () => {
      try {
        // Initialize Teams JS SDK
        await microsoftTeams.app.initialize();
        setInTeams(true);

        // Fetch current context
        const context = await microsoftTeams.app.getContext();
        setTeamsContext(context);

        // Fetch Microsoft Entra ID (Azure AD) SSO Auth token
        microsoftTeams.authentication.getAuthToken({
          successCallback: (token: string) => {
            setSsoToken(token);
            setGlobalSsoToken(token);
            setIsLoading(false);
          },
          failureCallback: (reason: string | microsoftTeams.authentication.AuthError) => {
            const errStr = typeof reason === "string" ? reason : reason.message;
            console.warn("Teams SSO token retrieval failed:", errStr);
            setError(errStr);
            setIsLoading(false);
          },
        });
      } catch (err: any) {
        // Not running inside Microsoft Teams tab environment
        console.log("Not running inside Microsoft Teams. Operating in browser fallback mode.");
        setInTeams(false);
        setIsLoading(false);
      }
    };

    initializeTeams();
  }, []);

  return (
    <TeamsContext.Provider value={{ inTeams, teamsContext, ssoToken, isLoading, error }}>
      {children}
    </TeamsContext.Provider>
  );
}

export function useTeams() {
  return useContext(TeamsContext);
}
