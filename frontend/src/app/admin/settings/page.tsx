'use client'
import { useEffect, useState } from 'react'
import { adminAPI, authAPI } from '@/lib/api'
import Sidebar from '@/components/shared/Sidebar'
import { useToast } from '@/components/shared/Toast'
import { Save, Settings as SettingsIcon, Lock, KeyRound, Loader } from 'lucide-react'
import Cookies from 'js-cookie'

export default function AdminSettingsPage() {
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [pwd, setPwd] = useState({ current: '', next: '', confirm: '' })
  const [pwdSaving, setPwdSaving] = useState(false)
  const userName = Cookies.get('user_name') || 'Admin'
  const toast = useToast()
  const fmt = (n: number) => new Intl.NumberFormat('fr-FR').format(n)

  useEffect(() => {
    adminAPI.getAdminSettings().then(r => setData(r.data)).finally(() => setLoading(false))
  }, [])

  const set = (k: string, v: any) => setData((d: any) => ({ ...d, [k]: v }))

  const save = async () => {
    setSaving(true)
    try {
      const { data: updated } = await adminAPI.updateAdminSettings({
        commission_rate: parseFloat(data.commission_rate),
        platform_name: data.platform_name,
        support_email: data.support_email,
        trial_days: parseInt(data.trial_days),
      })
      setData(updated)
      toast.success('Paramètres sauvegardés')
    } catch (e: any) {
      toast.error(e.response?.data?.detail || 'Erreur de sauvegarde')
    } finally { setSaving(false) }
  }

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (pwd.next !== pwd.confirm) return toast.error('Les mots de passe ne correspondent pas')
    if (pwd.next.length < 8) return toast.error('Minimum 8 caractères')
    setPwdSaving(true)
    try {
      await authAPI.changePassword(pwd.current, pwd.next)
      toast.success('Mot de passe modifié')
      setPwd({ current: '', next: '', confirm: '' })
    } catch (e: any) {
      toast.error(e.response?.data?.detail || 'Erreur')
    } finally { setPwdSaving(false) }
  }

  if (loading) return (
    <div className="flex">
      <Sidebar role="admin" userName={userName} />
      <main className="ml-64 flex-1 p-8"><div className="animate-pulse h-64 bg-gray-100 rounded-xl" /></main>
    </div>
  )

  return (
    <div className="flex">
      <Sidebar role="admin" userName={userName} />
      <main className="ml-64 flex-1 p-8 max-w-3xl">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">Paramètres système</h1>
            <p className="text-gray-500 text-sm mt-1">Configuration plateforme — réservé super admin</p>
          </div>
          <button onClick={save} disabled={saving} className="btn-primary flex items-center gap-2">
            {saving ? <Loader size={14} className="animate-spin" /> : <Save size={15} />} Sauvegarder
          </button>
        </div>

        <div className="space-y-6">
          <div className="card">
            <h2 className="text-base font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <SettingsIcon size={16} className="text-gray-500" /> Configuration générale
            </h2>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">Nom de la plateforme</label>
                <input type="text" value={data.platform_name || ''} onChange={e => set('platform_name', e.target.value)} />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">Email support</label>
                <input type="email" value={data.support_email || ''} onChange={e => set('support_email', e.target.value)} />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">Devise</label>
                <input type="text" value={data.currency || 'XOF'} disabled className="bg-gray-50" />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">Jours d'essai gratuit</label>
                <input type="number" min={0} value={data.trial_days || 14} onChange={e => set('trial_days', e.target.value)} />
              </div>
              <div className="col-span-2">
                <label className="text-sm font-medium text-gray-700 block mb-1.5">
                  Taux de commission ({(data.commission_rate * 100).toFixed(1)}%)
                </label>
                <input type="number" min={0} max={1} step="0.01" value={data.commission_rate}
                  onChange={e => set('commission_rate', e.target.value)} />
                <p className="text-xs text-gray-400 mt-1">Valeur entre 0 et 1 (ex: 0.05 = 5%)</p>
              </div>
            </div>
          </div>

          <div className="card">
            <h2 className="text-base font-semibold text-gray-900 mb-4">Plans tarifaires</h2>
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-100">
                  {['Plan', 'Prix', 'Produits', 'Messages', 'Clients'].map(h => (
                    <th key={h} className="text-left text-xs font-medium text-gray-500 pb-2">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {Object.entries(data.plans || {}).map(([key, p]: [string, any]) => (
                  <tr key={key} className="border-b border-gray-50">
                    <td className="py-2.5 text-sm font-medium text-gray-900 capitalize">{key}</td>
                    <td className="py-2.5 text-sm text-gray-600">{fmt(p.price)} FCFA</td>
                    <td className="py-2.5 text-sm text-gray-600">{p.max_products}</td>
                    <td className="py-2.5 text-sm text-gray-600">{fmt(p.max_messages)}</td>
                    <td className="py-2.5 text-sm text-gray-600">{fmt(p.max_customers)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-xs text-gray-400 mt-3">L'édition des plans nécessite un déploiement backend.</p>
          </div>

          <div className="card">
            <h2 className="text-base font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <KeyRound size={16} className="text-gray-500" /> Mon mot de passe
            </h2>
            <form onSubmit={changePassword} className="space-y-3 max-w-md">
              <input type="password" placeholder="Mot de passe actuel" required value={pwd.current}
                onChange={e => setPwd(p => ({ ...p, current: e.target.value }))} />
              <input type="password" placeholder="Nouveau mot de passe (8+ car.)" required minLength={8} value={pwd.next}
                onChange={e => setPwd(p => ({ ...p, next: e.target.value }))} />
              <input type="password" placeholder="Confirmer le nouveau mot de passe" required value={pwd.confirm}
                onChange={e => setPwd(p => ({ ...p, confirm: e.target.value }))} />
              <button type="submit" disabled={pwdSaving}
                className="btn-secondary flex items-center gap-2">
                {pwdSaving ? <Loader size={14} className="animate-spin" /> : <Lock size={14} />} Changer le mot de passe
              </button>
            </form>
          </div>
        </div>
      </main>
    </div>
  )
}
