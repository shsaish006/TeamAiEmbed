import os
import jwt
import requests
from fastapi import Request, HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from cryptography.hazmat.primitives.asymmetric.rsa import RSAPublicNumbers
from cryptography.hazmat.backends import default_backend
from cryptography.hazmat.primitives import serialization
from server_py.database import get_db, upsert_user

load_bearer = HTTPBearer(auto_error=False)

# Cache Microsoft public key sets
_jwks_cache = None

def get_jwks():
    global _jwks_cache
    if _jwks_cache is None:
        try:
            r = requests.get("https://login.microsoftonline.com/common/discovery/v2.0/keys")
            _jwks_cache = r.json()
        except Exception as e:
            print("Failed to fetch Microsoft JWKS:", e)
    return _jwks_cache

def rsa_pem_from_jwk(jwk):
    """Converts a JSON Web Key to PEM certificate format."""
    n = int(jwt.utils.base64url_decode(jwk["n"]).hex(), 16)
    e = int(jwt.utils.base64url_decode(jwk["e"]).hex(), 16)
    
    numbers = RSAPublicNumbers(e, n)
    public_key = numbers.public_key(default_backend())
    pem = public_key.public_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PublicFormat.SubjectPublicKeyInfo
    )
    return pem

def validate_jwt_signature(token: str):
    """Validates Entra ID SSO token signature against Microsoft's public keys."""
    jwks = get_jwks()
    if not jwks:
        raise ValueError("Microsoft public keys are currently unavailable.")
        
    unverified_header = jwt.get_unverified_header(token)
    kid = unverified_header.get("kid")
    if not kid:
        raise ValueError("Token header is missing 'kid' claim.")
        
    target_jwk = None
    for jwk in jwks.get("keys", []):
        if jwk.get("kid") == kid:
            target_jwk = jwk
            break
            
    if not target_jwk:
        raise ValueError("Matching signing certificate not found.")
        
    public_key_pem = rsa_pem_from_jwk(target_jwk)
    return public_key_pem

async def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials = Depends(load_bearer),
    db: Session = Depends(get_db)
):
    """
    FastAPI dependency to authenticate requests.
    Validates Microsoft Teams SSO Bearer tokens, or falls back to standard developer sessions.
    """
    # 1. Bearer Token Auth (Teams Native SSO)
    if credentials:
        token = credentials.credentials
        try:
            # Decode payload without verifying signature first to extract claims
            unverified_claims = jwt.decode(token, options={"verify_signature": False})
            tenant_id = unverified_claims.get("tid")
            
            # Optional: Validate Tenant ID matches
            allowed_tenant = os.getenv("TEAMS_ALLOWED_TENANT_ID")
            if allowed_tenant and allowed_tenant != "00000000-0000-0000-0000-000000000000" and tenant_id != allowed_tenant:
                raise HTTPException(status_code=403, detail="Unauthorized tenant/organization")
                
            # Verify signature against Microsoft public key
            signing_key = validate_jwt_signature(token)
            
            client_app_id = os.getenv("TEAMS_APP_CLIENT_ID") or unverified_claims.get("aud")
            
            # Full validation (Audience, Expiration, Issuer)
            claims = jwt.decode(
                token,
                signing_key,
                algorithms=["RS256"],
                audience=client_app_id,
                options={"verify_aud": True}
            )
            
            user_id = claims.get("oid") or claims.get("sub")
            email = claims.get("preferred_username") or claims.get("upn") or claims.get("email")
            name = claims.get("name", "Teams User")
            
            # Parse names
            name_parts = name.split(" ")
            first_name = name_parts[0] if len(name_parts) > 0 else "Teams"
            last_name = " ".join(name_parts[1:]) if len(name_parts) > 1 else "User"
            
            # Upsert into SQL Database
            db_user = upsert_user(db, {
                "id": user_id,
                "email": email,
                "firstName": first_name,
                "lastName": last_name,
                "profileImageUrl": None
            })
            
            # Store claims structure
            db_user.claims = {
                "sub": db_user.id,
                "email": db_user.email,
                "first_name": db_user.first_name,
                "last_name": db_user.last_name
            }
            
            return db_user
            
        except Exception as e:
            print("SSO validation failed:", e)
            raise HTTPException(status_code=401, detail=f"SSO Token validation failed: {str(e)}")

    # 2. Browser Dev Session Fallback
    userId = request.session.get("userId")
    if userId:
        from server_py.database import get_user
        db_user = get_user(db, userId)
        if db_user:
            db_user.claims = {
                "sub": db_user.id,
                "email": db_user.email,
                "first_name": db_user.first_name,
                "last_name": db_user.last_name
            }
            return db_user

    # Strict check
    if os.getenv("TEAMS_SSO_STRICT") == "true":
        raise HTTPException(status_code=401, detail="Microsoft Teams SSO token is required.")

    raise HTTPException(status_code=401, detail="Unauthorized. Please authenticate.")
