'use client'
import { useEffect, useState } from 'react'
import { adminAPI, downloadBlob } from '@/lib/api'
import Sidebar from '@/components/shared/Sidebar'
import { useToast } from '@/components/shared/Toast'
import { TrendingUp, DollarSign, CreditCard, Download } from 'lucide-react'
import Cookies from 'js-cookie'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'

const MONTHS = ['Jan','Fév','Mar','Avr','Mai','Jun','Jul','Aoû','Sep','Oct','Nov','Déc']

export default function AccountingPage() {
  const [overview, setOverview] = useState<any>(null)
  const [monthly, setMonthly] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const userName = Cookies.get('user_name') || 'Admin'
  const toast = useToast()
  const fmt = (n: number) => new Intl.NumberFormat('fr-FR').format(Math.round(n))

  const handleExport = async () => {
    try {
      const year = new Date().getFullYear()
      const { data } = await adminAPI.exportAccountingCSV(year)
      downloadBlob(data, `accounting_${year}.csv`)
      toast.success('Export téléchargé')
    } catch (e: any) {
      toast.error(e.response?.data?.detail || 'Erreur d\'export')
    }
  }

  useEffect(() => {
    Promise.all([adminAPI.getAccounting(), adminAPI.getMonthlyAccounting()])
      .then(([o, m]) => { setOverview(o.data); setMonthly(m.data) })
      .finally(() => setLoading(false))
  }, [])

  const chartData = monthly.map(m => ({
    name: MONTHS[m.month - 1],
    GMV: Math.round(m.gmv_xof),
    Commission: Math.round(m.commission_xof)
  }))

  return (
    <div className="flex">
      <Sidebar role="admin" userName={userName} />
      <main className="ml-64 flex-1 p-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">Comptabilité</h1>
            <p className="text-gray-500 text-sm mt-1">Revenus et transactions de la plateforme</p>
          </div>
          <button onClick={handleExport} className="btn-secondary flex items-center gap-2">
            <Download size={15} /> Exporter CSV
          </button>
        </div>

        {loading ? (
          <div className="grid grid-cols-4 gap-5 mb-8">
            {[...Array(4)].map((_, i) => <div key={i} className="stat-card h-28 animate-pulse bg-gray-100 rounded-xl" />)}
          </div>
        ) : overview && (
          <>
            <div className="grid grid-cols-4 gap-5 mb-8">
              {[
                { label: 'GMV Total', value: `${fmt(overview.gmv_total_xof)} FCFA`, sub: 'Volume total des ventes', icon: TrendingUp, color: 'bg-blue-500' },
                { label: 'Commissions', value: `${fmt(overview.commission_total_xof)} FCFA`, sub: `Taux : ${(overview.commission_rate * 100).toFixed(0)}%`, icon: DollarSign, color: 'bg-green-500' },
                { label: 'Abonnements', value: `${fmt(overview.subscription_revenue_xof)} FCFA`, sub: 'Revenus SaaS', icon: CreditCard, color: 'bg-purple-500' },
                { label: 'Revenu total', value: `${fmt(overview.total_revenue_xof)} FCFA`, sub: 'Commissions + abonnements', icon: TrendingUp, color: 'bg-orange-500' },
              ].map((s, i) => (
                <div key={i} className="stat-card">
                  <div className={`w-9 h-9 rounded-xl ${s.color} flex items-center justify-center mb-3`}>
                    <s.icon size={16} className="text-white" />
                  </div>
                  <div className="text-xl font-semibold text-gray-900">{s.value}</div>
                  <div className="text-sm font-medium text-gray-700 mt-0.5">{s.label}</div>
                  <div className="text-xs text-gray-400 mt-1">{s.sub}</div>
                </div>
              ))}
            </div>

            <div className="card mb-6">
              <h2 className="text-base font-semibold text-gray-900 mb-6">GMV mensuel {new Date().getFullYear()}</h2>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={chartData} barSize={24}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#6b7280' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: '#6b7280' }} axisLine={false} tickLine={false}
                    tickFormatter={v => v >= 1000 ? `${v/1000}k` : v} />
                  <Tooltip formatter={(v: any) => [`${fmt(v)} FCFA`]} contentStyle={{ borderRadius: 8, border: '1px solid #e5e7eb', fontSize: 13 }} />
                  <Bar dataKey="GMV" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Commission" fill="#22c55e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="card">
              <h2 className="text-base font-semibold text-gray-900 mb-4">Détail mensuel</h2>
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-100">
                    {['Mois', 'GMV', 'Commission (5%)', 'Abonnements'].map(h => (
                      <th key={h} className="text-left text-xs font-medium text-gray-500 pb-3">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {monthly.filter(m => m.gmv_xof > 0).map(m => (
                    <tr key={m.month} className="border-b border-gray-50 hover:bg-gray-50">
                      <td className="py-3 text-sm font-medium text-gray-900">{MONTHS[m.month - 1]} {m.year}</td>
                      <td className="py-3 text-sm text-gray-700">{fmt(m.gmv_xof)} FCFA</td>
                      <td className="py-3 text-sm text-green-600 font-medium">{fmt(m.commission_xof)} FCFA</td>
                      <td className="py-3 text-sm text-gray-400">—</td>
                    </tr>
                  ))}
                  {monthly.every(m => m.gmv_xof === 0) && (
                    <tr><td colSpan={4} className="py-8 text-center text-gray-400 text-sm">Aucune transaction cette année</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </main>
    </div>
  )
}
