import { Request, Response, NextFunction, RequestHandler } from "express";
import jwt from "jsonwebtoken";
import jwksClient from "jwks-rsa";
import { storage } from "../storage";

// Microsoft public key endpoint for token signature validation
const client = jwksClient({
  jwksUri: "https://login.microsoftonline.com/common/discovery/v2.0/keys",
  cache: true,
  rateLimit: true,
  jwksRequestsPerMinute: 10,
});

function getSigningKey(header: jwt.JwtHeader, callback: jwt.SigningKeyCallback) {
  if (!header.kid) {
    return callback(new Error("No kid key found in JWT header"));
  }
  client.getSigningKey(header.kid, (err, key) => {
    if (err) {
      return callback(err);
    }
    const signingKey = key?.getPublicKey();
    callback(null, signingKey);
  });
}

/**
 * Express middleware to validate Entra ID (Azure AD) SSO Tokens injected by Teams.
 * Also supports a dev fallback mode if Teams SSO environment variables are not configured.
 */
export const validateTeamsSSO: RequestHandler = async (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;

  // Fallback to local session authentication if no Bearer token is passed
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    // If running in strict Teams SSO mode, reject immediately
    if (process.env.TEAMS_SSO_STRICT === "true") {
      res.status(401).json({ message: "Missing Microsoft Teams SSO token" });
      return;
    }
    
    // Dev mode session check
    const userId = (req.session as any)?.userId;
    if (userId) {
      try {
        const dbUser = await storage.getUser(userId);
        if (dbUser) {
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
        }
      } catch (err) {
        console.error("SSO dev session check error:", err);
      }
    }

    res.status(401).json({ message: "Unauthorized. Please authenticate." });
    return;
  }

  const token = authHeader.split(" ")[1];

  try {
    // Decode the token to inspect the audience & issuer
    const decodedToken = jwt.decode(token, { complete: true });
    if (!decodedToken || typeof decodedToken === "string") {
      res.status(401).json({ message: "Invalid token structure" });
      return;
    }

    const claims = decodedToken.payload as any;
    const tenantId = claims.tid;
    
    // Optional: Validate tenant matches configured tenant
    const allowedTenant = process.env.TEAMS_ALLOWED_TENANT_ID;
    if (allowedTenant && tenantId !== allowedTenant) {
      res.status(403).json({ message: "Access denied: Unauthorized tenant/organization" });
      return;
    }

    // Verify token signature, expiration, and audience
    const clientAppId = process.env.TEAMS_APP_CLIENT_ID || claims.aud; // Fallback to token's aud in dev
    
    jwt.verify(
      token,
      getSigningKey,
      {
        audience: clientAppId,
        issuer: [
          `https://login.microsoftonline.com/${tenantId}/v2.0`,
          `https://sts.windows.net/${tenantId}/`
        ],
      },
      async (err, verifiedToken) => {
        if (err) {
          console.error("SSO Token Verification failed:", err.message);
          res.status(401).json({ message: `SSO Token verification failed: ${err.message}` });
          return;
        }

        const tokenClaims = verifiedToken as any;
        
        // Extract user identity claims
        const userId = tokenClaims.oid || tokenClaims.sub;
        const email = tokenClaims.preferred_username || tokenClaims.upn || tokenClaims.email;
        const name = tokenClaims.name || "Teams User";
        const [firstName, ...rest] = name.split(" ");
        const lastName = rest.join(" ");

        // Upsert user into database to ensure session persistence
        const dbUser = await storage.upsertUser({
          id: userId,
          email: email,
          firstName: firstName || "Teams",
          lastName: lastName || "User",
          profileImageUrl: null,
        });

        // Set user context on the request
        (req as any).user = {
          ...dbUser,
          claims: {
            sub: dbUser.id,
            email: dbUser.email,
            first_name: dbUser.firstName,
            last_name: dbUser.lastName,
          },
          expires_at: tokenClaims.exp,
        };

        // Inject standard passport session properties
        (req as any).isAuthenticated = () => true;

        next();
      }
    );
  } catch (error) {
    console.error("SSO validation unexpected error:", error);
    res.status(500).json({ message: "Internal Auth validation failure" });
  }
};
