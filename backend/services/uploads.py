"""
Gestion de l'upload de fichiers (images produits, logos boutique).
Stocke localement dans backend/uploads/. En production, brancher S3/Cloudinary.
"""
import uuid
from pathlib import Path
from fastapi import UploadFile, HTTPException

UPLOAD_DIR = Path(__file__).resolve().parent.parent / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

ALLOWED_EXT = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
MAX_SIZE = 5 * 1024 * 1024  # 5 MB


async def save_upload(file: UploadFile, subfolder: str = "products") -> str:
    """Enregistre un fichier et renvoie l'URL publique relative."""
    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_EXT:
        raise HTTPException(400, f"Extension non autorisée : {ext}. Autorisées : {sorted(ALLOWED_EXT)}")

    folder = UPLOAD_DIR / subfolder
    folder.mkdir(parents=True, exist_ok=True)

    name = f"{uuid.uuid4().hex}{ext}"
    target = folder / name

    contents = await file.read()
    if len(contents) > MAX_SIZE:
        raise HTTPException(400, "Fichier trop volumineux (max 5 Mo)")
    target.write_bytes(contents)

    return f"/static/uploads/{subfolder}/{name}"
