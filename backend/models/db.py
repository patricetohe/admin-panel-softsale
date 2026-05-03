"""
Modèles SQLAlchemy — base de données complète du SaaS
PostgreSQL avec SQLite en fallback pour le développement local
"""
from sqlalchemy import (
    create_engine, Column, String, Integer, Float, Boolean,
    DateTime, Text, ForeignKey, Enum as SAEnum, JSON
)
from sqlalchemy.orm import declarative_base, relationship, sessionmaker
from sqlalchemy.sql import func
from sqlalchemy.dialects.postgresql import UUID
import uuid
import enum
import os

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./whatsapp_saas.db")
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False} if "sqlite" in DATABASE_URL else {})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def generate_uuid():
    return str(uuid.uuid4())


# ─── Enums ────────────────────────────────────────────────────────────────────

class UserRole(str, enum.Enum):
    super_admin = "super_admin"
    admin = "admin"
    support = "support"
    merchant = "merchant"

class MerchantStatus(str, enum.Enum):
    active = "active"
    suspended = "suspended"
    trial = "trial"
    cancelled = "cancelled"

class SubscriptionPlan(str, enum.Enum):
    free = "free"
    starter = "starter"
    pro = "pro"
    enterprise = "enterprise"

class SubscriptionStatus(str, enum.Enum):
    active = "active"
    expired = "expired"
    cancelled = "cancelled"
    past_due = "past_due"

class OrderStatus(str, enum.Enum):
    pending = "pending"
    paid = "paid"
    processing = "processing"
    delivered = "delivered"
    cancelled = "cancelled"
    refunded = "refunded"

class ConversationStatus(str, enum.Enum):
    open = "open"
    closed = "closed"
    escalated = "escalated"

class PaymentStatus(str, enum.Enum):
    pending = "pending"
    success = "success"
    failed = "failed"
    refunded = "refunded"


# ─── Tables ───────────────────────────────────────────────────────────────────

class User(Base):
    __tablename__ = "users"
    id = Column(String, primary_key=True, default=generate_uuid)
    email = Column(String, unique=True, nullable=False, index=True)
    password_hash = Column(String, nullable=False)
    full_name = Column(String, nullable=False)
    role = Column(SAEnum(UserRole), default=UserRole.merchant)
    is_active = Column(Boolean, default=True)
    is_verified = Column(Boolean, default=False)
    avatar_url = Column(String, nullable=True)
    # Staff/employé rattaché à une boutique sans en être l'owner
    merchant_id = Column(String, ForeignKey("merchants.id"), nullable=True)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())
    last_login = Column(DateTime, nullable=True)

    merchant = relationship("Merchant", back_populates="user", uselist=False,
                            foreign_keys="Merchant.user_id")
    workplace = relationship("Merchant", foreign_keys=[merchant_id])


class Merchant(Base):
    __tablename__ = "merchants"
    id = Column(String, primary_key=True, default=generate_uuid)
    user_id = Column(String, ForeignKey("users.id"), unique=True)
    name = Column(String, nullable=False)
    phone_number = Column(String, nullable=False)
    whatsapp_number = Column(String, nullable=True)
    twilio_account_sid = Column(String, nullable=True)
    twilio_auth_token = Column(String, nullable=True)
    twilio_phone_number = Column(String, nullable=True)
    fedapay_key = Column(String, nullable=True)
    status = Column(SAEnum(MerchantStatus), default=MerchantStatus.trial)
    country = Column(String, default="TG")
    currency = Column(String, default="XOF")
    timezone = Column(String, default="Africa/Lome")
    logo_url = Column(String, nullable=True)
    description = Column(Text, nullable=True)
    working_hours = Column(JSON, nullable=True)
    agent_personality = Column(Text, nullable=True)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

    user = relationship("User", back_populates="merchant", foreign_keys=[user_id])
    products = relationship("Product", back_populates="merchant", cascade="all, delete-orphan")
    customers = relationship("Customer", back_populates="merchant", cascade="all, delete-orphan")
    orders = relationship("Order", back_populates="merchant", cascade="all, delete-orphan")
    subscription = relationship("Subscription", back_populates="merchant", uselist=False)
    conversations = relationship("Conversation", back_populates="merchant", cascade="all, delete-orphan")


class Subscription(Base):
    __tablename__ = "subscriptions"
    id = Column(String, primary_key=True, default=generate_uuid)
    merchant_id = Column(String, ForeignKey("merchants.id"), unique=True)
    plan = Column(SAEnum(SubscriptionPlan), default=SubscriptionPlan.free)
    status = Column(SAEnum(SubscriptionStatus), default=SubscriptionStatus.active)
    price_xof = Column(Float, default=0)
    started_at = Column(DateTime, server_default=func.now())
    expires_at = Column(DateTime, nullable=True)
    auto_renew = Column(Boolean, default=True)
    max_products = Column(Integer, default=10)
    max_messages_month = Column(Integer, default=500)
    max_customers = Column(Integer, default=100)
    messages_used = Column(Integer, default=0)
    created_at = Column(DateTime, server_default=func.now())

    merchant = relationship("Merchant", back_populates="subscription")
    payments = relationship("SubscriptionPayment", back_populates="subscription")


class SubscriptionPayment(Base):
    __tablename__ = "subscription_payments"
    id = Column(String, primary_key=True, default=generate_uuid)
    subscription_id = Column(String, ForeignKey("subscriptions.id"))
    amount_xof = Column(Float, nullable=False)
    payment_method = Column(String, nullable=True)
    fedapay_transaction_id = Column(String, nullable=True)
    status = Column(SAEnum(PaymentStatus), default=PaymentStatus.pending)
    paid_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, server_default=func.now())

    subscription = relationship("Subscription", back_populates="payments")


class Product(Base):
    __tablename__ = "products"
    id = Column(String, primary_key=True, default=generate_uuid)
    merchant_id = Column(String, ForeignKey("merchants.id"))
    name = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    price = Column(Float, nullable=False)
    stock = Column(Integer, default=0)
    category = Column(String, nullable=True)
    image_url = Column(String, nullable=True)
    is_active = Column(Boolean, default=True)
    sold_count = Column(Integer, default=0)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

    merchant = relationship("Merchant", back_populates="products")
    order_items = relationship("OrderItem", back_populates="product")


class Customer(Base):
    __tablename__ = "customers"
    id = Column(String, primary_key=True, default=generate_uuid)
    merchant_id = Column(String, ForeignKey("merchants.id"))
    phone = Column(String, nullable=False, index=True)
    name = Column(String, nullable=True)
    email = Column(String, nullable=True)
    total_spent = Column(Float, default=0)
    order_count = Column(Integer, default=0)
    last_seen = Column(DateTime, nullable=True)
    tags = Column(JSON, nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, server_default=func.now())

    merchant = relationship("Merchant", back_populates="customers")
    orders = relationship("Order", back_populates="customer")
    conversations = relationship("Conversation", back_populates="customer")


class Order(Base):
    __tablename__ = "orders"
    id = Column(String, primary_key=True, default=generate_uuid)
    merchant_id = Column(String, ForeignKey("merchants.id"))
    customer_id = Column(String, ForeignKey("customers.id"))
    status = Column(SAEnum(OrderStatus), default=OrderStatus.pending)
    total = Column(Float, nullable=False)
    payment_method = Column(String, nullable=True)
    payment_link = Column(String, nullable=True)
    fedapay_transaction_id = Column(String, nullable=True)
    payment_status = Column(SAEnum(PaymentStatus), default=PaymentStatus.pending)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

    merchant = relationship("Merchant", back_populates="orders")
    customer = relationship("Customer", back_populates="orders")
    items = relationship("OrderItem", back_populates="order", cascade="all, delete-orphan")


class OrderItem(Base):
    __tablename__ = "order_items"
    id = Column(String, primary_key=True, default=generate_uuid)
    order_id = Column(String, ForeignKey("orders.id"))
    product_id = Column(String, ForeignKey("products.id"))
    product_name = Column(String, nullable=False)
    quantity = Column(Integer, nullable=False)
    unit_price = Column(Float, nullable=False)

    order = relationship("Order", back_populates="items")
    product = relationship("Product", back_populates="order_items")


class Conversation(Base):
    __tablename__ = "conversations"
    id = Column(String, primary_key=True, default=generate_uuid)
    merchant_id = Column(String, ForeignKey("merchants.id"))
    customer_id = Column(String, ForeignKey("customers.id"), nullable=True)
    customer_phone = Column(String, nullable=False)
    customer_name = Column(String, nullable=True)
    status = Column(SAEnum(ConversationStatus), default=ConversationStatus.open)
    messages = Column(JSON, default=list)
    message_count = Column(Integer, default=0)
    last_message_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, server_default=func.now())

    merchant = relationship("Merchant", back_populates="conversations")
    customer = relationship("Customer", back_populates="conversations")


class ActivityLog(Base):
    __tablename__ = "activity_logs"
    id = Column(String, primary_key=True, default=generate_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=True)
    merchant_id = Column(String, ForeignKey("merchants.id"), nullable=True)
    action = Column(String, nullable=False)
    resource = Column(String, nullable=True)
    resource_id = Column(String, nullable=True)
    details = Column(JSON, nullable=True)
    ip_address = Column(String, nullable=True)
    created_at = Column(DateTime, server_default=func.now())


def _ensure_columns():
    """Migration légère : ajoute les colonnes manquantes (SQLite/Postgres)."""
    from sqlalchemy import text, inspect
    insp = inspect(engine)
    if "users" not in insp.get_table_names():
        return  # create_all va créer la table avec la colonne
    cols = {c["name"] for c in insp.get_columns("users")}
    with engine.begin() as conn:
        if "merchant_id" not in cols:
            conn.execute(text("ALTER TABLE users ADD COLUMN merchant_id VARCHAR"))


def create_tables():
    Base.metadata.create_all(bind=engine)
    _ensure_columns()
