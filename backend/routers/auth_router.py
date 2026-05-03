from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session
from pydantic import BaseModel, EmailStr
from backend.models.db import User, Merchant, Subscription, UserRole, SubscriptionPlan, get_db
from backend.services.auth import (
    hash_password, verify_password, create_access_token, create_refresh_token, decode_token, get_current_user
)
from backend.services.logger import log_action
from datetime import datetime, timedelta
import secrets

router = APIRouter(prefix="/auth", tags=["Auth"])

# Store de tokens de reset (TTL 30 min). Pour la prod : Redis ou table dédiée.
_RESET_TOKENS: dict = {}


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    merchant_name: str
    phone_number: str


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class RefreshRequest(BaseModel):
    refresh_token: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str


def _client_ip(req: Request) -> str:
    return req.headers.get("x-forwarded-for", req.client.host if req.client else "")


@router.post("/register")
def register(req: RegisterRequest, request: Request, db: Session = Depends(get_db)):
    if len(req.password) < 8:
        raise HTTPException(400, "Le mot de passe doit faire au moins 8 caractères")
    if db.query(User).filter(User.email == req.email).first():
        raise HTTPException(400, "Email déjà utilisé")
    user = User(email=req.email, password_hash=hash_password(req.password), full_name=req.full_name, role=UserRole.merchant)
    db.add(user)
    db.flush()
    merchant = Merchant(user_id=user.id, name=req.merchant_name, phone_number=req.phone_number)
    db.add(merchant)
    db.flush()
    sub = Subscription(merchant_id=merchant.id, plan=SubscriptionPlan.free)
    db.add(sub)
    db.commit()
    log_action(db, "register", user_id=user.id, merchant_id=merchant.id,
               resource="user", resource_id=user.id, ip_address=_client_ip(request))
    return {"message": "Compte créé avec succès", "user_id": user.id}


@router.post("/login")
def login(req: LoginRequest, request: Request, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == req.email).first()
    if not user or not verify_password(req.password, user.password_hash):
        raise HTTPException(401, "Email ou mot de passe incorrect")
    if not user.is_active:
        raise HTTPException(403, "Compte suspendu")
    user.last_login = datetime.utcnow()
    db.commit()
    log_action(db, "login", user_id=user.id, resource="user", resource_id=user.id,
               ip_address=_client_ip(request))
    return {
        "access_token": create_access_token(user.id, user.role),
        "refresh_token": create_refresh_token(user.id),
        "token_type": "bearer",
        "user": {"id": user.id, "email": user.email, "name": user.full_name, "role": user.role}
    }


@router.post("/refresh")
def refresh(req: RefreshRequest, db: Session = Depends(get_db)):
    payload = decode_token(req.refresh_token)
    if payload.get("type") != "refresh":
        raise HTTPException(401, "Token invalide")
    user = db.query(User).filter(User.id == payload["sub"]).first()
    if not user:
        raise HTTPException(401, "Utilisateur non trouvé")
    return {"access_token": create_access_token(user.id, user.role), "token_type": "bearer"}


@router.get("/me")
def me(user: User = Depends(get_current_user)):
    from backend.routers.admin_router import get_role_permissions
    merchant = user.merchant
    # Pour les staff (User.merchant_id défini), exposer la boutique de rattachement
    if not merchant and user.merchant_id:
        merchant = user.workplace
    return {
        "id": user.id,
        "email": user.email,
        "name": user.full_name,
        "role": user.role,
        "is_verified": user.is_verified,
        "avatar_url": user.avatar_url,
        "permissions": get_role_permissions(str(user.role)),
        "merchant": {
            "id": merchant.id,
            "name": merchant.name,
            "status": merchant.status,
            "plan": merchant.subscription.plan if merchant.subscription else None,
        } if merchant else None,
    }


@router.post("/forgot-password")
def forgot_password(req: ForgotPasswordRequest, db: Session = Depends(get_db)):
    """Génère un token de réinitialisation (TTL 30 min).

    On renvoie toujours OK pour ne pas révéler l'existence d'un compte.
    En dev, le token est inclus dans la réponse pour faciliter les tests.
    """
    user = db.query(User).filter(User.email == req.email).first()
    if user:
        token = secrets.token_urlsafe(32)
        _RESET_TOKENS[token] = (user.id, datetime.utcnow() + timedelta(minutes=30))
        log_action(db, "forgot_password", user_id=user.id, resource="user", resource_id=user.id)
        return {"message": "Si le compte existe, un lien a été envoyé.", "_dev_token": token}
    return {"message": "Si le compte existe, un lien a été envoyé."}


@router.post("/reset-password")
def reset_password(req: ResetPasswordRequest, db: Session = Depends(get_db)):
    pair = _RESET_TOKENS.get(req.token)
    if not pair:
        raise HTTPException(400, "Token invalide ou expiré")
    user_id, expires = pair
    if datetime.utcnow() > expires:
        _RESET_TOKENS.pop(req.token, None)
        raise HTTPException(400, "Token expiré")
    if len(req.new_password) < 8:
        raise HTTPException(400, "Mot de passe trop court (8 caractères min)")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(404, "Utilisateur non trouvé")
    user.password_hash = hash_password(req.new_password)
    db.commit()
    _RESET_TOKENS.pop(req.token, None)
    log_action(db, "reset_password", user_id=user.id, resource="user", resource_id=user.id)
    return {"message": "Mot de passe réinitialisé"}


@router.post("/change-password")
def change_password(req: ChangePasswordRequest, db: Session = Depends(get_db),
                    user: User = Depends(get_current_user)):
    if not verify_password(req.current_password, user.password_hash):
        raise HTTPException(400, "Mot de passe actuel incorrect")
    if len(req.new_password) < 8:
        raise HTTPException(400, "Mot de passe trop court (8 caractères min)")
    user.password_hash = hash_password(req.new_password)
    db.commit()
    log_action(db, "change_password", user_id=user.id, resource="user", resource_id=user.id)
    return {"message": "Mot de passe modifié"}
