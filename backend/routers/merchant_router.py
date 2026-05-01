"""
Routes Commerçant — gestion de sa boutique
"""
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session
from sqlalchemy import func, desc
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime, timedelta
from backend.models.db import (
    Merchant, Product, Customer, Order, OrderStatus, Conversation,
    ConversationStatus, User, get_db
)
from backend.services.auth import get_current_user

router = APIRouter(prefix="/merchant", tags=["Merchant"])


def get_merchant_or_404(user: User, db: Session) -> Merchant:
    m = db.query(Merchant).filter(Merchant.user_id == user.id).first()
    if not m:
        raise HTTPException(404, "Boutique non trouvée")
    return m


# ─── Dashboard ───────────────────────────────────────────────────────────────
@router.get("/dashboard")
def dashboard(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    m = get_merchant_or_404(user, db)
    today = datetime.utcnow().replace(hour=0, minute=0, second=0)
    this_month = datetime.utcnow().replace(day=1, hour=0, minute=0, second=0)

    revenue_today = db.query(func.sum(Order.total)).filter(
        Order.merchant_id == m.id, Order.payment_status == "success", Order.created_at >= today
    ).scalar() or 0
    revenue_month = db.query(func.sum(Order.total)).filter(
        Order.merchant_id == m.id, Order.payment_status == "success", Order.created_at >= this_month
    ).scalar() or 0
    orders_today = db.query(Order).filter(Order.merchant_id == m.id, Order.created_at >= today).count()
    active_convs = db.query(Conversation).filter(
        Conversation.merchant_id == m.id, Conversation.status == ConversationStatus.open
    ).count()
    total_customers = db.query(Customer).filter(Customer.merchant_id == m.id).count()
    low_stock = db.query(Product).filter(Product.merchant_id == m.id, Product.stock <= 5, Product.is_active == True).count()

    return {
        "merchant": {"id": m.id, "name": m.name, "status": m.status},
        "revenue": {"today_xof": revenue_today, "month_xof": revenue_month},
        "orders": {"today": orders_today},
        "conversations": {"active": active_convs},
        "customers": {"total": total_customers},
        "alerts": {"low_stock_products": low_stock},
        "subscription": {"plan": m.subscription.plan if m.subscription else "free",
                        "messages_used": m.subscription.messages_used if m.subscription else 0,
                        "messages_limit": m.subscription.max_messages_month if m.subscription else 500},
    }


# ─── Catalogue Produits ───────────────────────────────────────────────────────
class ProductCreate(BaseModel):
    name: str
    description: Optional[str] = None
    price: float
    stock: int = 0
    category: Optional[str] = None
    image_url: Optional[str] = None

class ProductUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    price: Optional[float] = None
    stock: Optional[int] = None
    category: Optional[str] = None
    image_url: Optional[str] = None
    is_active: Optional[bool] = None

@router.get("/catalog")
def list_products(
    page: int = 1, limit: int = 20, search: Optional[str] = None, category: Optional[str] = None,
    db: Session = Depends(get_db), user: User = Depends(get_current_user)
):
    m = get_merchant_or_404(user, db)
    q = db.query(Product).filter(Product.merchant_id == m.id)
    if search:
        q = q.filter(Product.name.ilike(f"%{search}%"))
    if category:
        q = q.filter(Product.category == category)
    total = q.count()
    products = q.order_by(desc(Product.created_at)).offset((page-1)*limit).limit(limit).all()
    return {
        "total": total, "page": page,
        "products": [{"id": p.id, "name": p.name, "description": p.description, "price": p.price,
                      "stock": p.stock, "category": p.category, "image_url": p.image_url,
                      "is_active": p.is_active, "sold_count": p.sold_count} for p in products]
    }

@router.post("/catalog")
def create_product(req: ProductCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    m = get_merchant_or_404(user, db)
    sub = m.subscription
    if sub and len(m.products) >= sub.max_products:
        raise HTTPException(403, f"Limite de {sub.max_products} produits atteinte. Améliorez votre plan.")
    p = Product(merchant_id=m.id, **req.dict())
    db.add(p)
    db.commit()
    db.refresh(p)
    return {"message": "Produit créé", "product_id": p.id}

@router.patch("/catalog/{product_id}")
def update_product(product_id: str, req: ProductUpdate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    m = get_merchant_or_404(user, db)
    p = db.query(Product).filter(Product.id == product_id, Product.merchant_id == m.id).first()
    if not p:
        raise HTTPException(404, "Produit non trouvé")
    for k, v in req.dict(exclude_none=True).items():
        setattr(p, k, v)
    db.commit()
    return {"message": "Produit mis à jour"}

@router.delete("/catalog/{product_id}")
def delete_product(product_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    m = get_merchant_or_404(user, db)
    p = db.query(Product).filter(Product.id == product_id, Product.merchant_id == m.id).first()
    if not p:
        raise HTTPException(404, "Produit non trouvé")
    p.is_active = False
    db.commit()
    return {"message": "Produit désactivé"}


# ─── Commandes ────────────────────────────────────────────────────────────────
@router.get("/orders")
def list_orders(
    page: int = 1, limit: int = 20, status: Optional[str] = None,
    db: Session = Depends(get_db), user: User = Depends(get_current_user)
):
    m = get_merchant_or_404(user, db)
    q = db.query(Order).filter(Order.merchant_id == m.id)
    if status:
        q = q.filter(Order.status == status)
    total = q.count()
    orders = q.order_by(desc(Order.created_at)).offset((page-1)*limit).limit(limit).all()
    return {
        "total": total,
        "orders": [{"id": o.id, "status": o.status, "total": o.total, "payment_status": o.payment_status,
                    "customer_name": o.customer.name if o.customer else "Inconnu",
                    "customer_phone": o.customer.phone if o.customer else "",
                    "items_count": len(o.items), "created_at": o.created_at} for o in orders]
    }

@router.patch("/orders/{order_id}/status")
def update_order_status(order_id: str, status: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    m = get_merchant_or_404(user, db)
    o = db.query(Order).filter(Order.id == order_id, Order.merchant_id == m.id).first()
    if not o:
        raise HTTPException(404, "Commande non trouvée")
    o.status = status
    db.commit()
    return {"message": f"Commande mise à jour : {status}"}


# ─── Clients (CRM) ────────────────────────────────────────────────────────────
@router.get("/customers")
def list_customers(
    page: int = 1, limit: int = 20, search: Optional[str] = None,
    db: Session = Depends(get_db), user: User = Depends(get_current_user)
):
    m = get_merchant_or_404(user, db)
    q = db.query(Customer).filter(Customer.merchant_id == m.id)
    if search:
        q = q.filter((Customer.name.ilike(f"%{search}%")) | (Customer.phone.ilike(f"%{search}%")))
    total = q.count()
    customers = q.order_by(desc(Customer.total_spent)).offset((page-1)*limit).limit(limit).all()
    return {
        "total": total,
        "customers": [{"id": c.id, "name": c.name, "phone": c.phone, "email": c.email,
                       "total_spent": c.total_spent, "order_count": c.order_count,
                       "last_seen": c.last_seen, "tags": c.tags} for c in customers]
    }


# ─── Conversations ────────────────────────────────────────────────────────────
@router.get("/conversations")
def list_conversations(
    page: int = 1, limit: int = 20, status: Optional[str] = None,
    db: Session = Depends(get_db), user: User = Depends(get_current_user)
):
    m = get_merchant_or_404(user, db)
    q = db.query(Conversation).filter(Conversation.merchant_id == m.id)
    if status:
        q = q.filter(Conversation.status == status)
    total = q.count()
    convs = q.order_by(desc(Conversation.last_message_at)).offset((page-1)*limit).limit(limit).all()
    return {
        "total": total,
        "conversations": [{"id": c.id, "customer_phone": c.customer_phone, "customer_name": c.customer_name,
                           "status": c.status, "message_count": c.message_count,
                           "last_message_at": c.last_message_at} for c in convs]
    }

@router.get("/conversations/{conv_id}/messages")
def get_messages(conv_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    m = get_merchant_or_404(user, db)
    c = db.query(Conversation).filter(Conversation.id == conv_id, Conversation.merchant_id == m.id).first()
    if not c:
        raise HTTPException(404, "Conversation non trouvée")
    return {"conversation_id": conv_id, "customer": c.customer_name, "messages": c.messages}


# ─── Analytics ────────────────────────────────────────────────────────────────
@router.get("/analytics")
def analytics(period: str = "month", db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    m = get_merchant_or_404(user, db)
    if period == "week":
        start = datetime.utcnow() - timedelta(days=7)
    elif period == "month":
        start = datetime.utcnow().replace(day=1)
    else:
        start = datetime.utcnow().replace(month=1, day=1)

    revenue = db.query(func.sum(Order.total)).filter(
        Order.merchant_id == m.id, Order.payment_status == "success", Order.created_at >= start
    ).scalar() or 0
    orders_count = db.query(Order).filter(Order.merchant_id == m.id, Order.created_at >= start).count()
    new_customers = db.query(Customer).filter(Customer.merchant_id == m.id, Customer.created_at >= start).count()
    top_products = db.query(Product).filter(Product.merchant_id == m.id).order_by(desc(Product.sold_count)).limit(5).all()

    return {
        "period": period,
        "revenue_xof": revenue,
        "orders_count": orders_count,
        "new_customers": new_customers,
        "conversion_rate": round(orders_count / max(new_customers, 1) * 100, 1),
        "top_products": [{"name": p.name, "sold": p.sold_count, "revenue": p.sold_count * p.price} for p in top_products]
    }


# ─── Paramètres boutique ──────────────────────────────────────────────────────
class MerchantSettings(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    twilio_account_sid: Optional[str] = None
    twilio_auth_token: Optional[str] = None
    twilio_phone_number: Optional[str] = None
    fedapay_key: Optional[str] = None
    agent_personality: Optional[str] = None
    working_hours: Optional[dict] = None

@router.get("/settings")
def get_settings(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    m = get_merchant_or_404(user, db)
    return {
        "id": m.id, "name": m.name, "description": m.description,
        "phone_number": m.phone_number, "twilio_phone_number": m.twilio_phone_number,
        "agent_personality": m.agent_personality, "working_hours": m.working_hours,
        "has_twilio": bool(m.twilio_account_sid),
        "has_fedapay": bool(m.fedapay_key),
    }

@router.patch("/settings")
def update_settings(req: MerchantSettings, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    m = get_merchant_or_404(user, db)
    for k, v in req.dict(exclude_none=True).items():
        setattr(m, k, v)
    db.commit()
    return {"message": "Paramètres sauvegardés"}
