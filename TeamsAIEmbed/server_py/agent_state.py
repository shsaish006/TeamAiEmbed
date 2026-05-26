import datetime

class AgentStep:
    def __init__(self, category: str, thought: str, action: str = None, observation: str = None):
        self.category = category
        self.thought = thought
        self.action = action
        self.observation = observation
        self.timestamp = datetime.datetime.utcnow().isoformat()

    def to_dict(self):
        return {
            "category": self.category,
            "thought": self.thought,
            "action": self.action,
            "observation": self.observation,
            "timestamp": self.timestamp
        }

class AgentState:
    def __init__(self, conversation_id: str, user_id: str, user_profile: dict = None):
        self.conversation_id = conversation_id
        self.user_id = user_id
        self.user_profile = user_profile or {
            "email": "guest@enterprise.com",
            "firstName": "Guest",
            "lastName": "User",
            "role": "Standard Staff",
            "department": "Operations"
        }
        self.steps = []
        self.current_status = "Initialized"

    def to_dict(self):
        return {
            "conversationId": self.conversation_id,
            "userId": self.user_id,
            "userProfile": self.user_profile,
            "steps": [s.to_dict() for s in self.steps],
            "currentStatus": self.current_status
        }

class AgentStateManager:
    def __init__(self):
        self.states = {}

    def initialize_state(self, conversation_id: str, user_id: str, profile: dict = None) -> AgentState:
        state = AgentState(conversation_id, user_id, profile)
        self.states[conversation_id] = state
        return state

    def get_state(self, conversation_id: str) -> AgentState:
        return self.states.get(conversation_id)

    def add_step(self, conversation_id: str, category: str, thought: str, action: str = None, observation: str = None) -> AgentStep:
        state = self.states.get(conversation_id)
        step = AgentStep(category, thought, action, observation)
        
        if state:
            state.steps.append(step)
            state.current_status = f"Executing: {action}" if action else f"Reasoning [{category}]"
            
        return step

    def clear_state(self, conversation_id: str):
        if conversation_id in self.states:
            del self.states[conversation_id]

agent_state_manager = AgentStateManager()

