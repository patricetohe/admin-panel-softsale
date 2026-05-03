'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { clsx } from 'clsx'
import {
  LayoutDashboard, Store, CreditCard, BarChart3, MessageSquare,
  Package, Users, FileText, Settings, LogOut, ShoppingCart,
  Bell, UserCircle, ChevronRight, Shield, Coins
} from 'lucide-react'
import { authAPI } from '@/lib/api'
import { useRouter } from 'next/navigation'

interface NavItem {
  href: string
  label: string
  icon: React.ComponentType<any>
}

const adminNav: NavItem[] = [
  { href: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/admin/merchants', label: 'Commerçants', icon: Store },
  { href: '/admin/subscriptions', label: 'Abonnements', icon: CreditCard },
  { href: '/admin/plans', label: 'Plans tarifaires', icon: Coins },
  { href: '/admin/accounting', label: 'Comptabilité', icon: BarChart3 },
  { href: '/admin/conversations', label: 'Conversations', icon: MessageSquare },
  { href: '/admin/products', label: 'Produits', icon: Package },
  { href: '/admin/users', label: 'Utilisateurs', icon: Users },
  { href: '/admin/permissions', label: 'Permissions', icon: Shield },
  { href: '/admin/logs', label: 'Logs', icon: FileText },
  { href: '/admin/settings', label: 'Paramètres', icon: Settings },
]

const merchantNav: NavItem[] = [
  { href: '/merchant/dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
  { href: '/merchant/catalog', label: 'Catalogue', icon: Package },
  { href: '/merchant/orders', label: 'Commandes', icon: ShoppingCart },
  { href: '/merchant/conversations', label: 'Conversations IA', icon: MessageSquare },
  { href: '/merchant/customers', label: 'Clients', icon: Users },
  { href: '/merchant/analytics', label: 'Analytiques', icon: BarChart3 },
  { href: '/merchant/subscription', label: 'Mon abonnement', icon: CreditCard },
  { href: '/merchant/notifications', label: 'Relances', icon: Bell },
  { href: '/merchant/settings', label: 'Paramètres', icon: Settings },
]

interface SidebarProps {
  role: 'admin' | 'merchant'
  userName: string
  merchantName?: string
}

export default function Sidebar({ role, userName, merchantName }: SidebarProps) {
  const pathname = usePathname()
  const router = useRouter()
  const nav = role === 'admin' ? adminNav : merchantNav

  const handleLogout = () => {
    authAPI.logout()
    router.push('/auth/login')
  }

  return (
    <aside className="w-64 h-screen bg-white border-r border-gray-200 flex flex-col fixed left-0 top-0">
      {/* Logo */}
      <div className="p-5 border-b border-gray-100">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 bg-green-500 rounded-lg flex items-center justify-center">
            <MessageSquare size={16} className="text-white" />
          </div>
          <div>
            <div className="text-sm font-semibold text-gray-900">WA Commerce</div>
            <div className="text-xs text-gray-500">{role === 'admin' ? 'Super Admin' : 'Boutique'}</div>
          </div>
        </div>
      </div>

      {/* Merchant name badge */}
      {role === 'merchant' && merchantName && (
        <div className="px-4 py-3 border-b border-gray-100">
          <div className="bg-green-50 rounded-lg px-3 py-2 flex items-center justify-between">
            <div className="text-xs font-medium text-green-700 truncate">{merchantName}</div>
            <ChevronRight size={12} className="text-green-500 flex-shrink-0" />
          </div>
        </div>
      )}

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
        {nav.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href}
            className={clsx('sidebar-link', pathname.startsWith(href) && 'active')}>
            <Icon size={17} />
            {label}
          </Link>
        ))}
      </nav>

      {/* User footer */}
      <div className="p-3 border-t border-gray-100">
        <div className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-gray-50 cursor-pointer group">
          <div className="w-8 h-8 bg-gray-200 rounded-full flex items-center justify-center flex-shrink-0">
            <UserCircle size={18} className="text-gray-500" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-medium text-gray-900 truncate">{userName}</div>
            <div className="text-xs text-gray-400">{role}</div>
          </div>
          <button onClick={handleLogout} className="opacity-0 group-hover:opacity-100 transition-opacity text-gray-400 hover:text-red-500">
            <LogOut size={15} />
          </button>
        </div>
      </div>
    </aside>
  )
}
