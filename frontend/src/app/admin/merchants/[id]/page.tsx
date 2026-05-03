'use client'
import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { adminAPI } from '@/lib/api'
import Sidebar from '@/components/shared/Sidebar'
import { useToast } from '@/components/shared/Toast'
import {
  Store, ArrowLeft, Phone, Globe, Calendar, Package, Users, ShoppingCart,
  MessageSquare, Trash2, Ban, CheckCircle, CreditCard, Edit2, Save, X,
  UserPlus, Power, Loader, UserCircle,
} from 'lucide-react'
import Cookies from 'js-cookie'
import { format, formatDistanceToNow } from 'date-fns'
import { fr } from 'date-fns/locale'

const STATUS_BADGE: Record<string, string> = {
  active: 'badge-green', trial: 'badge-blue', suspended: 'badge-red', cancelled: 'badge-gray',
}

const ROLE_BADGE: Record<string, string> = {
  super_admin: 'badge-red', admin: 'badge-yellow', support: 'badge-blue', merchant: 'badge-green',
}

function EditInfoModal({ merchant, onClose, onSaved }:
  { merchant: any, onClose: () => void, onSaved: () => void }) {
  const toast = useToast()
  const [form, setForm] = useState({
    name: merchant.name || '',
    phone_number: merchant.phone || '',
    country: merchant.country || 'TG',
    currency: merchant.currency || 'XOF',
  })
  const [loading, setLoading] = useState(false)
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      await adminAPI.updateMerchant(merchant.id, form)
      toast.success('Informations mises à jour')
      onSaved()
    } catch (e: any) { toast.error(e.response?.data?.detail || 'Erreur') }
    finally { setLoading(false) }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-xl">
        <div className="flex items-center justify-between p-5 border-b">
          <h2 className="font-semibold text-gray-900">Modifier la boutique</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>
        <form onSubmit={submit} className="p-5 space-y-3">
          <div><label className="text-sm font-medium text-gray-700 block mb-1.5">Nom</label>
            <input type="text" required value={form.name} onChange={e => set('name', e.target.value)} /></div>
          <div><label className="text-sm font-medium text-gray-700 block mb-1.5">Téléphone</label>
            <input type="text" required value={form.phone_number} onChange={e => set('phone_number', e.target.value)} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="text-sm font-medium text-gray-700 block mb-1.5">Pays</label>
              <input type="text" value={form.country} onChange={e => set('country', e.target.value)} /></div>
            <div><label className="text-sm font-medium text-gray-700 block mb-1.5">Devise</label>
              <input type="text" value={form.currency} onChange={e => set('currency', e.target.value)} /></div>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Annuler</button>
            <button type="submit" disabled={loading} className="btn-primary flex-1 flex items-center justify-center gap-2">
              {loading ? <Loader size={14} className="animate-spin" /> : <Save size={14} />} Enregistrer
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function UserModal({ merchantId, user, onClose, onSaved }:
  { merchantId: string, user?: any, onClose: () => void, onSaved: () => void }) {
  const toast = useToast()
  const isEdit = !!user
  const [form, setForm] = useState({
    email: user?.email || '',
    full_name: user?.full_name || '',
    password: '',
    role: user?.role || 'merchant',
    is_active: user?.is_active !== undefined ? user.is_active : true,
  })
  const [loading, setLoading] = useState(false)
  const set = (k: string, v: any) => setForm(f => ({ ...f, [k]: v }))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      if (isEdit) {
        await adminAPI.updateMerchantUser(merchantId, user.id, {
          full_name: form.full_name,
          role: form.role,
          is_active: form.is_active,
        })
        toast.success('Utilisateur mis à jour')
      } else {
        await adminAPI.addMerchantUser(merchantId, {
          email: form.email, password: form.password,
          full_name: form.full_name, role: form.role,
        })
        toast.success('Utilisateur ajouté')
      }
      onSaved()
    } catch (e: any) { toast.error(e.response?.data?.detail || 'Erreur') }
    finally { setLoading(false) }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-xl">
        <div className="flex items-center justify-between p-5 border-b">
          <h2 className="font-semibold text-gray-900">{isEdit ? 'Modifier' : 'Ajouter un utilisateur'}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>
        <form onSubmit={submit} className="p-5 space-y-3">
          <div><label className="text-sm font-medium text-gray-700 block mb-1.5">Nom complet</label>
            <input type="text" required value={form.full_name} onChange={e => set('full_name', e.target.value)} /></div>
          <div><label className="text-sm font-medium text-gray-700 block mb-1.5">Email</label>
            <input type="email" required value={form.email} disabled={isEdit}
              className={isEdit ? 'bg-gray-50' : ''}
              onChange={e => set('email', e.target.value)} /></div>
          {!isEdit && (
            <div><label className="text-sm font-medium text-gray-700 block mb-1.5">Mot de passe (8+ car.)</label>
              <input type="password" required minLength={8} value={form.password} onChange={e => set('password', e.target.value)} /></div>
          )}
          <div><label className="text-sm font-medium text-gray-700 block mb-1.5">Rôle</label>
            <select value={form.role} onChange={e => set('role', e.target.value)}>
              <option value="merchant">Commerçant</option>
              <option value="support">Support</option>
            </select>
          </div>
          {isEdit && (
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input type="checkbox" checked={form.is_active} onChange={e => set('is_active', e.target.checked)} className="accent-green-500" />
              Actif
            </label>
          )}
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Annuler</button>
            <button type="submit" disabled={loading} className="btn-primary flex-1 flex items-center justify-center gap-2">
              {loading && <Loader size={14} className="animate-spin" />} {isEdit ? 'Enregistrer' : 'Créer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function MerchantDetailPage() {
  const params = useParams()
  const router = useRouter()
  const id = params?.id as string
  const [data, setData] = useState<any>(null)
  const [users, setUsers] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [editInfo, setEditInfo] = useState(false)
  const [editingUser, setEditingUser] = useState<any | 'new' | null>(null)
  const userName = Cookies.get('user_name') || 'Admin'
  const toast = useToast()
  const fmt = (n: number) => new Intl.NumberFormat('fr-FR').format(n)

  const load = async () => {
    setLoading(true)
    try {
      const [{ data: m }, { data: u }] = await Promise.all([
        adminAPI.getMerchant(id),
        adminAPI.getMerchantUsers(id),
      ])
      setData(m); setUsers(u.users || [])
    } catch (e: any) {
      toast.error(e.response?.data?.detail || 'Commerçant introuvable')
      router.push('/admin/merchants')
    } finally { setLoading(false) }
  }
  useEffect(() => { if (id) load() }, [id])

  const handleStatus = async (status: string) => {
    try {
      await adminAPI.updateMerchantStatus(id, status)
      toast.success(`Statut changé : ${status}`)
      load()
    } catch (e: any) { toast.error(e.response?.data?.detail || 'Erreur') }
  }
  const handlePlan = async (plan: string) => {
    try {
      await adminAPI.updateSubscription(id, plan)
      toast.success(`Plan changé : ${plan}`)
      load()
    } catch (e: any) { toast.error(e.response?.data?.detail || 'Erreur') }
  }
  const handleDelete = async () => {
    if (!confirm(`Supprimer "${data.name}" ? Action irréversible.`)) return
    try {
      await adminAPI.deleteMerchant(id)
      toast.success('Commerçant supprimé')
      router.push('/admin/merchants')
    } catch (e: any) { toast.error(e.response?.data?.detail || 'Erreur') }
  }

  const toggleUserActive = async (u: any) => {
    try {
      await adminAPI.updateMerchantUser(id, u.id, { is_active: !u.is_active })
      toast.success(u.is_active ? 'Désactivé' : 'Activé')
      load()
    } catch (e: any) { toast.error(e.response?.data?.detail || 'Erreur') }
  }
  const deleteUserFromMerchant = async (u: any) => {
    if (u.is_owner) return toast.error('Impossible de supprimer le propriétaire')
    if (!confirm(`Supprimer ${u.email} ?`)) return
    try {
      await adminAPI.deleteUser(u.id)
      toast.success('Utilisateur supprimé')
      load()
    } catch (e: any) { toast.error(e.response?.data?.detail || 'Erreur') }
  }

  if (loading || !data) return (
    <div className="flex">
      <Sidebar role="admin" userName={userName} />
      <main className="ml-64 flex-1 p-8">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-64" />
          <div className="h-32 bg-gray-100 rounded-xl" />
        </div>
      </main>
    </div>
  )

  return (
    <div className="flex">
      <Sidebar role="admin" userName={userName} />
      {editInfo && <EditInfoModal merchant={data} onClose={() => setEditInfo(false)} onSaved={() => { setEditInfo(false); load() }} />}
      {editingUser && (
        <UserModal merchantId={id}
          user={editingUser === 'new' ? undefined : editingUser}
          onClose={() => setEditingUser(null)}
          onSaved={() => { setEditingUser(null); load() }} />
      )}
      <main className="ml-64 flex-1 p-8">
        <a href="/admin/merchants" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 mb-6">
          <ArrowLeft size={14} /> Retour aux commerçants
        </a>

        <div className="flex items-start justify-between mb-8">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 bg-green-500 rounded-2xl flex items-center justify-center">
              <Store size={26} className="text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold text-gray-900">{data.name}</h1>
              <div className="flex items-center gap-2 mt-2 text-sm text-gray-500">
                <span className={`badge ${STATUS_BADGE[data.status] || 'badge-gray'}`}>{data.status}</span>
                {data.subscription && <span className="badge badge-blue">{data.subscription.plan}</span>}
                <span className="text-gray-400">•</span>
                <span className="text-xs">ID : {data.id?.slice(0, 8)}…</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setEditInfo(true)} className="btn-secondary flex items-center gap-2">
              <Edit2 size={14} /> Modifier
            </button>
            {data.status === 'active' ? (
              <button onClick={() => handleStatus('suspended')} className="btn-secondary flex items-center gap-2 text-red-600">
                <Ban size={14} /> Suspendre
              </button>
            ) : (
              <button onClick={() => handleStatus('active')} className="btn-secondary flex items-center gap-2 text-green-600">
                <CheckCircle size={14} /> Activer
              </button>
            )}
            <button onClick={handleDelete} className="btn-secondary flex items-center gap-2 text-red-600 hover:bg-red-50">
              <Trash2 size={14} /> Supprimer
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-4 gap-5 mb-8">
          {[
            { label: 'Produits', value: data.stats.products, icon: Package, color: 'bg-blue-500' },
            { label: 'Clients', value: data.stats.customers, icon: Users, color: 'bg-purple-500' },
            { label: 'Commandes', value: data.stats.orders, icon: ShoppingCart, color: 'bg-green-500' },
            { label: 'Conversations', value: data.stats.conversations, icon: MessageSquare, color: 'bg-orange-500' },
          ].map((s, i) => (
            <div key={i} className="stat-card">
              <div className={`w-9 h-9 rounded-xl ${s.color} flex items-center justify-center mb-3`}>
                <s.icon size={16} className="text-white" />
              </div>
              <div className="text-2xl font-semibold text-gray-900">{fmt(s.value)}</div>
              <div className="text-sm text-gray-500 mt-1">{s.label}</div>
            </div>
          ))}
        </div>

        {/* Infos & abonnement */}
        <div className="grid grid-cols-2 gap-6 mb-6">
          <div className="card">
            <h2 className="text-base font-semibold text-gray-900 mb-4">Informations</h2>
            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-3 text-gray-600">
                <Phone size={14} className="text-gray-400" /> {data.phone}
              </div>
              <div className="flex items-center gap-3 text-gray-600">
                <Globe size={14} className="text-gray-400" /> {data.country} — {data.currency}
              </div>
              <div className="flex items-center gap-3 text-gray-600">
                <Calendar size={14} className="text-gray-400" />
                Inscrit le {data.created_at ? format(new Date(data.created_at), 'PPP', { locale: fr }) : '—'}
              </div>
            </div>
          </div>

          <div className="card">
            <h2 className="text-base font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <CreditCard size={16} className="text-gray-500" /> Abonnement
            </h2>
            {data.subscription ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-500">Plan</span>
                  <span className="badge badge-blue">{data.subscription.plan}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-500">Statut</span>
                  <span className="badge badge-green">{data.subscription.status}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-500">Expire le</span>
                  <span className="text-gray-900">
                    {data.subscription.expires_at ? format(new Date(data.subscription.expires_at), 'dd/MM/yyyy') : '—'}
                  </span>
                </div>
                <div className="pt-3 border-t border-gray-100">
                  <label className="text-xs text-gray-500 block mb-1.5">Changer le plan</label>
                  <select value={data.subscription.plan} onChange={e => handlePlan(e.target.value)}>
                    <option value="free">Free</option>
                    <option value="starter">Starter</option>
                    <option value="pro">Pro</option>
                    <option value="enterprise">Enterprise</option>
                  </select>
                </div>
              </div>
            ) : (
              <p className="text-sm text-gray-400">Aucun abonnement</p>
            )}
          </div>
        </div>

        {/* Utilisateurs */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-gray-900 flex items-center gap-2">
              <Users size={16} className="text-gray-500" /> Utilisateurs liés ({users.length})
            </h2>
            <button onClick={() => setEditingUser('new')} className="btn-primary flex items-center gap-2 text-xs py-1.5 px-3">
              <UserPlus size={13} /> Ajouter
            </button>
          </div>
          {users.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-6">Aucun utilisateur lié</p>
          ) : (
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-100">
                  {['Utilisateur', 'Rôle', 'Statut', 'Dernière connexion', 'Actions'].map(h => (
                    <th key={h} className="text-left text-xs font-medium text-gray-500 px-3 py-2">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {users.map(u => (
                  <tr key={u.id} className="border-b border-gray-50">
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        <UserCircle size={20} className="text-gray-300" />
                        <div>
                          <div className="text-sm font-medium text-gray-900">{u.full_name}</div>
                          <div className="text-xs text-gray-400">{u.email}</div>
                        </div>
                        {u.is_owner && <span className="badge badge-yellow text-xs ml-1">Owner</span>}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className={`badge ${ROLE_BADGE[u.role] || 'badge-gray'}`}>{u.role}</span>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className={`badge ${u.is_active ? 'badge-green' : 'badge-gray'}`}>
                        {u.is_active ? 'Actif' : 'Inactif'}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-gray-400">
                      {u.last_login ? formatDistanceToNow(new Date(u.last_login), { addSuffix: true, locale: fr }) : 'Jamais'}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        <button onClick={() => setEditingUser(u)} title="Modifier"
                          className="text-gray-400 hover:text-blue-500"><Edit2 size={14} /></button>
                        <button onClick={() => toggleUserActive(u)}
                          title={u.is_active ? 'Désactiver' : 'Activer'}
                          className={u.is_active ? 'text-gray-400 hover:text-amber-500' : 'text-gray-400 hover:text-green-500'}>
                          <Power size={14} />
                        </button>
                        {!u.is_owner && (
                          <button onClick={() => deleteUserFromMerchant(u)} title="Supprimer"
                            className="text-gray-400 hover:text-red-500"><Trash2 size={14} /></button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </main>
    </div>
  )
}
