'use client'
import Sidebar from '@/components/shared/Sidebar'
import Cookies from 'js-cookie'
export default function Page() {
  const userName = Cookies.get('user_name') || 'Admin'
  const titles: Record<string, string> = {
    subscriptions: 'Abonnements', users: 'Utilisateurs', products: 'Tous les produits', settings: 'Paramètres système'
  }
  const name = 'subscriptions'
  return (
    <div className="flex">
      <Sidebar role="admin" userName={userName} />
      <main className="ml-64 flex-1 p-8">
        <h1 className="text-2xl font-semibold text-gray-900 mb-2">{titles[name]}</h1>
        <p className="text-gray-400 text-sm">Cette section est en cours de développement.</p>
      </main>
    </div>
  )
}
