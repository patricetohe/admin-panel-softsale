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
    Merchant, Product, Customer, Order, OrderItem, OrderStatus, Conversation,
    ConversationStatus, User, PaymentStatus, get_db
)
from backend.services.auth import get_current_user
from backend.services.logger import log_action
from backend.services.uploads import save_upload
from backend.services import payments as fedapay

router = APIRouter(prefix="/merchant", tags=["Merchant"])


def get_merchant_or_404(user: User, db: Session) -> Merchant:
    """Renvoie la boutique de l'utilisateur (owner) ou celle à laquelle il est rattaché (staff)."""
    m = db.query(Merchant).filter(Merchant.user_id == user.id).first()
    if not m and user.merchant_id:
        m = db.query(Merchant).filter(Merchant.id == user.merchant_id).first()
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
    changes = req.dict(exclude_none=True)
    for k, v in changes.items():
        setattr(m, k, v)
    db.commit()
    log_action(db, "update_settings", user_id=user.id, merchant_id=m.id,
               resource="merchant", resource_id=m.id, details={"keys": list(changes.keys())})
    return {"message": "Paramètres sauvegardés"}


# ─── Détail commande + création manuelle ──────────────────────────────────────
class OrderItemCreate(BaseModel):
    product_id: Optional[str] = None
    product_name: str
    quantity: int
    unit_price: float

class OrderCreate(BaseModel):
    customer_phone: str
    customer_name: Optional[str] = None
    items: List[OrderItemCreate]
    notes: Optional[str] = None
    payment_method: Optional[str] = None

@router.get("/orders/{order_id}")
def get_order(order_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    m = get_merchant_or_404(user, db)
    o = db.query(Order).filter(Order.id == order_id, Order.merchant_id == m.id).first()
    if not o:
        raise HTTPException(404, "Commande non trouvée")
    return {
        "id": o.id, "status": o.status, "total": o.total,
        "payment_status": o.payment_status, "payment_method": o.payment_method,
        "payment_link": o.payment_link, "fedapay_transaction_id": o.fedapay_transaction_id,
        "notes": o.notes, "created_at": o.created_at, "updated_at": o.updated_at,
        "customer": {
            "id": o.customer.id if o.customer else None,
            "name": o.customer.name if o.customer else None,
            "phone": o.customer.phone if o.customer else None,
        },
        "items": [{
            "id": i.id, "product_id": i.product_id, "product_name": i.product_name,
            "quantity": i.quantity, "unit_price": i.unit_price,
            "subtotal": i.quantity * i.unit_price
        } for i in o.items]
    }

@router.post("/orders")
def create_order(req: OrderCreate, db: Session = Depends(get_db),
                 user: User = Depends(get_current_user)):
    m = get_merchant_or_404(user, db)
    if not req.items:
        raise HTTPException(400, "La commande doit contenir au moins un article")

    # Trouver ou créer le client
    customer = db.query(Customer).filter(
        Customer.merchant_id == m.id, Customer.phone == req.customer_phone
    ).first()
    if not customer:
        customer = Customer(merchant_id=m.id, phone=req.customer_phone, name=req.customer_name)
        db.add(customer)
        db.flush()
    elif req.customer_name and not customer.name:
        customer.name = req.customer_name

    total = sum(it.quantity * it.unit_price for it in req.items)
    order = Order(merchant_id=m.id, customer_id=customer.id, total=total,
                  payment_method=req.payment_method, notes=req.notes)
    db.add(order)
    db.flush()

    for it in req.items:
        db.add(OrderItem(order_id=order.id, product_id=it.product_id,
                         product_name=it.product_name, quantity=it.quantity, unit_price=it.unit_price))
        if it.product_id:
            p = db.query(Product).filter(Product.id == it.product_id, Product.merchant_id == m.id).first()
            if p:
                p.stock = max(0, p.stock - it.quantity)
                p.sold_count += it.quantity

    customer.order_count += 1
    customer.last_seen = datetime.utcnow()
    db.commit()
    db.refresh(order)

    log_action(db, "create_order", user_id=user.id, merchant_id=m.id,
               resource="order", resource_id=order.id, details={"total": total, "items": len(req.items)})
    return {"message": "Commande créée", "order_id": order.id, "total": total}


# ─── Détail client + activité ─────────────────────────────────────────────────
@router.get("/customers/{customer_id}")
def get_customer(customer_id: str, db: Session = Depends(get_db),
                 user: User = Depends(get_current_user)):
    m = get_merchant_or_404(user, db)
    c = db.query(Customer).filter(Customer.id == customer_id, Customer.merchant_id == m.id).first()
    if not c:
        raise HTTPException(404, "Client non trouvé")
    orders = db.query(Order).filter(Order.customer_id == c.id).order_by(desc(Order.created_at)).limit(20).all()
    convs = db.query(Conversation).filter(Conversation.customer_id == c.id) \
        .order_by(desc(Conversation.last_message_at)).limit(10).all()
    return {
        "id": c.id, "name": c.name, "phone": c.phone, "email": c.email,
        "total_spent": c.total_spent, "order_count": c.order_count,
        "last_seen": c.last_seen, "tags": c.tags or [], "notes": c.notes,
        "created_at": c.created_at,
        "recent_orders": [{
            "id": o.id, "status": o.status, "total": o.total,
            "created_at": o.created_at
        } for o in orders],
        "recent_conversations": [{
            "id": cv.id, "status": cv.status, "message_count": cv.message_count,
            "last_message_at": cv.last_message_at
        } for cv in convs]
    }


# ─── Analytics : timeseries quotidien ─────────────────────────────────────────
@router.get("/analytics/timeseries")
def analytics_timeseries(days: int = 30, db: Session = Depends(get_db),
                         user: User = Depends(get_current_user)):
    m = get_merchant_or_404(user, db)
    days = max(7, min(days, 90))
    today = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    start = today - timedelta(days=days - 1)

    # Récupère toutes les commandes de la période
    orders = db.query(Order).filter(
        Order.merchant_id == m.id, Order.created_at >= start
    ).all()

    buckets = {}
    for o in orders:
        key = o.created_at.strftime("%Y-%m-%d") if o.created_at else None
        if not key:
            continue
        b = buckets.setdefault(key, {"date": key, "revenue": 0, "orders": 0})
        b["orders"] += 1
        if o.payment_status == PaymentStatus.success:
            b["revenue"] += o.total or 0

    # Remplit les jours sans données
    series = []
    for i in range(days):
        d = (start + timedelta(days=i)).strftime("%Y-%m-%d")
        series.append(buckets.get(d, {"date": d, "revenue": 0, "orders": 0}))
    return {"days": days, "series": series}


# ─── Upload images (catalog/logo) ─────────────────────────────────────────────
@router.post("/uploads/image")
async def upload_image(file: UploadFile = File(...), folder: str = "products",
                        db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    m = get_merchant_or_404(user, db)
    if folder not in {"products", "logos"}:
        raise HTTPException(400, "Dossier non autorisé")
    url = await save_upload(file, subfolder=f"{folder}/{m.id}")
    log_action(db, "upload_image", user_id=user.id, merchant_id=m.id,
               resource="upload", details={"folder": folder, "url": url})
    return {"url": url, "filename": file.filename}


# ─── Paiements (FedaPay) ──────────────────────────────────────────────────────
class PaymentInitRequest(BaseModel):
    order_id: str
    callback_url: Optional[str] = None

@router.post("/payments/initiate")
async def initiate_payment(req: PaymentInitRequest, db: Session = Depends(get_db),
                            user: User = Depends(get_current_user)):
    m = get_merchant_or_404(user, db)
    o = db.query(Order).filter(Order.id == req.order_id, Order.merchant_id == m.id).first()
    if not o:
        raise HTTPException(404, "Commande non trouvée")
    if o.payment_status == PaymentStatus.success:
        raise HTTPException(400, "Cette commande est déjà payée")
    customer = o.customer
    tx = await fedapay.create_transaction(
        amount_xof=o.total,
        customer_phone=customer.phone if customer else "",
        customer_name=customer.name if customer else "Client",
        description=f"Commande #{o.id[:8]}",
        callback_url=req.callback_url,
    )
    o.fedapay_transaction_id = tx["transaction_id"]
    o.payment_link = tx["payment_url"]
    db.commit()
    log_action(db, "initiate_payment", user_id=user.id, merchant_id=m.id,
               resource="order", resource_id=o.id, details={"tx_id": tx["transaction_id"]})
    return tx

@router.post("/payments/{order_id}/verify")
async def verify_payment(order_id: str, db: Session = Depends(get_db),
                         user: User = Depends(get_current_user)):
    m = get_merchant_or_404(user, db)
    o = db.query(Order).filter(Order.id == order_id, Order.merchant_id == m.id).first()
    if not o or not o.fedapay_transaction_id:
        raise HTTPException(404, "Transaction non trouvée")
    res = await fedapay.verify_transaction(o.fedapay_transaction_id)
    if res["status"] in ("approved", "success"):
        o.payment_status = PaymentStatus.success
        o.status = OrderStatus.paid
        # Met à jour le total dépensé du client
        if o.customer:
            o.customer.total_spent = (o.customer.total_spent or 0) + (o.total or 0)
        db.commit()
        log_action(db, "payment_success", user_id=user.id, merchant_id=m.id,
                   resource="order", resource_id=o.id)
    return {"status": res["status"], "order_status": o.status, "payment_status": o.payment_status}


# ─── CRUD Clients ─────────────────────────────────────────────────────────────
class CustomerCreate(BaseModel):
    phone: str
    name: Optional[str] = None
    email: Optional[str] = None
    tags: Optional[List[str]] = None
    notes: Optional[str] = None

class CustomerUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    tags: Optional[List[str]] = None
    notes: Optional[str] = None

@router.post("/customers")
def create_customer(req: CustomerCreate, db: Session = Depends(get_db),
                    user: User = Depends(get_current_user)):
    m = get_merchant_or_404(user, db)
    if db.query(Customer).filter(Customer.merchant_id == m.id, Customer.phone == req.phone).first():
        raise HTTPException(400, "Ce numéro existe déjà dans vos clients")
    c = Customer(merchant_id=m.id, **req.dict(exclude_none=True))
    db.add(c); db.commit(); db.refresh(c)
    log_action(db, "create_customer", user_id=user.id, merchant_id=m.id,
               resource="customer", resource_id=c.id)
    return {"message": "Client créé", "customer_id": c.id}

@router.patch("/customers/{customer_id}")
def update_customer(customer_id: str, req: CustomerUpdate, db: Session = Depends(get_db),
                    user: User = Depends(get_current_user)):
    m = get_merchant_or_404(user, db)
    c = db.query(Customer).filter(Customer.id == customer_id, Customer.merchant_id == m.id).first()
    if not c:
        raise HTTPException(404, "Client non trouvé")
    changes = req.dict(exclude_none=True)
    for k, v in changes.items():
        setattr(c, k, v)
    db.commit()
    log_action(db, "update_customer", user_id=user.id, merchant_id=m.id,
               resource="customer", resource_id=c.id, details={"keys": list(changes.keys())})
    return {"message": "Client mis à jour"}

@router.delete("/customers/{customer_id}")
def delete_customer(customer_id: str, db: Session = Depends(get_db),
                    user: User = Depends(get_current_user)):
    m = get_merchant_or_404(user, db)
    c = db.query(Customer).filter(Customer.id == customer_id, Customer.merchant_id == m.id).first()
    if not c:
        raise HTTPException(404, "Client non trouvé")
    if c.order_count > 0:
        raise HTTPException(400, "Impossible de supprimer un client avec des commandes. Anonymisez-le plutôt.")
    db.delete(c); db.commit()
    log_action(db, "delete_customer", user_id=user.id, merchant_id=m.id,
               resource="customer", resource_id=customer_id)
    return {"message": "Client supprimé"}


# ─── Édition / annulation de commandes ────────────────────────────────────────
class OrderUpdate(BaseModel):
    notes: Optional[str] = None
    payment_method: Optional[str] = None

@router.patch("/orders/{order_id}")
def update_order(order_id: str, req: OrderUpdate, db: Session = Depends(get_db),
                 user: User = Depends(get_current_user)):
    m = get_merchant_or_404(user, db)
    o = db.query(Order).filter(Order.id == order_id, Order.merchant_id == m.id).first()
    if not o:
        raise HTTPException(404, "Commande non trouvée")
    changes = req.dict(exclude_none=True)
    for k, v in changes.items():
        setattr(o, k, v)
    db.commit()
    log_action(db, "update_order", user_id=user.id, merchant_id=m.id,
               resource="order", resource_id=o.id, details={"keys": list(changes.keys())})
    return {"message": "Commande mise à jour"}

@router.delete("/orders/{order_id}")
def cancel_order(order_id: str, db: Session = Depends(get_db),
                 user: User = Depends(get_current_user)):
    """Annulation logique : statut → cancelled. Restaure le stock."""
    m = get_merchant_or_404(user, db)
    o = db.query(Order).filter(Order.id == order_id, Order.merchant_id == m.id).first()
    if not o:
        raise HTTPException(404, "Commande non trouvée")
    if o.status == OrderStatus.cancelled:
        raise HTTPException(400, "Commande déjà annulée")
    if o.payment_status == PaymentStatus.success:
        raise HTTPException(400, "Commande payée — utilisez un remboursement")

    # Restitue le stock
    for it in o.items:
        if it.product_id:
            p = db.query(Product).filter(Product.id == it.product_id).first()
            if p:
                p.stock += it.quantity
                p.sold_count = max(0, (p.sold_count or 0) - it.quantity)
    o.status = OrderStatus.cancelled
    db.commit()
    log_action(db, "cancel_order", user_id=user.id, merchant_id=m.id,
               resource="order", resource_id=o.id)
    return {"message": "Commande annulée, stock restauré"}


# ─── CRUD Conversations ───────────────────────────────────────────────────────
class ConvStatusUpdate(BaseModel):
    status: str  # open / closed / escalated

class MessagePayload(BaseModel):
    role: str  # user / assistant / merchant
    content: str

@router.patch("/conversations/{conv_id}/status")
def update_conversation_status(conv_id: str, req: ConvStatusUpdate, db: Session = Depends(get_db),
                               user: User = Depends(get_current_user)):
    m = get_merchant_or_404(user, db)
    c = db.query(Conversation).filter(Conversation.id == conv_id, Conversation.merchant_id == m.id).first()
    if not c:
        raise HTTPException(404, "Conversation non trouvée")
    if req.status not in ("open", "closed", "escalated"):
        raise HTTPException(400, "Statut invalide")
    c.status = req.status
    db.commit()
    log_action(db, "conv_status", user_id=user.id, merchant_id=m.id,
               resource="conversation", resource_id=c.id, details={"status": req.status})
    return {"message": "Statut mis à jour"}

@router.post("/conversations/{conv_id}/messages")
def send_message(conv_id: str, req: MessagePayload, db: Session = Depends(get_db),
                 user: User = Depends(get_current_user)):
    """Ajoute un message (généralement côté commerçant) à une conversation."""
    m = get_merchant_or_404(user, db)
    c = db.query(Conversation).filter(Conversation.id == conv_id, Conversation.merchant_id == m.id).first()
    if not c:
        raise HTTPException(404, "Conversation non trouvée")
    if req.role not in ("user", "assistant", "merchant"):
        raise HTTPException(400, "Role invalide")
    msgs = list(c.messages or [])
    msgs.append({
        "role": req.role,
        "content": req.content,
        "at": datetime.utcnow().isoformat()
    })
    c.messages = msgs
    c.message_count = len(msgs)
    c.last_message_at = datetime.utcnow()
    db.commit()
    return {"message": "Message ajouté", "count": c.message_count}

@router.delete("/conversations/{conv_id}")
def delete_conversation(conv_id: str, db: Session = Depends(get_db),
                        user: User = Depends(get_current_user)):
    m = get_merchant_or_404(user, db)
    c = db.query(Conversation).filter(Conversation.id == conv_id, Conversation.merchant_id == m.id).first()
    if not c:
        raise HTTPException(404, "Conversation non trouvée")
    db.delete(c); db.commit()
    log_action(db, "delete_conversation", user_id=user.id, merchant_id=m.id,
               resource="conversation", resource_id=conv_id)
    return {"message": "Conversation supprimée"}
