'use client'
import { useEffect, useState } from 'react'
import { merchantAPI } from '@/lib/api'
import Sidebar from '@/components/shared/Sidebar'
import { useToast } from '@/components/shared/Toast'
import {
  ShoppingCart, Plus, X, Eye, CreditCard, ExternalLink, Loader, Trash2
} from 'lucide-react'
import Cookies from 'js-cookie'
import { formatDistanceToNow, format } from 'date-fns'
import { fr } from 'date-fns/locale'

const STATUS_COLORS: Record<string, string> = {
  pending: 'badge-yellow', paid: 'badge-blue', processing: 'badge-blue',
  delivered: 'badge-green', cancelled: 'badge-red', refunded: 'badge-gray'
}
const STATUS_LABELS: Record<string, string> = {
  pending: 'En attente', paid: 'Payé', processing: 'En cours',
  delivered: 'Livré', cancelled: 'Annulé', refunded: 'Remboursé'
}

function OrderDetailModal({ orderId, onClose, onChanged }:
  { orderId: string, onClose: () => void, onChanged: () => void }) {
  const [data, setData] = useState<any>(null)
  const [paying, setPaying] = useState(false)
  const [notesEdit, setNotesEdit] = useState<string | null>(null)
  const toast = useToast()
  const fmt = (n: number) => new Intl.NumberFormat('fr-FR').format(Math.round(n))

  useEffect(() => {
    merchantAPI.getOrder(orderId).then(r => setData(r.data))
  }, [orderId])

  const saveNotes = async () => {
    if (notesEdit === null) return
    try {
      await merchantAPI.updateOrder(orderId, { notes: notesEdit })
      toast.success('Notes mises à jour')
      const { data: r } = await merchantAPI.getOrder(orderId)
      setData(r); setNotesEdit(null); onChanged()
    } catch (e: any) { toast.error(e.response?.data?.detail || 'Erreur') }
  }

  const cancelOrder = async () => {
    if (!confirm('Annuler cette commande ? Le stock sera restitué.')) return
    try {
      await merchantAPI.cancelOrder(orderId)
      toast.success('Commande annulée')
      onChanged()
      onClose()
    } catch (e: any) { toast.error(e.response?.data?.detail || 'Erreur') }
  }

  const initPayment = async () => {
    setPaying(true)
    try {
      const { data: tx } = await merchantAPI.initiatePayment(orderId)
      toast.success(tx.mock ? 'Lien de paiement (mock) généré' : 'Lien de paiement généré')
      window.open(tx.payment_url, '_blank')
      // Vérifie immédiatement (mode mock = approved)
      const { data: vr } = await merchantAPI.verifyPayment(orderId)
      if (vr.payment_status === 'success') toast.success('Paiement validé')
      onChanged()
      const { data: refreshed } = await merchantAPI.getOrder(orderId)
      setData(refreshed)
    } catch (e: any) {
      toast.error(e.response?.data?.detail || 'Erreur paiement')
    } finally { setPaying(false) }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex justify-end z-50">
      <div className="bg-white w-full max-w-md flex flex-col h-full shadow-2xl overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b">
          <div>
            <div className="font-semibold text-gray-900">Commande #{orderId.slice(0, 8)}</div>
            <div className="text-xs text-gray-400">{data?.created_at ? format(new Date(data.created_at), 'PPp', { locale: fr }) : ''}</div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>
        {!data ? <div className="text-center py-12 text-gray-400">Chargement...</div> : (
          <div className="p-5 space-y-5 text-sm">
            <div>
              <div className="text-xs text-gray-500 mb-1">Client</div>
              <div className="font-medium text-gray-900">{data.customer?.name || 'Inconnu'}</div>
              <div className="text-xs text-gray-500">{data.customer?.phone}</div>
            </div>
            <div className="flex gap-2">
              <span className={`badge ${data.payment_status === 'success' ? 'badge-green' : 'badge-yellow'}`}>
                {data.payment_status}
              </span>
              <span className={`badge ${STATUS_COLORS[data.status] || 'badge-gray'}`}>{STATUS_LABELS[data.status] || data.status}</span>
            </div>
            <div>
              <div className="text-xs text-gray-500 mb-2">Articles</div>
              <div className="space-y-2">
                {data.items?.map((it: any) => (
                  <div key={it.id} className="flex justify-between bg-gray-50 rounded-lg p-3">
                    <div>
                      <div className="font-medium text-gray-900">{it.product_name}</div>
                      <div className="text-xs text-gray-500">{fmt(it.unit_price)} × {it.quantity}</div>
                    </div>
                    <div className="font-semibold">{fmt(it.subtotal)} FCFA</div>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex justify-between text-base font-semibold border-t pt-3">
              <span>Total</span><span>{fmt(data.total)} FCFA</span>
            </div>
            <div>
              <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
                <span>Notes</span>
                {notesEdit === null ? (
                  <button onClick={() => setNotesEdit(data.notes || '')}
                    className="text-blue-500 hover:underline">Modifier</button>
                ) : (
                  <div className="flex gap-2">
                    <button onClick={() => setNotesEdit(null)} className="text-gray-500 hover:underline">Annuler</button>
                    <button onClick={saveNotes} className="text-green-600 font-medium hover:underline">Enregistrer</button>
                  </div>
                )}
              </div>
              {notesEdit === null ? (
                <div className="text-gray-700">{data.notes || <span className="text-gray-400 italic">Aucune note</span>}</div>
              ) : (
                <textarea rows={3} value={notesEdit} onChange={e => setNotesEdit(e.target.value)} className="resize-none" />
              )}
            </div>
            {data.payment_link && (
              <a href={data.payment_link} target="_blank" rel="noreferrer"
                className="flex items-center gap-2 text-sm text-blue-600 hover:underline">
                <ExternalLink size={14} /> Lien de paiement existant
              </a>
            )}
            {data.payment_status !== 'success' && (
              <button onClick={initPayment} disabled={paying}
                className="btn-primary w-full flex items-center justify-center gap-2">
                {paying ? <Loader size={14} className="animate-spin" /> : <CreditCard size={14} />}
                Initier le paiement
              </button>
            )}
            {data.status !== 'cancelled' && data.payment_status !== 'success' && (
              <button onClick={cancelOrder}
                className="w-full py-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-sm font-medium flex items-center justify-center gap-2">
                <Trash2 size={14} /> Annuler la commande
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function NewOrderModal({ onClose, onCreated }: { onClose: () => void, onCreated: () => void }) {
  const [products, setProducts] = useState<any[]>([])
  const [items, setItems] = useState<any[]>([{ product_name: '', quantity: 1, unit_price: 0 }])
  const [phone, setPhone] = useState('')
  const [name, setName] = useState('')
  const [notes, setNotes] = useState('')
  const [loading, setLoading] = useState(false)
  const toast = useToast()
  const fmt = (n: number) => new Intl.NumberFormat('fr-FR').format(Math.round(n))

  useEffect(() => {
    merchantAPI.getProducts({ limit: 100 }).then(r => setProducts(r.data.products))
  }, [])

  const total = items.reduce((s, it) => s + (Number(it.quantity) || 0) * (Number(it.unit_price) || 0), 0)

  const setItem = (i: number, k: string, v: any) =>
    setItems(its => its.map((it, idx) => idx === i ? { ...it, [k]: v } : it))

  const pickProduct = (i: number, productId: string) => {
    const p = products.find(x => x.id === productId)
    if (!p) return setItem(i, 'product_id', '')
    setItems(its => its.map((it, idx) => idx === i ? {
      ...it, product_id: p.id, product_name: p.name, unit_price: p.price
    } : it))
  }

  const addItem = () => setItems(its => [...its, { product_name: '', quantity: 1, unit_price: 0 }])
  const removeItem = (i: number) => setItems(its => its.filter((_, idx) => idx !== i))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!phone) return toast.error('Téléphone client requis')
    if (items.some(it => !it.product_name || it.quantity < 1)) return toast.error('Article incomplet')
    setLoading(true)
    try {
      await merchantAPI.createOrder({
        customer_phone: phone, customer_name: name || undefined,
        notes: notes || undefined, items,
      })
      toast.success('Commande créée')
      onCreated()
    } catch (e: any) {
      toast.error(e.response?.data?.detail || 'Erreur')
    } finally { setLoading(false) }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-2xl shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b sticky top-0 bg-white">
          <h2 className="font-semibold text-gray-900">Nouvelle commande manuelle</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>
        <form onSubmit={submit} className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium text-gray-700 block mb-1.5">Téléphone client *</label>
              <input type="text" required value={phone} onChange={e => setPhone(e.target.value)} placeholder="+22890000000" />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 block mb-1.5">Nom client</label>
              <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="Optionnel" />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-gray-700">Articles</label>
              <button type="button" onClick={addItem} className="text-xs text-green-600 hover:underline flex items-center gap-1">
                <Plus size={12} /> Ajouter
              </button>
            </div>
            <div className="space-y-2">
              {items.map((it, i) => (
                <div key={i} className="grid grid-cols-12 gap-2 items-start">
                  <div className="col-span-5">
                    <select value={it.product_id || ''} onChange={e => pickProduct(i, e.target.value)} className="text-xs">
                      <option value="">— Produit libre —</option>
                      {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                    {!it.product_id && (
                      <input type="text" placeholder="Nom" value={it.product_name}
                        onChange={e => setItem(i, 'product_name', e.target.value)} className="mt-1 text-xs" />
                    )}
                  </div>
                  <div className="col-span-2">
                    <input type="number" min={1} value={it.quantity}
                      onChange={e => setItem(i, 'quantity', Number(e.target.value))} className="text-xs" />
                  </div>
                  <div className="col-span-3">
                    <input type="number" min={0} value={it.unit_price}
                      onChange={e => setItem(i, 'unit_price', Number(e.target.value))} className="text-xs" />
                  </div>
                  <div className="col-span-1 text-right text-xs font-medium pt-2">{fmt(it.quantity * it.unit_price)}</div>
                  <div className="col-span-1 pt-2">
                    {items.length > 1 && (
                      <button type="button" onClick={() => removeItem(i)} className="text-red-400 hover:text-red-600">
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1.5">Notes</label>
            <textarea rows={2} value={notes} onChange={e => setNotes(e.target.value)}
              placeholder="Adresse, instructions livraison..." className="resize-none" />
          </div>

          <div className="flex justify-between items-center pt-3 border-t">
            <div className="text-sm text-gray-500">Total</div>
            <div className="text-xl font-semibold">{fmt(total)} FCFA</div>
          </div>

          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Annuler</button>
            <button type="submit" disabled={loading} className="btn-primary flex-1 flex items-center justify-center gap-2">
              {loading && <Loader size={14} className="animate-spin" />} Créer la commande
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function OrdersPage() {
  const [orders, setOrders] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('')
  const [showNew, setShowNew] = useState(false)
  const [detailId, setDetailId] = useState<string | null>(null)
  const userName = Cookies.get('user_name') || 'Commerçant'
  const fmt = (n: number) => new Intl.NumberFormat('fr-FR').format(Math.round(n))

  const load = () => {
    setLoading(true)
    merchantAPI.getOrders({ status: filter || undefined })
      .then(r => { setOrders(r.data.orders); setTotal(r.data.total) })
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [filter])

  const handleStatus = async (id: string, status: string) => {
    await merchantAPI.updateOrderStatus(id, status)
    load()
  }

  return (
    <div className="flex">
      <Sidebar role="merchant" userName={userName} />
      {showNew && <NewOrderModal onClose={() => setShowNew(false)} onCreated={() => { setShowNew(false); load() }} />}
      {detailId && <OrderDetailModal orderId={detailId} onClose={() => setDetailId(null)} onChanged={load} />}
      <main className="ml-64 flex-1 p-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">Commandes</h1>
            <p className="text-gray-500 text-sm mt-1">{total} commande(s)</p>
          </div>
          <button onClick={() => setShowNew(true)} className="btn-primary flex items-center gap-2">
            <Plus size={16} /> Nouvelle commande
          </button>
        </div>

        <div className="flex gap-2 mb-6 flex-wrap">
          {[['', 'Toutes'], ['pending', 'En attente'], ['paid', 'Payées'], ['delivered', 'Livrées'], ['cancelled', 'Annulées']].map(([val, label]) => (
            <button key={val} onClick={() => setFilter(val)}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${filter === val ? 'bg-green-500 text-white' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'}`}>
              {label}
            </button>
          ))}
        </div>

        <div className="card p-0 overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                {['Commande', 'Client', 'Articles', 'Total', 'Paiement', 'Statut', 'Date', 'Action'].map(h => (
                  <th key={h} className="text-left text-xs font-medium text-gray-500 px-4 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? [...Array(5)].map((_, i) => (
                <tr key={i}><td colSpan={8} className="px-4 py-4"><div className="h-4 bg-gray-100 rounded animate-pulse" /></td></tr>
              )) : orders.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-12 text-center">
                  <ShoppingCart size={36} className="text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-400 text-sm">Aucune commande trouvée</p>
                </td></tr>
              ) : orders.map(o => (
                <tr key={o.id} className="table-row">
                  <td className="px-4 py-3 text-xs font-mono text-gray-400">#{o.id.slice(0, 8)}</td>
                  <td className="px-4 py-3">
                    <div className="text-sm font-medium text-gray-900">{o.customer_name || 'Inconnu'}</div>
                    <div className="text-xs text-gray-400">{o.customer_phone}</div>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600">{o.items_count} article(s)</td>
                  <td className="px-4 py-3 text-sm font-semibold text-gray-900">{fmt(o.total)} FCFA</td>
                  <td className="px-4 py-3">
                    <span className={`badge ${o.payment_status === 'success' ? 'badge-green' : o.payment_status === 'failed' ? 'badge-red' : 'badge-yellow'}`}>
                      {o.payment_status === 'success' ? 'Payé' : o.payment_status === 'failed' ? 'Échoué' : 'En attente'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`badge ${STATUS_COLORS[o.status] || 'badge-gray'}`}>{STATUS_LABELS[o.status] || o.status}</span>
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-400">
                    {formatDistanceToNow(new Date(o.created_at), { addSuffix: true, locale: fr })}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <button onClick={() => setDetailId(o.id)} title="Détails"
                        className="text-gray-400 hover:text-blue-500"><Eye size={15} /></button>
                      <select value={o.status} onChange={e => handleStatus(o.id, e.target.value)}
                        className="text-xs py-1 px-2 border border-gray-200 rounded-lg w-28">
                        {Object.entries(STATUS_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                    </div>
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
