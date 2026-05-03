"""
Helper pour journaliser les actions importantes dans la table activity_logs.
Utilisé par les routers auth/admin/merchant pour tracer les actions sensibles.
"""
from typing import Optional
from sqlalchemy.orm import Session
from backend.models.db import ActivityLog


def log_action(
    db: Session,
    action: str,
    user_id: Optional[str] = None,
    merchant_id: Optional[str] = None,
    resource: Optional[str] = None,
    resource_id: Optional[str] = None,
    details: Optional[dict] = None,
    ip_address: Optional[str] = None,
) -> None:
    entry = ActivityLog(
        user_id=user_id,
        merchant_id=merchant_id,
        action=action,
        resource=resource,
        resource_id=resource_id,
        details=details,
        ip_address=ip_address,
    )
    db.add(entry)
    try:
        db.commit()
    except Exception:
        db.rollback()
