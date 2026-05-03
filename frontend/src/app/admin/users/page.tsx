'use client'
import { useEffect, useState } from 'react'
import { adminAPI } from '@/lib/api'
import Sidebar from '@/components/shared/Sidebar'
import { useToast } from '@/components/shared/Toast'
import { Search, UserPlus, Trash2, X, Power, Loader } from 'lucide-react'
import Cookies from 'js-cookie'
import { formatDistanceToNow } from 'date-fns'
import { fr } from 'date-fns/locale'

const ROLES = ['super_admin', 'admin', 'support', 'merchant']
const ROLE_BADGE: Record<string, string> = {
  super_admin: 'badge-red', admin: 'badge-yellow',
  support: 'badge-blue', merchant: 'badge-green',
}

function NewAdminModal({ onClose, onCreated }: { onClose: () => void, onCreated: () => void }) {
  const toast = useToast()
  const [form, setForm] = useState({ email: '', password: '', full_name: '', role: 'admin' })
  const [loading, setLoading] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      await adminAPI.createAdminUser(form)
      toast.success('Utilisateur créé')
      onCreated()
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Erreur')
    } finally { setLoading(false) }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-xl">
        <div className="flex items-center justify-between p-5 border-b">
          <h2 className="font-semibold text-gray-900">Créer un administrateur</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>
        <form onSubmit={submit} className="p-5 space-y-4">
          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1.5">Nom complet</label>
            <input type="text" required value={form.full_name}
              onChange={e => setForm(f => ({ ...f, full_name: e.target.value }))} />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1.5">Email</label>
            <input type="email" required value={form.email}
              onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1.5">Mot de passe (8+ car.)</label>
            <input type="password" required minLength={8} value={form.password}
              onChange={e => setForm(f => ({ ...f, password: e.target.value }))} />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1.5">Rôle</label>
            <select value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))}>
              <option value="admin">Admin</option>
              <option value="support">Support</option>
              <option value="super_admin">Super Admin</option>
            </select>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Annuler</button>
            <button type="submit" disabled={loading} className="btn-primary flex-1 flex items-center justify-center gap-2">
              {loading && <Loader size={14} className="animate-spin" />} Créer
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function UsersPage() {
  const [users, setUsers] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [showNew, setShowNew] = useState(false)
  const userName = Cookies.get('user_name') || 'Admin'
  const toast = useToast()

  const load = async () => {
    setLoading(true)
    try {
      const { data } = await adminAPI.getUsers({ search, role: roleFilter || undefined })
      setUsers(data.users); setTotal(data.total)
    } catch (e: any) { toast.error(e.response?.data?.detail || 'Erreur de chargement') }
    finally { setLoading(false) }
  }
  useEffect(() => { load() }, [search, roleFilter])

  const handleRole = async (id: string, role: string) => {
    try { await adminAPI.updateUserRole(id, role); toast.success('Rôle mis à jour'); load() }
    catch (e: any) { toast.error(e.response?.data?.detail || 'Erreur') }
  }
  const handleToggle = async (id: string, active: boolean) => {
    try { await adminAPI.toggleUserActive(id, active); toast.success(active ? 'Activé' : 'Désactivé'); load() }
    catch (e: any) { toast.error(e.response?.data?.detail || 'Erreur') }
  }
  const handleDelete = async (id: string, email: string) => {
    if (!confirm(`Supprimer ${email} ? Cette action est irréversible.`)) return
    try { await adminAPI.deleteUser(id); toast.success('Utilisateur supprimé'); load() }
    catch (e: any) { toast.error(e.response?.data?.detail || 'Erreur') }
  }

  return (
    <div className="flex">
      <Sidebar role="admin" userName={userName} />
      {showNew && <NewAdminModal onClose={() => setShowNew(false)} onCreated={() => { setShowNew(false); load() }} />}
      <main className="ml-64 flex-1 p-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">Utilisateurs</h1>
            <p className="text-gray-500 text-sm mt-1">{total} utilisateur(s) — admins, support et commerçants</p>
          </div>
          <button onClick={() => setShowNew(true)} className="btn-primary flex items-center gap-2">
            <UserPlus size={16} /> Nouvel admin
          </button>
        </div>

        <div className="flex items-center gap-4 mb-6">
          <div className="relative flex-1 max-w-md">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input type="text" placeholder="Rechercher email ou nom..." value={search}
              onChange={e => setSearch(e.target.value)} className="pl-9" />
          </div>
          <select value={roleFilter} onChange={e => setRoleFilter(e.target.value)} className="w-44">
            <option value="">Tous les rôles</option>
            {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>

        <div className="card p-0 overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                {['Utilisateur', 'Rôle', 'Boutique', 'Statut', 'Dernière connexion', 'Actions'].map(h => (
                  <th key={h} className="text-left text-xs font-medium text-gray-500 px-5 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? [...Array(5)].map((_, i) => (
                <tr key={i}><td colSpan={6} className="px-5 py-4"><div className="h-4 bg-gray-100 rounded animate-pulse" /></td></tr>
              )) : users.length === 0 ? (
                <tr><td colSpan={6} className="px-5 py-12 text-center text-gray-400 text-sm">Aucun utilisateur trouvé</td></tr>
              ) : users.map(u => (
                <tr key={u.id} className="table-row">
                  <td className="px-5 py-3">
                    <div className="font-medium text-gray-900 text-sm">{u.full_name}</div>
                    <div className="text-xs text-gray-400">{u.email}</div>
                  </td>
                  <td className="px-5 py-3">
                    <select value={u.role} onChange={e => handleRole(u.id, e.target.value)}
                      className={`text-xs py-1 px-2 rounded-md font-medium ${ROLE_BADGE[u.role] || 'badge-gray'}`}>
                      {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
                    </select>
                  </td>
                  <td className="px-5 py-3 text-sm text-gray-600">{u.merchant_name || '—'}</td>
                  <td className="px-5 py-3">
                    <span className={`badge ${u.is_active ? 'badge-green' : 'badge-gray'}`}>
                      {u.is_active ? 'Actif' : 'Inactif'}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-xs text-gray-400">
                    {u.last_login ? formatDistanceToNow(new Date(u.last_login), { addSuffix: true, locale: fr }) : 'Jamais'}
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2">
                      <button onClick={() => handleToggle(u.id, !u.is_active)}
                        title={u.is_active ? 'Désactiver' : 'Activer'}
                        className={u.is_active ? 'text-gray-400 hover:text-amber-500' : 'text-gray-400 hover:text-green-500'}>
                        <Power size={15} />
                      </button>
                      <button onClick={() => handleDelete(u.id, u.email)} title="Supprimer"
                        className="text-gray-400 hover:text-red-500"><Trash2 size={15} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  )
}
