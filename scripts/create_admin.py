"""
Script pour créer le premier compte super admin
Usage: python scripts/create_admin.py
"""
import sys
sys.path.insert(0, '.')
from backend.models.db import create_tables, SessionLocal, User, Merchant, Subscription, UserRole, SubscriptionPlan
from backend.services.auth import hash_password
import uuid

def main():
    create_tables()
    db = SessionLocal()
    email = input("Email admin : ").strip() or "admin@wacommerce.tg"
    password = input("Mot de passe : ").strip() or "Admin123!"
    name = input("Nom complet : ").strip() or "Super Admin"

    existing = db.query(User).filter(User.email == email).first()
    if existing:
        existing.role = UserRole.super_admin
        db.commit()
        print(f"✅ Rôle super_admin attribué à {email}")
        return

    user = User(id=str(uuid.uuid4()), email=email, password_hash=hash_password(password),
                full_name=name, role=UserRole.super_admin, is_active=True, is_verified=True)
    db.add(user)
    db.flush()
    merchant = Merchant(id=str(uuid.uuid4()), user_id=user.id, name="WA Commerce Admin", phone_number="+22800000000")
    db.add(merchant)
    db.flush()
    sub = Subscription(id=str(uuid.uuid4()), merchant_id=merchant.id, plan=SubscriptionPlan.enterprise)
    db.add(sub)
    db.commit()
    print(f"✅ Compte super admin créé : {email}")
    print(f"   Connectez-vous sur http://localhost:3000/auth/login")

if __name__ == "__main__":
    main()
