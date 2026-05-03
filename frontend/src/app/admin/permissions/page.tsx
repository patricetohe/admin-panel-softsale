'use client'
import { useEffect, useState, Fragment } from 'react'
import { adminAPI } from '@/lib/api'
import Sidebar from '@/components/shared/Sidebar'
import { useToast } from '@/components/shared/Toast'
import { Shield, Save, Loader, AlertTriangle } from 'lucide-react'
import Cookies from 'js-cookie'

const ROLES = ['admin', 'support', 'merchant'] // super_admin a tout par défaut, non éditable
const ROLE_LABELS: Record<string, string> = {
  admin: 'Admin', support: 'Support', merchant: 'Commerçant',
}

function groupPermissions(perms: string[]): Record<string, string[]> {
  const groups: Record<string, string[]> = {}
  perms.forEach(p => {
    const [g] = p.split('.')
    groups[g] = groups[g] || []
    groups[g].push(p)
  })
  return groups
}

const ACTION_LABEL: Record<string, string> = {
  view: 'Voir', create: 'Créer', edit: 'Modifier', delete: 'Supprimer',
  suspend: 'Suspendre', cancel: 'Annuler', reply: 'Répondre', export: 'Exporter',
}

const GROUP_LABEL: Record<string, string> = {
  merchants: 'Commerçants', users: 'Utilisateurs', products: 'Produits',
  orders: 'Commandes', customers: 'Clients', conversations: 'Conversations',
  subscriptions: 'Abonnements', plans: 'Plans tarifaires',
  accounting: 'Comptabilité', logs: 'Logs',
  settings: 'Paramètres', permissions: 'Permissions',
}

export default function PermissionsPage() {
  const [allPerms, setAllPerms] = useState<string[]>([])
  const [byRole, setByRole] = useState<Record<string, string[]>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const userName = Cookies.get('user_name') || 'Admin'
  const toast = useToast()

  const load = async () => {
    setLoading(true)
    try {
      const { data } = await adminAPI.getPermissions()
      setAllPerms(data.all_permissions || [])
      setByRole(data.by_role || {})
    } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  const toggle = (role: string, perm: string) => {
    setByRole(b => {
      const cur = new Set(b[role] || [])
      if (cur.has(perm)) cur.delete(perm); else cur.add(perm)
      return { ...b, [role]: Array.from(cur) }
    })
  }

  const save = async () => {
    setSaving(true)
    try {
      const editable: Record<string, string[]> = {}
      ROLES.forEach(r => { editable[r] = byRole[r] || [] })
      await adminAPI.updatePermissions(editable)
      toast.success('Permissions mises à jour')
    } catch (e: any) {
      toast.error(e.response?.data?.detail || 'Erreur')
    } finally { setSaving(false) }
  }

  const groups = groupPermissions(allPerms)

  return (
    <div className="flex">
      <Sidebar role="admin" userName={userName} />
      <main className="ml-64 flex-1 p-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900 flex items-center gap-2">
              <Shield size={22} className="text-blue-500" /> Permissions par rôle
            </h1>
            <p className="text-gray-500 text-sm mt-1">Configurez ce que chaque rôle peut faire dans la plateforme</p>
          </div>
          <button onClick={save} disabled={saving || loading} className="btn-primary flex items-center gap-2">
            {saving ? <Loader size={14} className="animate-spin" /> : <Save size={14} />} Enregistrer
          </button>
        </div>

        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-start gap-2 mb-6 text-sm">
          <AlertTriangle size={16} className="text-amber-600 mt-0.5 flex-shrink-0" />
          <div className="text-amber-800">
            <strong>super_admin</strong> a toujours toutes les permissions et n'est pas modifiable.
            Les permissions sont appliquées côté frontend (UI masquée selon le rôle de l'utilisateur connecté).
          </div>
        </div>

        {loading ? (
          <div className="card animate-pulse h-96 bg-gray-100" />
        ) : (
          <div className="card p-0 overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="text-left text-xs font-medium text-gray-500 px-5 py-3">Permission</th>
                  {ROLES.map(r => (
                    <th key={r} className="text-center text-xs font-medium text-gray-500 px-5 py-3">
                      {ROLE_LABELS[r]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {Object.entries(groups).map(([groupKey, groupPerms]) => (
                  <Fragment key={groupKey}>
                    <tr className="bg-gray-50/50">
                      <td colSpan={1 + ROLES.length} className="px-5 py-2 text-xs font-semibold text-gray-700 uppercase">
                        {GROUP_LABEL[groupKey] || groupKey}
                      </td>
                    </tr>
                    {groupPerms.map(perm => {
                      const action = perm.split('.').slice(1).join('.')
                      return (
                        <tr key={perm} className="border-b border-gray-50 hover:bg-gray-50/50">
                          <td className="px-5 py-2.5">
                            <div className="text-sm text-gray-700">{ACTION_LABEL[action] || action}</div>
                            <div className="text-xs text-gray-400 font-mono">{perm}</div>
                          </td>
                          {ROLES.map(r => (
                            <td key={r} className="px-5 py-2.5 text-center">
                              <input type="checkbox"
                                checked={(byRole[r] || []).includes(perm)}
                                onChange={() => toggle(r, perm)}
                                className="w-4 h-4 accent-green-500 cursor-pointer" />
                            </td>
                          ))}
                        </tr>
                      )
                    })}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  )
}
