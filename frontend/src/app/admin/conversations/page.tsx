'use client'
import { useEffect, useState } from 'react'
import { adminAPI } from '@/lib/api'
import Sidebar from '@/components/shared/Sidebar'
import { useToast } from '@/components/shared/Toast'
import { MessageSquare, Trash2 } from 'lucide-react'
import Cookies from 'js-cookie'
import { formatDistanceToNow } from 'date-fns'
import { fr } from 'date-fns/locale'

export default function AdminConversationsPage() {
  const [conversations, setConversations] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const userName = Cookies.get('user_name') || 'Admin'
  const toast = useToast()

  const load = () => {
    setLoading(true)
    adminAPI.getConversations()
      .then(r => { setConversations(r.data.conversations); setTotal(r.data.total) })
      .finally(() => setLoading(false))
  }
  useEffect(() => { load() }, [])

  const changeStatus = async (id: string, status: string) => {
    try { await adminAPI.updateConversationStatus(id, status); toast.success('Statut mis à jour'); load() }
    catch (e: any) { toast.error(e.response?.data?.detail || 'Erreur') }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Supprimer cette conversation ?')) return
    try { await adminAPI.deleteConversation(id); toast.success('Conversation supprimée'); load() }
    catch (e: any) { toast.error(e.response?.data?.detail || 'Erreur') }
  }

  return (
    <div className="flex">
      <Sidebar role="admin" userName={userName} />
      <main className="ml-64 flex-1 p-8">
        <div className="mb-8">
          <h1 className="text-2xl font-semibold text-gray-900">Toutes les conversations</h1>
          <p className="text-gray-500 text-sm mt-1">{total} conversation(s) sur la plateforme</p>
        </div>
        <div className="card p-0 overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                {['Client', 'Boutique', 'Messages', 'Statut', 'Dernière activité', 'Actions'].map(h => (
                  <th key={h} className="text-left text-xs font-medium text-gray-500 px-5 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? [...Array(6)].map((_, i) => (
                <tr key={i}><td colSpan={6} className="px-5 py-4"><div className="h-4 bg-gray-100 rounded animate-pulse" /></td></tr>
              )) : conversations.length === 0 ? (
                <tr><td colSpan={6} className="py-12 text-center text-gray-400 text-sm">Aucune conversation</td></tr>
              ) : conversations.map(c => (
                <tr key={c.id} className="table-row">
                  <td className="px-5 py-3">
                    <div className="font-medium text-gray-900 text-sm">{c.customer_name || c.customer_phone}</div>
                    <div className="text-xs text-gray-400">{c.customer_phone}</div>
                  </td>
                  <td className="px-5 py-3 text-xs text-gray-400 font-mono">{c.merchant_id?.slice(0, 8)}</td>
                  <td className="px-5 py-3 text-sm text-gray-600 flex items-center gap-1.5">
                    <MessageSquare size={12} className="text-gray-400" /> {c.message_count}
                  </td>
                  <td className="px-5 py-3">
                    <select value={c.status} onChange={e => changeStatus(c.id, e.target.value)}
                      className="text-xs py-1 px-2 border border-gray-200 rounded-lg w-28">
                      <option value="open">Ouverte</option>
                      <option value="closed">Fermée</option>
                      <option value="escalated">Escaladée</option>
                    </select>
                  </td>
                  <td className="px-5 py-3 text-xs text-gray-400">
                    {c.last_message_at ? formatDistanceToNow(new Date(c.last_message_at), { addSuffix: true, locale: fr }) : '—'}
                  </td>
                  <td className="px-5 py-3">
                    <button onClick={() => handleDelete(c.id)} className="text-gray-400 hover:text-red-500" title="Supprimer">
                      <Trash2 size={15} />
                    </button>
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
