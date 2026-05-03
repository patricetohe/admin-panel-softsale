'use client'
import { useEffect, useState } from 'react'
import { merchantAPI } from '@/lib/api'
import Sidebar from '@/components/shared/Sidebar'
import { useToast } from '@/components/shared/Toast'
import {
  MessageSquare, Clock, User, ChevronRight, X, Send, Trash2, Loader,
} from 'lucide-react'
import Cookies from 'js-cookie'
import { formatDistanceToNow } from 'date-fns'
import { fr } from 'date-fns/locale'

function MessageBubble({ msg }: { msg: any }) {
  const isUser = msg.role === 'user'
  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-3`}>
      {!isUser && (
        <div className="w-7 h-7 rounded-full bg-green-100 flex items-center justify-center mr-2 flex-shrink-0 mt-1">
          <MessageSquare size={13} className="text-green-600" />
        </div>
      )}
      <div className={`max-w-xs lg:max-w-md px-4 py-2.5 rounded-2xl text-sm ${
        isUser ? 'bg-green-500 text-white rounded-br-md' : 'bg-gray-100 text-gray-900 rounded-bl-md'
      }`}>
        {msg.content}
      </div>
    </div>
  )
}

function ConvDrawer({ convId, onClose, onChanged }:
  { convId: string, onClose: () => void, onChanged: () => void }) {
  const [data, setData] = useState<any>(null)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [status, setStatus] = useState<string>('open')
  const toast = useToast()

  const refresh = () =>
    merchantAPI.getMessages(convId).then(r => setData(r.data))

  useEffect(() => { refresh() }, [convId])

  const send = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    setSending(true)
    try {
      await merchantAPI.sendMessage(convId, 'merchant', text)
      setText('')
      await refresh()
      onChanged()
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Erreur')
    } finally { setSending(false) }
  }

  const changeStatus = async (newStatus: string) => {
    try {
      await merchantAPI.updateConversationStatusMerchant(convId, newStatus)
      setStatus(newStatus)
      toast.success('Statut mis à jour')
      onChanged()
    } catch (err: any) { toast.error(err.response?.data?.detail || 'Erreur') }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex justify-end z-50">
      <div className="bg-white w-full max-w-md flex flex-col h-full shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b">
          <div>
            <div className="font-semibold text-gray-900">{data?.customer || 'Client'}</div>
            <div className="text-xs text-gray-400">#{convId.slice(0, 8)}</div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>
        <div className="flex items-center gap-1.5 px-5 py-2 border-b bg-gray-50">
          {[['open', 'Ouvert', 'badge-green'], ['closed', 'Fermé', 'badge-gray'], ['escalated', 'Escaladé', 'badge-red']].map(([v, l, c]) => (
            <button key={v} onClick={() => changeStatus(v)}
              className={`text-xs px-2 py-1 rounded-md font-medium ${status === v ? c : 'text-gray-500 hover:bg-gray-100'}`}>
              {l}
            </button>
          ))}
        </div>
        <div className="flex-1 overflow-y-auto p-4">
          {!data ? <div className="text-center py-12 text-gray-400">Chargement...</div> :
            (data.messages || []).length === 0 ? <div className="text-center py-12 text-gray-400 text-sm">Aucun message</div> :
            data.messages.map((msg: any, i: number) => <MessageBubble key={i} msg={msg} />)
          }
        </div>
        <form onSubmit={send} className="border-t p-3 flex gap-2">
          <input type="text" value={text} onChange={e => setText(e.target.value)}
            placeholder="Écrire au client..." className="flex-1" />
          <button type="submit" disabled={sending || !text.trim()}
            className="btn-primary px-4 flex items-center gap-1">
            {sending ? <Loader size={14} className="animate-spin" /> : <Send size={14} />}
          </button>
        </form>
      </div>
    </div>
  )
}

export default function ConversationsPage() {
  const [conversations, setConversations] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [selectedConv, setSelectedConv] = useState<string | null>(null)
  const [filter, setFilter] = useState('all')
  const userName = Cookies.get('user_name') || 'Commerçant'
  const toast = useToast()

  const load = () => {
    setLoading(true)
    merchantAPI.getConversations({ status: filter === 'all' ? undefined : filter })
      .then(r => { setConversations(r.data.conversations); setTotal(r.data.total) })
      .finally(() => setLoading(false))
  }
  useEffect(() => { load() }, [filter])

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation()
    if (!confirm('Supprimer cette conversation ?')) return
    try {
      await merchantAPI.deleteConversationMerchant(id)
      toast.success('Conversation supprimée')
      load()
    } catch (err: any) { toast.error(err.response?.data?.detail || 'Erreur') }
  }

  const fmtDate = (d: string) => d ? formatDistanceToNow(new Date(d), { addSuffix: true, locale: fr }) : '-'

  return (
    <div className="flex">
      <Sidebar role="merchant" userName={userName} />
      {selectedConv && <ConvDrawer convId={selectedConv} onClose={() => setSelectedConv(null)} onChanged={load} />}
      <main className="ml-64 flex-1 p-8">
        <div className="mb-8">
          <h1 className="text-2xl font-semibold text-gray-900">Conversations IA</h1>
          <p className="text-gray-500 text-sm mt-1">{total} conversation(s) au total</p>
        </div>

        {/* Filtres */}
        <div className="flex gap-2 mb-6">
          {[['all', 'Toutes'], ['open', 'Ouvertes'], ['closed', 'Fermées'], ['escalated', 'Escaladées']].map(([val, label]) => (
            <button key={val} onClick={() => setFilter(val)}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${filter === val ? 'bg-green-500 text-white' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'}`}>
              {label}
            </button>
          ))}
        </div>

        <div className="space-y-2">
          {loading ? [...Array(6)].map((_, i) => (
            <div key={i} className="card p-4 animate-pulse"><div className="h-4 bg-gray-100 rounded w-3/4" /></div>
          )) : conversations.length === 0 ? (
            <div className="card text-center py-12">
              <MessageSquare size={40} className="text-gray-300 mx-auto mb-3" />
              <p className="text-gray-400 text-sm">Aucune conversation pour le moment.</p>
            </div>
          ) : conversations.map(c => (
            <div key={c.id} onClick={() => setSelectedConv(c.id)}
              className="card p-4 flex items-center gap-4 cursor-pointer hover:border-green-200 transition-colors">
              <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center flex-shrink-0">
                <User size={18} className="text-gray-500" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-medium text-gray-900 text-sm">{c.customer_name || c.customer_phone}</div>
                <div className="text-xs text-gray-400">{c.customer_phone}</div>
              </div>
              <div className="text-right flex-shrink-0">
                <span className={`badge mb-1 ${c.status === 'open' ? 'badge-green' : c.status === 'escalated' ? 'badge-red' : 'badge-gray'}`}>
                  {c.status}
                </span>
                <div className="flex items-center gap-1 text-xs text-gray-400 justify-end">
                  <MessageSquare size={11} /> {c.message_count}
                  <Clock size={11} className="ml-2" /> {fmtDate(c.last_message_at)}
                </div>
              </div>
              <button onClick={(e) => handleDelete(e, c.id)}
                className="text-gray-300 hover:text-red-500 flex-shrink-0" title="Supprimer">
                <Trash2 size={14} />
              </button>
              <ChevronRight size={16} className="text-gray-300 flex-shrink-0" />
            </div>
          ))}
        </div>
      </main>
    </div>
  )
}
