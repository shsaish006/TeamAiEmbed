import session from "express-session";
import type { Express, RequestHandler } from "express";
import memorystore from "memorystore";
import { storage } from "./storage";

const MemoryStore = memorystore(session);

// Configure resilient in-memory session store
export function getSession() {
  const sessionTtl = 7 * 24 * 60 * 60 * 1000; // 1 week
  const sessionStore = new MemoryStore({
    checkPeriod: sessionTtl
  });
  
  return session({
    secret: process.env.SESSION_SECRET || "enterprise_session_secret_128_bit_key",
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: false, // Set to true if running over HTTPS in production
      maxAge: sessionTtl,
    },
  });
}

/**
 * Initializes session authentication.
 * Removes Replit OIDC and sets up standard passwordless local custom login.
 */
export async function setupAuth(app: Express) {
  app.set("trust proxy", 1);
  app.use(getSession());

  // Local dev login endpoint (Bypasses Replit Auth OIDC entirely)
  app.post("/api/login", async (req, res) => {
    try {
      const { email, firstName, lastName, role, department } = req.body;
      
      if (!email) {
        return res.status(400).json({ message: "Email is required to sign in." });
      }

      // Create or update custom user profile
      const customUser = {
        email: email.trim(),
        firstName: (firstName || "Teams").trim(),
        lastName: (lastName || "User").trim(),
        role: (role || "Standard Staff").trim(),
        department: (department || "Operations").trim(),
        profileImageUrl: null,
      };

      const dbUser = await storage.upsertUser(customUser);

      // Save user ID to session
      (req.session as any).userId = dbUser.id;

      console.log(`Custom user logged in via dev session: ${dbUser.email} (${dbUser.role})`);
      res.json(dbUser);
    } catch (error) {
      console.error("Local custom login failed:", error);
      res.status(500).json({ message: "Login failed" });
    }
  });

  // Local dev logout endpoint
  app.get("/api/logout", (req, res) => {
    req.session.destroy((err) => {
      if (err) {
        console.error("Session destruction error:", err);
      }
      res.redirect("/");
    });
  });
}

/**
 * Request handler to check authentication.
 * Returns true if authenticated via local session, or falls back.
 */
export const isAuthenticated: RequestHandler = async (req, res, next) => {
  const userId = (req.session as any)?.userId;

  if (!userId) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  try {
    const dbUser = await storage.getUser(userId);
    if (!dbUser) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    // Set user profile in request context
    (req as any).user = {
      ...dbUser,
      claims: {
        sub: dbUser.id,
        email: dbUser.email,
        first_name: dbUser.firstName,
        last_name: dbUser.lastName,
      }
    };
    
    (req as any).isAuthenticated = () => true;

    return next();
  } catch (error) {
    console.error("Authentication check failed:", error);
    res.status(401).json({ message: "Unauthorized" });
  }
};
