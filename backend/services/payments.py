"""
Intégration FedaPay — initiation de paiement TMoney/Moov Money.
Si FEDAPAY_SECRET_KEY est absent, fonctionne en mode mock (pour le dev).
"""
import os
import uuid
import httpx
from typing import Optional

FEDAPAY_BASE = os.getenv("FEDAPAY_BASE", "https://sandbox-api.fedapay.com/v1")
FEDAPAY_KEY = os.getenv("FEDAPAY_SECRET_KEY", "")


def is_mock() -> bool:
    return not FEDAPAY_KEY


async def create_transaction(
    amount_xof: float,
    customer_phone: str,
    customer_name: str,
    description: str,
    callback_url: Optional[str] = None,
) -> dict:
    """Crée une transaction FedaPay. Retourne {transaction_id, payment_url, status}."""
    if is_mock():
        tx_id = f"mock_{uuid.uuid4().hex[:16]}"
        return {
            "transaction_id": tx_id,
            "payment_url": f"https://pay.example.com/checkout/{tx_id}",
            "status": "pending",
            "mock": True,
        }

    payload = {
        "description": description,
        "amount": int(amount_xof),
        "currency": {"iso": "XOF"},
        "callback_url": callback_url,
        "customer": {"phone_number": customer_phone, "lastname": customer_name or "Client"},
    }
    headers = {"Authorization": f"Bearer {FEDAPAY_KEY}", "Content-Type": "application/json"}
    async with httpx.AsyncClient(timeout=15) as client:
        r = await client.post(f"{FEDAPAY_BASE}/transactions", json=payload, headers=headers)
        r.raise_for_status()
        data = r.json().get("v1/transaction", {})
    return {
        "transaction_id": str(data.get("id")),
        "payment_url": data.get("payment_url") or data.get("url"),
        "status": data.get("status", "pending"),
        "mock": False,
    }


async def verify_transaction(transaction_id: str) -> dict:
    """Vérifie le statut d'une transaction. Mode mock = approved."""
    if is_mock() or transaction_id.startswith("mock_"):
        return {"status": "approved", "transaction_id": transaction_id, "mock": True}

    headers = {"Authorization": f"Bearer {FEDAPAY_KEY}"}
    async with httpx.AsyncClient(timeout=10) as client:
        r = await client.get(f"{FEDAPAY_BASE}/transactions/{transaction_id}", headers=headers)
        r.raise_for_status()
        data = r.json().get("v1/transaction", {})
    return {"status": data.get("status"), "transaction_id": transaction_id, "mock": False}
