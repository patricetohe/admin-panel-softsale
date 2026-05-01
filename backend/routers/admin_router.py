"""
Routes Super Admin — gestion complète de la plateforme
"""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func, desc
from pydantic import BaseModel
from typing import Optional
from datetime import datetime, timedelta
from backend.models.db import (
    User, Merchant, Subscription, Order, Conversation, ActivityLog,
    MerchantStatus, SubscriptionPlan, SubscriptionStatus, get_db,
    SubscriptionPayment, PaymentStatus
)
from backend.services.auth import require_admin, require_super_admin
import uuid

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
def update_merchant_status(merchant_id: str, req: MerchantStatusUpdate, db: Session = Depends(get_db), _=Depends(require_admin)):
    m = db.query(Merchant).filter(Merchant.id == merchant_id).first()
    if not m:
        raise HTTPException(404, "Commerçant non trouvé")
    m.status = req.status
    db.commit()
    return {"message": f"Statut mis à jour : {req.status}"}

@router.delete("/merchants/{merchant_id}")
def delete_merchant(merchant_id: str, db: Session = Depends(get_db), _=Depends(require_super_admin)):
    m = db.query(Merchant).filter(Merchant.id == merchant_id).first()
    if not m:
        raise HTTPException(404, "Commerçant non trouvé")
    db.delete(m)
    db.commit()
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
