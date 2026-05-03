"""
Routes Super Admin — gestion complète de la plateforme
"""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func, desc, or_
from pydantic import BaseModel
from typing import Optional
from datetime import datetime, timedelta
from backend.models.db import (
    User, Merchant, Subscription, Order, Conversation, ActivityLog,
    MerchantStatus, SubscriptionPlan, SubscriptionStatus, get_db,
    SubscriptionPayment, PaymentStatus, Product, UserRole
)
from backend.services.auth import require_admin, require_super_admin, hash_password
from backend.services.logger import log_action
from fastapi.responses import StreamingResponse
import io
import csv

router = APIRouter(prefix="/admin", tags=["Admin"])

# ─── Dashboard KPIs ──────────────────────────────────────────────────────────
@router.get("/dashboard")
def get_dashboard(db: Session = Depends(get_db), _=Depends(require_admin)):
    total_merchants = db.query(Merchant).count()
    active_merchants = db.query(Merchant).filter(Merchant.status == MerchantStatus.active).count()
    trial_merchants = db.query(Merchant).filter(Merchant.status == MerchantStatus.trial).count()
    total_orders = db.query(Order).count()
    total_revenue = db.query(func.sum(Order.total)).scalar() or 0
    total_conversations = db.query(Conversation).count()
    this_month = datetime.utcnow().replace(day=1)
    monthly_revenue = db.query(func.sum(Order.total)).filter(Order.created_at >= this_month).scalar() or 0
    new_merchants_month = db.query(Merchant).filter(Merchant.created_at >= this_month).count()
    return {
        "merchants": {"total": total_merchants, "active": active_merchants, "trial": trial_merchants, "new_this_month": new_merchants_month},
        "revenue": {"total_xof": total_revenue, "monthly_xof": monthly_revenue},
        "orders": {"total": total_orders},
        "conversations": {"total": total_conversations},
    }

# ─── Gestion Commerçants ─────────────────────────────────────────────────────
@router.get("/merchants")
def list_merchants(
    page: int = 1, limit: int = 20,
    status: Optional[str] = None, search: Optional[str] = None,
    db: Session = Depends(get_db), _=Depends(require_admin)
):
    q = db.query(Merchant)
    if status:
        q = q.filter(Merchant.status == status)
    if search:
        q = q.filter(Merchant.name.ilike(f"%{search}%"))
    total = q.count()
    merchants = q.order_by(desc(Merchant.created_at)).offset((page-1)*limit).limit(limit).all()
    return {
        "total": total, "page": page, "limit": limit,
        "merchants": [{"id": m.id, "name": m.name, "phone": m.phone_number, "status": m.status,
                       "created_at": m.created_at, "products_count": len(m.products),
                       "orders_count": len(m.orders), "plan": m.subscription.plan if m.subscription else "none"} for m in merchants]
    }

@router.get("/merchants/{merchant_id}")
def get_merchant(merchant_id: str, db: Session = Depends(get_db), _=Depends(require_admin)):
    m = db.query(Merchant).filter(Merchant.id == merchant_id).first()
    if not m:
        raise HTTPException(404, "Commerçant non trouvé")
    return {
        "id": m.id, "name": m.name, "phone": m.phone_number, "status": m.status,
        "country": m.country, "currency": m.currency, "created_at": m.created_at,
        "subscription": {"plan": m.subscription.plan, "status": m.subscription.status,
                        "expires_at": m.subscription.expires_at} if m.subscription else None,
        "stats": {"products": len(m.products), "customers": len(m.customers),
                  "orders": len(m.orders), "conversations": len(m.conversations)}
    }

class MerchantStatusUpdate(BaseModel):
    status: str
    reason: Optional[str] = None

@router.patch("/merchants/{merchant_id}/status")
def update_merchant_status(merchant_id: str, req: MerchantStatusUpdate, db: Session = Depends(get_db),
                           admin: User = Depends(require_admin)):
    m = db.query(Merchant).filter(Merchant.id == merchant_id).first()
    if not m:
        raise HTTPException(404, "Commerçant non trouvé")
    old = m.status
    m.status = req.status
    db.commit()
    log_action(db, "update_merchant_status", user_id=admin.id, merchant_id=m.id,
               resource="merchant", resource_id=m.id,
               details={"old": str(old), "new": req.status, "reason": req.reason})
    return {"message": f"Statut mis à jour : {req.status}"}

@router.delete("/merchants/{merchant_id}")
def delete_merchant(merchant_id: str, db: Session = Depends(get_db),
                    admin: User = Depends(require_super_admin)):
    m = db.query(Merchant).filter(Merchant.id == merchant_id).first()
    if not m:
        raise HTTPException(404, "Commerçant non trouvé")
    name = m.name
    db.delete(m)
    db.commit()
    log_action(db, "delete_merchant", user_id=admin.id,
               resource="merchant", resource_id=merchant_id, details={"name": name})
    return {"message": "Commerçant supprimé"}

# ─── Abonnements ─────────────────────────────────────────────────────────────
PLANS = {
    "free":       {"price": 0,      "max_products": 10,   "max_messages": 500,   "max_customers": 100},
    "starter":    {"price": 15000,  "max_products": 50,   "max_messages": 2000,  "max_customers": 500},
    "pro":        {"price": 35000,  "max_products": 200,  "max_messages": 10000, "max_customers": 2000},
    "enterprise": {"price": 75000,  "max_products": 9999, "max_messages": 99999, "max_customers": 99999},
}

@router.get("/plans")
def get_plans(_=Depends(require_admin)):
    return PLANS

@router.patch("/subscriptions/{merchant_id}")
def update_subscription(merchant_id: str, plan: str, db: Session = Depends(get_db), _=Depends(require_admin)):
    sub = db.query(Subscription).filter(Subscription.merchant_id == merchant_id).first()
    if not sub:
        raise HTTPException(404, "Abonnement non trouvé")
    if plan not in PLANS:
        raise HTTPException(400, "Plan invalide")
    p = PLANS[plan]
    sub.plan = plan
    sub.price_xof = p["price"]
    sub.max_products = p["max_products"]
    sub.max_messages_month = p["max_messages"]
    sub.max_customers = p["max_customers"]
    sub.expires_at = datetime.utcnow() + timedelta(days=30)
    sub.status = SubscriptionStatus.active
    db.commit()
    return {"message": f"Plan mis à jour : {plan}"}

# ─── Comptabilité ─────────────────────────────────────────────────────────────
@router.get("/accounting/overview")
def accounting_overview(db: Session = Depends(get_db), _=Depends(require_admin)):
    total_gmv = db.query(func.sum(Order.total)).scalar() or 0
    commission_rate = 0.05
    total_commission = total_gmv * commission_rate
    sub_revenue = db.query(func.sum(SubscriptionPayment.amount_xof)).filter(
        SubscriptionPayment.status == PaymentStatus.success).scalar() or 0
    return {
        "gmv_total_xof": total_gmv,
        "commission_total_xof": total_commission,
        "subscription_revenue_xof": sub_revenue,
        "total_revenue_xof": total_commission + sub_revenue,
        "commission_rate": commission_rate,
    }

@router.get("/accounting/monthly")
def accounting_monthly(year: int = None, db: Session = Depends(get_db), _=Depends(require_admin)):
    year = year or datetime.utcnow().year
    results = []
    for month in range(1, 13):
        start = datetime(year, month, 1)
        end = datetime(year, month+1, 1) if month < 12 else datetime(year+1, 1, 1)
        gmv = db.query(func.sum(Order.total)).filter(Order.created_at >= start, Order.created_at < end).scalar() or 0
        results.append({"month": month, "year": year, "gmv_xof": gmv, "commission_xof": gmv * 0.05})
    return results

# ─── Logs & monitoring ────────────────────────────────────────────────────────
@router.get("/logs")
def get_logs(page: int = 1, limit: int = 50, db: Session = Depends(get_db), _=Depends(require_admin)):
    total = db.query(ActivityLog).count()
    logs = db.query(ActivityLog).order_by(desc(ActivityLog.created_at)).offset((page-1)*limit).limit(limit).all()
    return {
        "total": total, "page": page,
        "logs": [{"id": l.id, "action": l.action, "resource": l.resource,
                  "details": l.details, "created_at": l.created_at} for l in logs]
    }

# ─── Toutes les conversations ─────────────────────────────────────────────────
@router.get("/conversations")
def all_conversations(page: int = 1, limit: int = 20, db: Session = Depends(get_db), _=Depends(require_admin)):
    total = db.query(Conversation).count()
    convs = db.query(Conversation).order_by(desc(Conversation.last_message_at)).offset((page-1)*limit).limit(limit).all()
    return {
        "total": total,
        "conversations": [{"id": c.id, "merchant_id": c.merchant_id, "customer_phone": c.customer_phone,
                           "customer_name": c.customer_name, "status": c.status,
                           "message_count": c.message_count, "last_message_at": c.last_message_at} for c in convs]
    }


# ─── Utilisateurs (super admin) ───────────────────────────────────────────────
class UserRoleUpdate(BaseModel):
    role: str

class CreateAdminRequest(BaseModel):
    email: str
    password: str
    full_name: str
    role: str = "admin"  # admin ou support

@router.get("/users")
def list_users(
    page: int = 1, limit: int = 20, role: Optional[str] = None, search: Optional[str] = None,
    db: Session = Depends(get_db), _=Depends(require_admin)
):
    q = db.query(User)
    if role:
        q = q.filter(User.role == role)
    if search:
        q = q.filter((User.email.ilike(f"%{search}%")) | (User.full_name.ilike(f"%{search}%")))
    total = q.count()
    users = q.order_by(desc(User.created_at)).offset((page-1)*limit).limit(limit).all()
    return {
        "total": total, "page": page,
        "users": [{
            "id": u.id, "email": u.email, "full_name": u.full_name,
            "role": u.role, "is_active": u.is_active, "is_verified": u.is_verified,
            "last_login": u.last_login, "created_at": u.created_at,
            "merchant_id": u.merchant.id if u.merchant else None,
            "merchant_name": u.merchant.name if u.merchant else None,
        } for u in users]
    }

@router.patch("/users/{user_id}/role")
def update_user_role(user_id: str, req: UserRoleUpdate, db: Session = Depends(get_db),
                     admin: User = Depends(require_super_admin)):
    if req.role not in [r.value for r in UserRole]:
        raise HTTPException(400, f"Rôle invalide. Valides : {[r.value for r in UserRole]}")
    u = db.query(User).filter(User.id == user_id).first()
    if not u:
        raise HTTPException(404, "Utilisateur non trouvé")
    old = u.role
    u.role = req.role
    db.commit()
    log_action(db, "update_user_role", user_id=admin.id,
               resource="user", resource_id=u.id, details={"old": str(old), "new": req.role})
    return {"message": "Rôle mis à jour"}

@router.patch("/users/{user_id}/active")
def toggle_user_active(user_id: str, active: bool, db: Session = Depends(get_db),
                       admin: User = Depends(require_admin)):
    u = db.query(User).filter(User.id == user_id).first()
    if not u:
        raise HTTPException(404, "Utilisateur non trouvé")
    u.is_active = active
    db.commit()
    log_action(db, "toggle_user_active", user_id=admin.id,
               resource="user", resource_id=u.id, details={"is_active": active})
    return {"message": "Statut mis à jour"}

@router.delete("/users/{user_id}")
def delete_user(user_id: str, db: Session = Depends(get_db),
                admin: User = Depends(require_super_admin)):
    u = db.query(User).filter(User.id == user_id).first()
    if not u:
        raise HTTPException(404, "Utilisateur non trouvé")
    if u.id == admin.id:
        raise HTTPException(400, "Impossible de supprimer son propre compte")
    db.delete(u)
    db.commit()
    log_action(db, "delete_user", user_id=admin.id, resource="user", resource_id=user_id)
    return {"message": "Utilisateur supprimé"}

@router.post("/users")
def create_admin_user(req: CreateAdminRequest, db: Session = Depends(get_db),
                      admin: User = Depends(require_super_admin)):
    if req.role not in ["admin", "support", "super_admin"]:
        raise HTTPException(400, "Rôle réservé")
    if len(req.password) < 8:
        raise HTTPException(400, "Mot de passe trop court (8 caractères min)")
    if db.query(User).filter(User.email == req.email).first():
        raise HTTPException(400, "Email déjà utilisé")
    u = User(email=req.email, password_hash=hash_password(req.password),
             full_name=req.full_name, role=req.role, is_active=True, is_verified=True)
    db.add(u)
    db.commit()
    db.refresh(u)
    log_action(db, "create_admin", user_id=admin.id, resource="user", resource_id=u.id,
               details={"role": req.role, "email": req.email})
    return {"message": "Utilisateur créé", "user_id": u.id}


# ─── Produits cross-merchant ──────────────────────────────────────────────────
@router.get("/products")
def list_all_products(
    page: int = 1, limit: int = 20, search: Optional[str] = None,
    merchant_id: Optional[str] = None,
    db: Session = Depends(get_db), _=Depends(require_admin)
):
    q = db.query(Product)
    if search:
        q = q.filter(Product.name.ilike(f"%{search}%"))
    if merchant_id:
        q = q.filter(Product.merchant_id == merchant_id)
    total = q.count()
    rows = q.order_by(desc(Product.created_at)).offset((page-1)*limit).limit(limit).all()
    return {
        "total": total, "page": page,
        "products": [{
            "id": p.id, "name": p.name, "price": p.price, "stock": p.stock,
            "category": p.category, "is_active": p.is_active, "sold_count": p.sold_count,
            "merchant_id": p.merchant_id,
            "merchant_name": p.merchant.name if p.merchant else None,
        } for p in rows]
    }


# ─── Tous les abonnements ─────────────────────────────────────────────────────
@router.get("/subscriptions")
def list_all_subscriptions(
    page: int = 1, limit: int = 20, plan: Optional[str] = None, status: Optional[str] = None,
    db: Session = Depends(get_db), _=Depends(require_admin)
):
    q = db.query(Subscription)
    if plan:
        q = q.filter(Subscription.plan == plan)
    if status:
        q = q.filter(Subscription.status == status)
    total = q.count()
    subs = q.order_by(desc(Subscription.created_at)).offset((page-1)*limit).limit(limit).all()
    return {
        "total": total, "page": page,
        "subscriptions": [{
            "id": s.id, "merchant_id": s.merchant_id,
            "merchant_name": s.merchant.name if s.merchant else None,
            "plan": s.plan, "status": s.status, "price_xof": s.price_xof,
            "started_at": s.started_at, "expires_at": s.expires_at,
            "auto_renew": s.auto_renew, "messages_used": s.messages_used,
            "max_messages_month": s.max_messages_month,
        } for s in subs]
    }

@router.get("/subscriptions/{sub_id}/payments")
def list_subscription_payments(sub_id: str, db: Session = Depends(get_db), _=Depends(require_admin)):
    sub = db.query(Subscription).filter(Subscription.id == sub_id).first()
    if not sub:
        raise HTTPException(404, "Abonnement non trouvé")
    payments = db.query(SubscriptionPayment).filter(SubscriptionPayment.subscription_id == sub_id) \
        .order_by(desc(SubscriptionPayment.created_at)).all()
    return {
        "subscription_id": sub_id,
        "payments": [{
            "id": p.id, "amount_xof": p.amount_xof, "payment_method": p.payment_method,
            "status": p.status, "paid_at": p.paid_at, "created_at": p.created_at
        } for p in payments]
    }


# ─── Paramètres système (commission, plans) ───────────────────────────────────
_SYSTEM_SETTINGS = {
    "commission_rate": 0.05,
    "currency": "XOF",
    "platform_name": "WA Commerce",
    "support_email": "support@wacommerce.tg",
    "trial_days": 14,
}

class SystemSettingsUpdate(BaseModel):
    commission_rate: Optional[float] = None
    platform_name: Optional[str] = None
    support_email: Optional[str] = None
    trial_days: Optional[int] = None

@router.get("/settings")
def get_admin_settings(_=Depends(require_admin)):
    return {**_SYSTEM_SETTINGS, "plans": PLANS}

@router.patch("/settings")
def update_admin_settings(req: SystemSettingsUpdate, db: Session = Depends(get_db),
                          admin: User = Depends(require_super_admin)):
    changes = req.dict(exclude_none=True)
    if "commission_rate" in changes and not (0 <= changes["commission_rate"] <= 1):
        raise HTTPException(400, "Le taux de commission doit être entre 0 et 1")
    _SYSTEM_SETTINGS.update(changes)
    log_action(db, "update_admin_settings", user_id=admin.id,
               resource="settings", details=changes)
    return {**_SYSTEM_SETTINGS, "plans": PLANS}


# ─── Exports CSV ──────────────────────────────────────────────────────────────
def _stream_csv(rows: list[list], headers: list[str], filename: str) -> StreamingResponse:
    buf = io.StringIO()
    writer = csv.writer(buf, quoting=csv.QUOTE_MINIMAL)
    writer.writerow(headers)
    for r in rows:
        writer.writerow(r)
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )

@router.get("/exports/merchants.csv")
def merchants_export_csv(db: Session = Depends(get_db), _=Depends(require_admin)):
    merchants = db.query(Merchant).all()
    rows = [[
        m.id, m.name, m.phone_number, m.status, m.country,
        m.subscription.plan if m.subscription else "",
        len(m.products), len(m.orders),
        m.created_at.isoformat() if m.created_at else ""
    ] for m in merchants]
    return _stream_csv(
        rows,
        ["id", "name", "phone", "status", "country", "plan", "products_count", "orders_count", "created_at"],
        "merchants.csv"
    )

@router.get("/exports/accounting.csv")
def accounting_export_csv(year: int = None, db: Session = Depends(get_db), _=Depends(require_admin)):
    year = year or datetime.utcnow().year
    rows = []
    for month in range(1, 13):
        start = datetime(year, month, 1)
        end = datetime(year, month+1, 1) if month < 12 else datetime(year+1, 1, 1)
        gmv = db.query(func.sum(Order.total)).filter(Order.created_at >= start, Order.created_at < end).scalar() or 0
        rows.append([year, month, gmv, gmv * _SYSTEM_SETTINGS["commission_rate"]])
    return _stream_csv(rows, ["year", "month", "gmv_xof", "commission_xof"], f"accounting_{year}.csv")


# ─── CRUD complet commerçants ─────────────────────────────────────────────────
class CreateMerchantRequest(BaseModel):
    email: str
    password: str
    full_name: str
    merchant_name: str
    phone_number: str
    country: Optional[str] = "TG"
    currency: Optional[str] = "XOF"
    plan: Optional[str] = "free"

class MerchantUpdate(BaseModel):
    name: Optional[str] = None
    phone_number: Optional[str] = None
    country: Optional[str] = None
    currency: Optional[str] = None
    description: Optional[str] = None
    timezone: Optional[str] = None

@router.post("/merchants")
def create_merchant_admin(req: CreateMerchantRequest, db: Session = Depends(get_db),
                          admin: User = Depends(require_admin)):
    if len(req.password) < 8:
        raise HTTPException(400, "Mot de passe trop court (8 caractères min)")
    if db.query(User).filter(User.email == req.email).first():
        raise HTTPException(400, "Email déjà utilisé")
    if req.plan not in PLANS:
        raise HTTPException(400, "Plan invalide")
    user = User(email=req.email, password_hash=hash_password(req.password),
                full_name=req.full_name, role=UserRole.merchant, is_active=True, is_verified=True)
    db.add(user); db.flush()
    m = Merchant(user_id=user.id, name=req.merchant_name, phone_number=req.phone_number,
                 country=req.country, currency=req.currency)
    db.add(m); db.flush()
    p = PLANS[req.plan]
    sub = Subscription(merchant_id=m.id, plan=req.plan, price_xof=p["price"],
                       max_products=p["max_products"], max_messages_month=p["max_messages"],
                       max_customers=p["max_customers"])
    db.add(sub); db.commit()
    log_action(db, "create_merchant", user_id=admin.id, merchant_id=m.id,
               resource="merchant", resource_id=m.id, details={"plan": req.plan})
    return {"message": "Commerçant créé", "merchant_id": m.id, "user_id": user.id}

@router.patch("/merchants/{merchant_id}")
def update_merchant_admin(merchant_id: str, req: MerchantUpdate, db: Session = Depends(get_db),
                          admin: User = Depends(require_admin)):
    m = db.query(Merchant).filter(Merchant.id == merchant_id).first()
    if not m:
        raise HTTPException(404, "Commerçant non trouvé")
    changes = req.dict(exclude_none=True)
    for k, v in changes.items():
        setattr(m, k, v)
    db.commit()
    log_action(db, "update_merchant", user_id=admin.id, merchant_id=m.id,
               resource="merchant", resource_id=m.id, details={"keys": list(changes.keys())})
    return {"message": "Commerçant mis à jour"}


# ─── Actions sur produits (admin) ─────────────────────────────────────────────
@router.patch("/products/{product_id}/active")
def toggle_product_active(product_id: str, active: bool, db: Session = Depends(get_db),
                          admin: User = Depends(require_admin)):
    p = db.query(Product).filter(Product.id == product_id).first()
    if not p:
        raise HTTPException(404, "Produit non trouvé")
    p.is_active = active
    db.commit()
    log_action(db, "toggle_product_active", user_id=admin.id, merchant_id=p.merchant_id,
               resource="product", resource_id=p.id, details={"is_active": active})
    return {"message": "Produit mis à jour"}

@router.delete("/products/{product_id}")
def delete_product_admin(product_id: str, db: Session = Depends(get_db),
                         admin: User = Depends(require_super_admin)):
    p = db.query(Product).filter(Product.id == product_id).first()
    if not p:
        raise HTTPException(404, "Produit non trouvé")
    merchant_id, name = p.merchant_id, p.name
    db.delete(p); db.commit()
    log_action(db, "delete_product", user_id=admin.id, merchant_id=merchant_id,
               resource="product", resource_id=product_id, details={"name": name})
    return {"message": "Produit supprimé"}


# ─── Actions sur conversations (admin) ────────────────────────────────────────
class ConversationStatusUpdate(BaseModel):
    status: str  # open / closed / escalated

@router.patch("/conversations/{conv_id}/status")
def update_conversation_status_admin(conv_id: str, req: ConversationStatusUpdate,
                                     db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    c = db.query(Conversation).filter(Conversation.id == conv_id).first()
    if not c:
        raise HTTPException(404, "Conversation non trouvée")
    if req.status not in ("open", "closed", "escalated"):
        raise HTTPException(400, "Statut invalide")
    c.status = req.status
    db.commit()
    log_action(db, "update_conversation_status", user_id=admin.id, merchant_id=c.merchant_id,
               resource="conversation", resource_id=c.id, details={"status": req.status})
    return {"message": "Statut mis à jour"}

@router.delete("/conversations/{conv_id}")
def delete_conversation_admin(conv_id: str, db: Session = Depends(get_db),
                              admin: User = Depends(require_super_admin)):
    c = db.query(Conversation).filter(Conversation.id == conv_id).first()
    if not c:
        raise HTTPException(404, "Conversation non trouvée")
    merchant_id = c.merchant_id
    db.delete(c); db.commit()
    log_action(db, "delete_conversation", user_id=admin.id, merchant_id=merchant_id,
               resource="conversation", resource_id=conv_id)
    return {"message": "Conversation supprimée"}


# ─── Logs : suppression individuelle et purge ─────────────────────────────────
@router.delete("/logs/{log_id}")
def delete_log(log_id: str, db: Session = Depends(get_db),
               admin: User = Depends(require_super_admin)):
    l = db.query(ActivityLog).filter(ActivityLog.id == log_id).first()
    if not l:
        raise HTTPException(404, "Log non trouvé")
    db.delete(l); db.commit()
    return {"message": "Log supprimé"}

@router.post("/logs/clear")
def clear_logs(older_than_days: int = 30, db: Session = Depends(get_db),
               admin: User = Depends(require_super_admin)):
    cutoff = datetime.utcnow() - timedelta(days=older_than_days)
    deleted = db.query(ActivityLog).filter(ActivityLog.created_at < cutoff).delete()
    db.commit()
    log_action(db, "clear_logs", user_id=admin.id, resource="logs",
               details={"older_than_days": older_than_days, "deleted": deleted})
    return {"message": f"{deleted} logs supprimés", "deleted": deleted}


# ─── Utilisateurs d'une boutique ──────────────────────────────────────────────
class MerchantUserCreate(BaseModel):
    email: str
    password: str
    full_name: str
    role: str = "merchant"  # merchant ou support local

class MerchantUserUpdate(BaseModel):
    full_name: Optional[str] = None
    role: Optional[str] = None
    is_active: Optional[bool] = None

@router.get("/merchants/{merchant_id}/users")
def list_merchant_users(merchant_id: str, db: Session = Depends(get_db),
                        _=Depends(require_admin)):
    m = db.query(Merchant).filter(Merchant.id == merchant_id).first()
    if not m:
        raise HTTPException(404, "Commerçant non trouvé")
    users = db.query(User).filter(
        or_(User.id == m.user_id, User.merchant_id == m.id)
    ).all()
    return {
        "merchant_id": merchant_id, "total": len(users),
        "users": [{
            "id": u.id, "email": u.email, "full_name": u.full_name,
            "role": u.role, "is_active": u.is_active, "is_verified": u.is_verified,
            "is_owner": u.id == m.user_id,
            "last_login": u.last_login, "created_at": u.created_at,
        } for u in users]
    }

@router.post("/merchants/{merchant_id}/users")
def add_merchant_user(merchant_id: str, req: MerchantUserCreate,
                      db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    m = db.query(Merchant).filter(Merchant.id == merchant_id).first()
    if not m:
        raise HTTPException(404, "Commerçant non trouvé")
    if len(req.password) < 8:
        raise HTTPException(400, "Mot de passe trop court (8 caractères min)")
    if db.query(User).filter(User.email == req.email).first():
        raise HTTPException(400, "Email déjà utilisé")
    if req.role not in ("merchant", "support"):
        raise HTTPException(400, "Rôle invalide pour un staff (merchant ou support)")
    u = User(email=req.email, password_hash=hash_password(req.password),
             full_name=req.full_name, role=req.role, merchant_id=m.id,
             is_active=True, is_verified=True)
    db.add(u); db.commit(); db.refresh(u)
    log_action(db, "add_merchant_user", user_id=admin.id, merchant_id=m.id,
               resource="user", resource_id=u.id, details={"role": req.role})
    return {"message": "Utilisateur ajouté", "user_id": u.id}

@router.patch("/merchants/{merchant_id}/users/{user_id}")
def update_merchant_user(merchant_id: str, user_id: str, req: MerchantUserUpdate,
                         db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    m = db.query(Merchant).filter(Merchant.id == merchant_id).first()
    if not m:
        raise HTTPException(404, "Commerçant non trouvé")
    u = db.query(User).filter(User.id == user_id).first()
    if not u or (u.id != m.user_id and u.merchant_id != m.id):
        raise HTTPException(404, "Utilisateur non lié à cette boutique")
    changes = req.dict(exclude_none=True)
    if "role" in changes and changes["role"] not in ("merchant", "support", "admin"):
        raise HTTPException(400, "Rôle invalide")
    for k, v in changes.items():
        setattr(u, k, v)
    db.commit()
    log_action(db, "update_merchant_user", user_id=admin.id, merchant_id=m.id,
               resource="user", resource_id=u.id, details={"keys": list(changes.keys())})
    return {"message": "Utilisateur mis à jour"}


# ─── CRUD Plans tarifaires ────────────────────────────────────────────────────
class PlanCreate(BaseModel):
    key: str  # ex: starter, pro, custom_2026
    price: float
    max_products: int
    max_messages: int
    max_customers: int

class PlanUpdate(BaseModel):
    price: Optional[float] = None
    max_products: Optional[int] = None
    max_messages: Optional[int] = None
    max_customers: Optional[int] = None

@router.post("/plans")
def create_plan(req: PlanCreate, db: Session = Depends(get_db),
                admin: User = Depends(require_super_admin)):
    if req.key in PLANS:
        raise HTTPException(400, "Cette clé de plan existe déjà")
    if not req.key.replace("_", "").isalnum():
        raise HTTPException(400, "Clé invalide (alphanumérique + _)")
    PLANS[req.key] = {
        "price": req.price, "max_products": req.max_products,
        "max_messages": req.max_messages, "max_customers": req.max_customers,
    }
    log_action(db, "create_plan", user_id=admin.id, resource="plan",
               resource_id=req.key, details=PLANS[req.key])
    return {"message": "Plan créé", "plan": PLANS[req.key]}

@router.patch("/plans/{plan_key}")
def update_plan(plan_key: str, req: PlanUpdate, db: Session = Depends(get_db),
                admin: User = Depends(require_super_admin)):
    if plan_key not in PLANS:
        raise HTTPException(404, "Plan inconnu")
    changes = req.dict(exclude_none=True)
    PLANS[plan_key].update(changes)
    log_action(db, "update_plan", user_id=admin.id, resource="plan",
               resource_id=plan_key, details=changes)
    return {"message": "Plan mis à jour", "plan": PLANS[plan_key]}

@router.delete("/plans/{plan_key}")
def delete_plan(plan_key: str, db: Session = Depends(get_db),
                admin: User = Depends(require_super_admin)):
    if plan_key not in PLANS:
        raise HTTPException(404, "Plan inconnu")
    if plan_key in ("free", "starter", "pro", "enterprise"):
        raise HTTPException(400, "Impossible de supprimer un plan système")
    using = db.query(Subscription).filter(Subscription.plan == plan_key).count()
    if using > 0:
        raise HTTPException(400, f"{using} commerçant(s) utilisent ce plan")
    PLANS.pop(plan_key)
    log_action(db, "delete_plan", user_id=admin.id, resource="plan", resource_id=plan_key)
    return {"message": "Plan supprimé"}


# ─── RBAC : permissions par rôle ──────────────────────────────────────────────
ALL_PERMISSIONS = [
    "merchants.view", "merchants.create", "merchants.edit", "merchants.delete", "merchants.suspend",
    "users.view", "users.create", "users.edit", "users.delete",
    "products.view", "products.create", "products.edit", "products.delete",
    "orders.view", "orders.create", "orders.edit", "orders.cancel",
    "customers.view", "customers.create", "customers.edit", "customers.delete",
    "conversations.view", "conversations.reply", "conversations.delete",
    "subscriptions.view", "subscriptions.edit",
    "plans.view", "plans.edit",
    "accounting.view", "accounting.export",
    "logs.view", "logs.delete",
    "settings.view", "settings.edit",
    "permissions.edit",
]

# Permissions par défaut. Modifiables via /admin/permissions.
_PERMISSIONS = {
    "super_admin": list(ALL_PERMISSIONS),
    "admin": [p for p in ALL_PERMISSIONS if p not in (
        "permissions.edit", "plans.edit", "merchants.delete", "users.delete", "logs.delete"
    )],
    "support": [
        "merchants.view", "users.view", "products.view", "orders.view",
        "customers.view", "conversations.view", "conversations.reply",
        "subscriptions.view", "accounting.view", "logs.view",
    ],
    "merchant": [
        "products.view", "products.create", "products.edit", "products.delete",
        "orders.view", "orders.create", "orders.edit", "orders.cancel",
        "customers.view", "customers.create", "customers.edit", "customers.delete",
        "conversations.view", "conversations.reply",
        "subscriptions.view", "settings.view", "settings.edit",
    ],
}

@router.get("/permissions")
def get_permissions(_=Depends(require_admin)):
    return {"all_permissions": ALL_PERMISSIONS, "by_role": _PERMISSIONS}

class PermissionsUpdate(BaseModel):
    by_role: dict  # {role: [perm, ...]}

@router.patch("/permissions")
def update_permissions(req: PermissionsUpdate, db: Session = Depends(get_db),
                       admin: User = Depends(require_super_admin)):
    for role, perms in req.by_role.items():
        if role not in ("super_admin", "admin", "support", "merchant"):
            raise HTTPException(400, f"Rôle inconnu : {role}")
        if not isinstance(perms, list):
            raise HTTPException(400, "Permissions doit être une liste")
        invalid = [p for p in perms if p not in ALL_PERMISSIONS]
        if invalid:
            raise HTTPException(400, f"Permissions inconnues : {invalid}")
    # super_admin garde toujours toutes les permissions
    _PERMISSIONS["super_admin"] = list(ALL_PERMISSIONS)
    for role, perms in req.by_role.items():
        if role != "super_admin":
            _PERMISSIONS[role] = perms
    log_action(db, "update_permissions", user_id=admin.id, resource="permissions",
               details={"roles": list(req.by_role.keys())})
    return {"by_role": _PERMISSIONS}


def get_role_permissions(role) -> list:
    """Helper utilisé par /auth/me pour renvoyer les permissions du user."""
    role_str = role.value if hasattr(role, "value") else str(role)
    # Si str() renvoie "UserRole.super_admin", on prend la partie après le point
    if "." in role_str:
        role_str = role_str.split(".")[-1]
    return _PERMISSIONS.get(role_str, [])


# ─── CRUD Produits côté admin (création + édition d'un produit existant) ──────
class AdminProductCreate(BaseModel):
    name: str
    description: Optional[str] = None
    price: float
    stock: int = 0
    category: Optional[str] = None
    image_url: Optional[str] = None
    is_active: bool = True

class AdminProductUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    price: Optional[float] = None
    stock: Optional[int] = None
    category: Optional[str] = None
    image_url: Optional[str] = None
    is_active: Optional[bool] = None

@router.post("/merchants/{merchant_id}/products")
def create_product_admin(merchant_id: str, req: AdminProductCreate,
                          db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    m = db.query(Merchant).filter(Merchant.id == merchant_id).first()
    if not m:
        raise HTTPException(404, "Commerçant non trouvé")
    p = Product(merchant_id=m.id, **req.dict())
    db.add(p); db.commit(); db.refresh(p)
    log_action(db, "admin_create_product", user_id=admin.id, merchant_id=m.id,
               resource="product", resource_id=p.id, details={"name": p.name})
    return {"message": "Produit créé", "product_id": p.id}

@router.patch("/products/{product_id}")
def update_product_admin(product_id: str, req: AdminProductUpdate,
                          db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    p = db.query(Product).filter(Product.id == product_id).first()
    if not p:
        raise HTTPException(404, "Produit non trouvé")
    changes = req.dict(exclude_none=True)
    for k, v in changes.items():
        setattr(p, k, v)
    db.commit()
    log_action(db, "admin_update_product", user_id=admin.id, merchant_id=p.merchant_id,
               resource="product", resource_id=p.id, details={"keys": list(changes.keys())})
    return {"message": "Produit mis à jour"}
