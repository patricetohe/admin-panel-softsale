'use client'
import { useEffect, useState } from 'react'
import { merchantAPI } from '@/lib/api'
import Sidebar from '@/components/shared/Sidebar'
import { TrendingUp, Users, ShoppingCart, Percent } from 'lucide-react'
import Cookies from 'js-cookie'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, LineChart, Line } from 'recharts'

export default function AnalyticsPage() {
  const [data, setData] = useState<any>(null)
  const [period, setPeriod] = useState('month')
  const [loading, setLoading] = useState(true)
  const userName = Cookies.get('user_name') || 'Commerçant'
  const fmt = (n: number) => new Intl.NumberFormat('fr-FR').format(Math.round(n))

  useEffect(() => {
    setLoading(true)
    merchantAPI.getAnalytics(period).then(r => setData(r.data)).finally(() => setLoading(false))
  }, [period])

  return (
    <div className="flex">
      <Sidebar role="merchant" userName={userName} />
      <main className="ml-64 flex-1 p-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">Analytiques</h1>
            <p className="text-gray-500 text-sm mt-1">Performance de votre boutique</p>
          </div>
          <div className="flex gap-2">
            {[['week', 'Semaine'], ['month', 'Mois'], ['year', 'Année']].map(([val, label]) => (
              <button key={val} onClick={() => setPeriod(val)}
                className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${period === val ? 'bg-green-500 text-white' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'}`}>
                {label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-4 gap-5 mb-8">
            {[...Array(4)].map((_, i) => <div key={i} className="stat-card h-28 animate-pulse bg-gray-100 rounded-xl" />)}
          </div>
        ) : data && (
          <>
            <div className="grid grid-cols-4 gap-5 mb-8">
              {[
                { label: 'Revenu', value: `${fmt(data.revenue_xof)} FCFA`, icon: TrendingUp, color: 'bg-green-500' },
                { label: 'Commandes', value: data.orders_count, icon: ShoppingCart, color: 'bg-blue-500' },
                { label: 'Nouveaux clients', value: data.new_customers, icon: Users, color: 'bg-purple-500' },
                { label: 'Taux de conversion', value: `${data.conversion_rate}%`, icon: Percent, color: 'bg-orange-500' },
              ].map((s, i) => (
                <div key={i} className="stat-card">
                  <div className={`w-9 h-9 rounded-xl ${s.color} flex items-center justify-center mb-3`}>
                    <s.icon size={16} className="text-white" />
                  </div>
                  <div className="text-2xl font-semibold text-gray-900">{s.value}</div>
                  <div className="text-sm text-gray-500 mt-1">{s.label}</div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-6">
              <div className="card">
                <h2 className="text-base font-semibold text-gray-900 mb-4">Top produits vendus</h2>
                {data.top_products?.length === 0 ? (
                  <div className="text-center py-8 text-gray-400 text-sm">Aucune vente encore</div>
                ) : (
                  <div className="space-y-3">
                    {data.top_products?.map((p: any, i: number) => (
                      <div key={i}>
                        <div className="flex justify-between text-sm mb-1">
                          <span className="text-gray-700 font-medium">{p.name}</span>
                          <span className="text-gray-500">{fmt(p.revenue)} FCFA</span>
                        </div>
                        <div className="h-1.5 bg-gray-100 rounded-full">
                          <div className="h-full bg-green-400 rounded-full"
                            style={{ width: `${Math.min((p.sold / (data.top_products[0]?.sold || 1)) * 100, 100)}%` }} />
                        </div>
                        <div className="text-xs text-gray-400 mt-0.5">{p.sold} vendus</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="card">
                <h2 className="text-base font-semibold text-gray-900 mb-4">Résumé de la période</h2>
                <div className="space-y-4">
                  {[
                    { label: 'Revenu total', value: `${fmt(data.revenue_xof)} FCFA` },
                    { label: 'Nombre de commandes', value: data.orders_count },
                    { label: 'Nouveaux clients', value: data.new_customers },
                    { label: 'Taux de conversion', value: `${data.conversion_rate}%` },
                    { label: 'Panier moyen', value: data.orders_count > 0 ? `${fmt(data.revenue_xof / data.orders_count)} FCFA` : '—' },
                  ].map((item, i) => (
                    <div key={i} className="flex justify-between items-center py-2 border-b border-gray-50 last:border-0">
                      <span className="text-sm text-gray-600">{item.label}</span>
                      <span className="text-sm font-semibold text-gray-900">{item.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  )
}
