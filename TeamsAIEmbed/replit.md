# Overview

A Microsoft Teams Tab-based application that embeds an AI Agent powered by AWS Bedrock LLMs and orchestrated through Topcoder MCP Gateway. The system provides conversational AI capabilities for project management, user administration, and data analysis tasks within Teams environments. Built as a full-stack application with React frontend, Express backend, and PostgreSQL database.

# User Preferences

Preferred communication style: Simple, everyday language.

# System Architecture

## Frontend Architecture

**React + ShadCN UI Framework**: Modern React application using TypeScript with a comprehensive component library based on Radix UI primitives. The UI follows Microsoft's design principles to integrate seamlessly with Teams environments.

**State Management**: TanStack React Query for server state management with optimistic updates and caching. Local component state managed through React hooks.

**Routing**: Wouter for lightweight client-side routing with conditional rendering based on authentication state.

**Real-time Communication**: WebSocket integration for streaming AI responses and real-time status updates during tool execution.

## Backend Architecture

**Express.js Server**: RESTful API server with middleware for authentication, logging, and error handling. WebSocket support for real-time bidirectional communication.

**Authentication Strategy**: Replit Auth integration with OpenID Connect for development environments. Production-ready for Azure AD/Entra ID integration for Teams SSO authentication.

**Database Layer**: Drizzle ORM with PostgreSQL for type-safe database operations. Schema includes users, conversations, messages, and tool invocations with proper relationships and indexing.

**AI Service Integration**: Modular AI service layer designed for AWS Bedrock integration with LangChain.js. Currently implements OpenAI as a fallback with streaming response capabilities.

**Tool Orchestration**: Pluggable tool system with support for project management, user administration, and data analysis tools. Designed to integrate with Topcoder MCP Gateway for external tool execution.

## Data Storage Solutions

**Primary Database**: PostgreSQL with connection pooling via Neon serverless driver. Includes session storage table required for authentication middleware.

**Schema Design**: 
- User management with profile information
- Conversation threading with message history
- Tool invocation tracking with results storage
- Session management for authentication persistence

**Migration Strategy**: Drizzle Kit for schema migrations with environment-based configuration.

## Authentication and Authorization

**Session Management**: PostgreSQL-backed session store with configurable TTL and security settings.

**Development Auth**: Replit Auth with OIDC discovery for seamless development experience.

**Production Ready**: Architecture supports Azure AD/Entra ID integration for Microsoft Teams SSO with tenant validation.

**Security Features**: CSRF protection, secure cookie settings, and environment-based secret management.

# External Dependencies

## Core Technologies
- **React**: Frontend framework with TypeScript support
- **Express.js**: Backend server framework
- **PostgreSQL**: Primary database with Neon serverless driver
- **Drizzle ORM**: Type-safe database operations and migrations

## UI and Styling
- **ShadCN/UI**: Component library built on Radix UI primitives
- **Tailwind CSS**: Utility-first CSS framework with custom design tokens
- **Lucide Icons**: Icon library with FontAwesome fallback

## Authentication and Session Management
- **Replit Auth**: Development authentication with OIDC
- **connect-pg-simple**: PostgreSQL session store
- **OpenID Client**: Authentication protocol implementation

## AI and Tool Integration
- **OpenAI SDK**: LLM integration (fallback for AWS Bedrock)
- **WebSocket**: Real-time communication for streaming responses
- **Planned**: AWS Bedrock via LangChain.js for production AI services
- **Planned**: Topcoder MCP Gateway for external tool orchestration

## Development and Build Tools
- **Vite**: Frontend build tool and development server
- **TypeScript**: Type safety across frontend and backend
- **ESBuild**: Backend bundling for production deployment
- **Replit Plugins**: Development experience enhancements for Replit environment