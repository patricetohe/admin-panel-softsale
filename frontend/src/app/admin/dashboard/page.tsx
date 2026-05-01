'use client'
import { useEffect, useState } from 'react'
import { adminAPI } from '@/lib/api'
import Sidebar from '@/components/shared/Sidebar'
import { Store, TrendingUp, MessageSquare, ShoppingCart, AlertCircle, Users } from 'lucide-react'
import Cookies from 'js-cookie'

interface DashboardData {
  merchants: { total: number; active: number; trial: number; new_this_month: number }
  revenue: { total_xof: number; monthly_xof: number }
  orders: { total: number }
  conversations: { total: number }
}

function StatCard({ title, value, sub, icon: Icon, color }: any) {
  return (
    <div className="stat-card">
      <div className="flex items-start justify-between mb-3">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${color}`}>
          <Icon size={18} className="text-white" />
        </div>
      </div>
      <div className="text-2xl font-semibold text-gray-900">{value}</div>
      <div className="text-sm font-medium text-gray-700 mt-0.5">{title}</div>
      {sub && <div className="text-xs text-gray-400 mt-1">{sub}</div>}
    </div>
  )
}

export default function AdminDashboard() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const userName = Cookies.get('user_name') || 'Admin'

  useEffect(() => {
    adminAPI.getDashboard().then(r => setData(r.data)).finally(() => setLoading(false))
  }, [])

  const fmt = (n: number) => new Intl.NumberFormat('fr-FR').format(Math.round(n))

  return (
    <div className="flex">
      <Sidebar role="admin" userName={userName} />
      <main className="ml-64 flex-1 p-8 min-h-screen">
        <div className="mb-8">
          <h1 className="text-2xl font-semibold text-gray-900">Dashboard Super Admin</h1>
          <p className="text-gray-500 text-sm mt-1">Vue d'ensemble de la plateforme</p>
        </div>

        {loading ? (
          <div className="grid grid-cols-4 gap-5">
            {[...Array(6)].map((_, i) => <div key={i} className="stat-card animate-pulse h-28 bg-gray-100 rounded-xl" />)}
          </div>
        ) : data && (
          <>
            <div className="grid grid-cols-4 gap-5 mb-8">
              <StatCard title="Commerçants actifs" value={data.merchants.active} sub={`${data.merchants.total} total`} icon={Store} color="bg-green-500" />
              <StatCard title="En essai gratuit" value={data.merchants.trial} sub={`+${data.merchants.new_this_month} ce mois`} icon={Users} color="bg-blue-500" />
              <StatCard title="Revenu du mois" value={`${fmt(data.revenue.monthly_xof)} FCFA`} sub={`${fmt(data.revenue.total_xof)} FCFA total`} icon={TrendingUp} color="bg-purple-500" />
              <StatCard title="Commandes totales" value={fmt(data.orders.total)} icon={ShoppingCart} color="bg-orange-500" />
              <StatCard title="Conversations IA" value={fmt(data.conversations.total)} sub="Depuis le début" icon={MessageSquare} color="bg-teal-500" />
            </div>

            {/* Actions rapides */}
            <div className="card">
              <h2 className="text-base font-semibold text-gray-900 mb-4">Actions rapides</h2>
              <div className="grid grid-cols-3 gap-4">
                {[
                  { label: 'Voir tous les commerçants', href: '/admin/merchants', color: 'bg-green-50 text-green-700 hover:bg-green-100' },
                  { label: 'Gérer les abonnements', href: '/admin/subscriptions', color: 'bg-blue-50 text-blue-700 hover:bg-blue-100' },
                  { label: 'Rapport comptabilité', href: '/admin/accounting', color: 'bg-purple-50 text-purple-700 hover:bg-purple-100' },
                ].map(item => (
                  <a key={item.href} href={item.href}
                    className={`${item.color} rounded-xl p-4 text-sm font-medium transition-colors cursor-pointer`}>
                    {item.label} →
                  </a>
                ))}
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  )
}
