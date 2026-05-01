'use client'
import { useEffect, useState } from 'react'
import { merchantAPI } from '@/lib/api'
import Sidebar from '@/components/shared/Sidebar'
import { ShoppingCart, MessageSquare, Users, TrendingUp, AlertTriangle, Package } from 'lucide-react'
import Cookies from 'js-cookie'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'

export default function MerchantDashboard() {
  const [data, setData] = useState<any>(null)
  const [analytics, setAnalytics] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const userName = Cookies.get('user_name') || 'Commerçant'

  useEffect(() => {
    Promise.all([merchantAPI.getDashboard(), merchantAPI.getAnalytics('month')])
      .then(([d, a]) => { setData(d.data); setAnalytics(a.data) })
      .finally(() => setLoading(false))
  }, [])

  const fmt = (n: number) => new Intl.NumberFormat('fr-FR').format(Math.round(n))

  if (loading) return (
    <div className="flex">
      <Sidebar role="merchant" userName={userName} />
      <main className="ml-64 flex-1 p-8"><div className="animate-pulse space-y-4"><div className="h-8 bg-gray-200 rounded w-64" /><div className="grid grid-cols-3 gap-4">{[...Array(6)].map((_, i) => <div key={i} className="h-28 bg-gray-100 rounded-xl" />)}</div></div></main>
    </div>
  )

  return (
    <div className="flex">
      <Sidebar role="merchant" userName={userName} merchantName={data?.merchant?.name} />
      <main className="ml-64 flex-1 p-8 min-h-screen">
        <div className="mb-8 flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">Bonjour, {userName.split(' ')[0]} 👋</h1>
            <p className="text-gray-500 text-sm mt-1">{data?.merchant?.name}</p>
          </div>
          <div className="flex items-center gap-2">
            <span className={`badge ${data?.merchant?.status === 'active' ? 'badge-green' : 'badge-yellow'}`}>
              {data?.merchant?.status}
            </span>
            <span className="badge badge-blue">{data?.subscription?.plan}</span>
          </div>
        </div>

        {/* Alerte stock faible */}
        {data?.alerts?.low_stock_products > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-center gap-3 mb-6">
            <AlertTriangle size={18} className="text-amber-600" />
            <span className="text-sm text-amber-700 font-medium">
              {data.alerts.low_stock_products} produit(s) en stock faible (≤ 5 unités)
            </span>
            <a href="/merchant/catalog" className="text-amber-700 text-sm underline ml-auto">Voir le catalogue</a>
          </div>
        )}

        {/* Stats */}
        <div className="grid grid-cols-3 gap-5 mb-8">
          {[
            { title: "Revenu du mois", value: `${fmt(data?.revenue?.month_xof || 0)} FCFA`, sub: `Aujourd'hui : ${fmt(data?.revenue?.today_xof || 0)} FCFA`, icon: TrendingUp, color: "bg-green-500" },
            { title: "Commandes aujourd'hui", value: data?.orders?.today || 0, icon: ShoppingCart, color: "bg-blue-500" },
            { title: "Conversations actives", value: data?.conversations?.active || 0, sub: "En cours maintenant", icon: MessageSquare, color: "bg-purple-500" },
            { title: "Total clients", value: data?.customers?.total || 0, icon: Users, color: "bg-orange-500" },
            { title: "Taux de conversion", value: `${analytics?.conversion_rate || 0}%`, sub: "Commandes / Nouveaux clients", icon: TrendingUp, color: "bg-teal-500" },
            { title: "Messages utilisés", value: `${data?.subscription?.messages_used || 0} / ${data?.subscription?.messages_limit || 500}`, sub: "Ce mois-ci", icon: MessageSquare, color: "bg-gray-400" },
          ].map((s, i) => (
            <div key={i} className="stat-card">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${s.color} mb-3`}>
                <s.icon size={16} className="text-white" />
              </div>
              <div className="text-xl font-semibold text-gray-900">{s.value}</div>
              <div className="text-sm font-medium text-gray-700 mt-0.5">{s.title}</div>
              {s.sub && <div className="text-xs text-gray-400 mt-1">{s.sub}</div>}
            </div>
          ))}
        </div>

        {/* Graphique + Top produits */}
        <div className="grid grid-cols-2 gap-6">
          <div className="card">
            <h2 className="text-base font-semibold text-gray-900 mb-4">Revenus ce mois</h2>
            {analytics ? (
              <div className="text-center py-8 text-gray-400 text-sm">
                Graphique disponible avec plus de données
              </div>
            ) : null}
          </div>

          <div className="card">
            <h2 className="text-base font-semibold text-gray-900 mb-4">Top produits</h2>
            <div className="space-y-3">
              {(analytics?.top_products || []).length === 0 ? (
                <p className="text-gray-400 text-sm text-center py-4">Aucune vente encore</p>
              ) : analytics?.top_products.map((p: any, i: number) => (
                <div key={i} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-6 h-6 rounded bg-green-100 text-green-700 text-xs font-bold flex items-center justify-center">{i+1}</div>
                    <span className="text-sm text-gray-700">{p.name}</span>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-medium text-gray-900">{fmt(p.revenue)} FCFA</div>
                    <div className="text-xs text-gray-400">{p.sold} vendus</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
