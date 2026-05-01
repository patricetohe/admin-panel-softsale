# WhatsApp SaaS — Admin Panel

Panel d'administration complet pour la plateforme WhatsApp Commerce.

## Architecture

```
admin-panel/
├── frontend/          # Next.js 14 — Interface web
│   └── src/
│       ├── app/
│       │   ├── auth/           # Login, Register
│       │   ├── admin/          # Espace Super Admin
│       │   └── merchant/       # Espace Commerçant
│       ├── components/
│       │   └── shared/Sidebar.tsx
│       └── lib/api.ts          # Client API centralisé
└── backend/           # FastAPI — Extensions de l'API
    ├── models/db.py            # SQLAlchemy — toutes les tables
    ├── services/auth.py        # JWT authentication
    ├── routers/
    │   ├── auth_router.py      # /auth/*
    │   ├── admin_router.py     # /admin/*
    │   └── merchant_router.py  # /merchant/*
    └── main_api.py             # Point d'entrée
```

## Installation

### Backend

```powershell
cd admin-panel

# Crée l'environnement virtuel
python -m venv venv
venv\Scripts\activate

# Installe les dépendances
pip install -r backend/requirements.txt

# Configure les variables d'environnement
copy .env.example .env
notepad .env

# Lance l'API sur le port 8001
uvicorn backend.main_api:app --reload --port 8001
```

### Frontend

```powershell
cd frontend

# Installe les dépendances
npm install

# Configure
copy .env.local.example .env.local

# Lance en développement
npm run dev
```

Le panel sera disponible sur http://localhost:3000

## Variables d'environnement (.env)

```env
DATABASE_URL=sqlite:///./whatsapp_saas.db
JWT_SECRET=change-this-in-production-use-random-64-chars
FRONTEND_URL=http://localhost:3000
```

## Créer le premier compte admin

Une fois le backend lancé, exécute ce script :

```powershell
python scripts/create_admin.py
```

Ou via l'API directement :

```powershell
Invoke-RestMethod -Uri "http://localhost:8001/api/v1/auth/register" `
  -Method Post `
  -ContentType "application/json" `
  -Body '{"email":"admin@wacommerce.tg","password":"AdminSecure123","full_name":"Super Admin","merchant_name":"WA Commerce","phone_number":"+22890000000"}'
```

Puis mets à jour le rôle manuellement dans la base SQLite :

```sql
UPDATE users SET role = 'super_admin' WHERE email = 'admin@wacommerce.tg';
```

## Pages disponibles

### Espace Admin
| Page | URL |
|---|---|
| Dashboard | /admin/dashboard |
| Commerçants | /admin/merchants |
| Abonnements | /admin/subscriptions |
| Comptabilité | /admin/accounting |
| Conversations | /admin/conversations |
| Logs | /admin/logs |

### Espace Commerçant
| Page | URL |
|---|---|
| Dashboard | /merchant/dashboard |
| Catalogue | /merchant/catalog |
| Commandes | /merchant/orders |
| Conversations IA | /merchant/conversations |
| Clients | /merchant/customers |
| Analytiques | /merchant/analytics |
| Abonnement | /merchant/subscription |
| Paramètres | /merchant/settings |

## Plans tarifaires (FCFA/mois)

| Plan | Prix | Produits | Messages | Clients |
|---|---|---|---|---|
| Free | 0 | 10 | 500 | 100 |
| Starter | 15 000 | 50 | 2 000 | 500 |
| Pro | 35 000 | 200 | 10 000 | 2 000 |
| Enterprise | 75 000 | ∞ | ∞ | ∞ |
