export interface AgentStep {
  category: 'RAG Search Strategy' | 'Tool Discovery' | 'Cognitive Synthesis' | 'Role Personalization' | 'Self-Correction' | 'General';
  thought: string;
  action?: string;
  observation?: string;
  timestamp: string;
}

export interface AgentState {
  conversationId: string;
  userId: string;
  userProfile?: {
    email: string;
    firstName: string;
    lastName: string;
    role: string;
    department: string;
  };
  steps: AgentStep[];
  currentStatus: string;
}

export class AgentStateManager {
  private states = new Map<string, AgentState>();

  initializeState(conversationId: string, userId: string, profile?: any): AgentState {
    const state: AgentState = {
      conversationId,
      userId,
      userProfile: profile || {
        email: "guest@enterprise.com",
        firstName: "Guest",
        lastName: "User",
        role: "Standard Staff",
        department: "Operations"
      },
      steps: [],
      currentStatus: "Initialized"
    };
    this.states.set(conversationId, state);
    return state;
  }

  getState(conversationId: string): AgentState | undefined {
    return this.states.get(conversationId);
  }

  addStep(
    conversationId: string,
    category: AgentStep['category'],
    thought: string,
    action?: string,
    observation?: string
  ): AgentStep {
    const state = this.states.get(conversationId);
    const step: AgentStep = {
      category,
      thought,
      action,
      observation,
      timestamp: new Date().toISOString()
    };
    
    if (state) {
      state.steps.push(step);
      state.currentStatus = action ? `Executing: ${action}` : `Reasoning [${category}]`;
    }
    
    return step;
  }

  clearState(conversationId: string) {
    this.states.delete(conversationId);
  }
}

export const agentStateManager = new AgentStateManager();

