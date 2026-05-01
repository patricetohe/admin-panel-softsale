from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel, EmailStr
from backend.models.db import User, Merchant, Subscription, UserRole, SubscriptionPlan, get_db, create_tables
from backend.services.auth import hash_password, verify_password, create_access_token, create_refresh_token, decode_token
from datetime import datetime

router = APIRouter(prefix="/auth", tags=["Auth"])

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

@router.post("/register")
def register(req: RegisterRequest, db: Session = Depends(get_db)):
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
    return {"message": "Compte créé avec succès", "user_id": user.id}

@router.post("/login")
def login(req: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == req.email).first()
    if not user or not verify_password(req.password, user.password_hash):
        raise HTTPException(401, "Email ou mot de passe incorrect")
    if not user.is_active:
        raise HTTPException(403, "Compte suspendu")
    user.last_login = datetime.utcnow()
    db.commit()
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
