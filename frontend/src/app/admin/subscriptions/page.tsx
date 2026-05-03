'use client'
import { useEffect, useState } from 'react'
import { adminAPI } from '@/lib/api'
import Sidebar from '@/components/shared/Sidebar'
import { useToast } from '@/components/shared/Toast'
import { CreditCard } from 'lucide-react'
import Cookies from 'js-cookie'
import { format } from 'date-fns'

const PLAN_BADGE: Record<string, string> = {
  free: 'badge-gray', starter: 'badge-blue', pro: 'badge-green', enterprise: 'badge-yellow',
}
const STATUS_BADGE: Record<string, string> = {
  active: 'badge-green', expired: 'badge-red', cancelled: 'badge-gray', past_due: 'badge-yellow',
}

export default function AdminSubscriptionsPage() {
  const [subs, setSubs] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [planFilter, setPlanFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const userName = Cookies.get('user_name') || 'Admin'
  const toast = useToast()
  const fmt = (n: number) => new Intl.NumberFormat('fr-FR').format(Math.round(n))

  const load = async () => {
    setLoading(true)
    try {
      const { data } = await adminAPI.getAllSubscriptions({
        plan: planFilter || undefined, status: statusFilter || undefined
      })
      setSubs(data.subscriptions); setTotal(data.total)
    } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [planFilter, statusFilter])

  const changePlan = async (merchantId: string, plan: string) => {
    try {
      await adminAPI.updateSubscription(merchantId, plan)
      toast.success(`Plan changé : ${plan}`)
      load()
    } catch (e: any) { toast.error(e.response?.data?.detail || 'Erreur') }
  }

  return (
    <div className="flex">
      <Sidebar role="admin" userName={userName} />
      <main className="ml-64 flex-1 p-8">
        <div className="mb-8">
          <h1 className="text-2xl font-semibold text-gray-900">Abonnements</h1>
          <p className="text-gray-500 text-sm mt-1">{total} abonnement(s)</p>
        </div>

        <div className="flex gap-3 mb-6">
          <select value={planFilter} onChange={e => setPlanFilter(e.target.value)} className="w-44">
            <option value="">Tous les plans</option>
            <option value="free">Free</option>
            <option value="starter">Starter</option>
            <option value="pro">Pro</option>
            <option value="enterprise">Enterprise</option>
          </select>
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="w-44">
            <option value="">Tous les statuts</option>
            <option value="active">Actif</option>
            <option value="expired">Expiré</option>
            <option value="cancelled">Annulé</option>
            <option value="past_due">En retard</option>
          </select>
        </div>

        <div className="card p-0 overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                {['Boutique', 'Plan', 'Statut', 'Prix/mois', 'Messages', 'Expiration', 'Actions'].map(h => (
                  <th key={h} className="text-left text-xs font-medium text-gray-500 px-5 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? [...Array(5)].map((_, i) => (
                <tr key={i}><td colSpan={7} className="px-5 py-4"><div className="h-4 bg-gray-100 rounded animate-pulse" /></td></tr>
              )) : subs.length === 0 ? (
                <tr><td colSpan={7} className="px-5 py-12 text-center">
                  <CreditCard size={36} className="text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-400 text-sm">Aucun abonnement</p>
                </td></tr>
              ) : subs.map(s => (
                <tr key={s.id} className="table-row">
                  <td className="px-5 py-3">
                    <a href={`/admin/merchants/${s.merchant_id}`} className="font-medium text-gray-900 text-sm hover:underline">
                      {s.merchant_name || s.merchant_id?.slice(0, 8)}
                    </a>
                  </td>
                  <td className="px-5 py-3"><span className={`badge ${PLAN_BADGE[s.plan] || 'badge-gray'}`}>{s.plan}</span></td>
                  <td className="px-5 py-3"><span className={`badge ${STATUS_BADGE[s.status] || 'badge-gray'}`}>{s.status}</span></td>
                  <td className="px-5 py-3 text-sm text-gray-600">{fmt(s.price_xof)} FCFA</td>
                  <td className="px-5 py-3 text-sm text-gray-600">
                    {s.messages_used} / {s.max_messages_month}
                  </td>
                  <td className="px-5 py-3 text-xs text-gray-400">
                    {s.expires_at ? format(new Date(s.expires_at), 'dd/MM/yyyy') : '—'}
                  </td>
                  <td className="px-5 py-3">
                    <select value={s.plan} onChange={e => changePlan(s.merchant_id, e.target.value)}
                      className="text-xs py-1 px-2 border border-gray-200 rounded-lg w-28">
                      <option value="free">Free</option>
                      <option value="starter">Starter</option>
                      <option value="pro">Pro</option>
                      <option value="enterprise">Enterprise</option>
                    </select>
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
