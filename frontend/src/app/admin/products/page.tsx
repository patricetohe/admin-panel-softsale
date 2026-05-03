'use client'
import { useEffect, useState } from 'react'
import { adminAPI } from '@/lib/api'
import Sidebar from '@/components/shared/Sidebar'
import { useToast } from '@/components/shared/Toast'
import { Search, Package, Power, Trash2, Plus, Edit2, X, Loader, Save } from 'lucide-react'
import Cookies from 'js-cookie'

function ProductModal({ product, onClose, onSaved }:
  { product?: any, onClose: () => void, onSaved: () => void }) {
  const toast = useToast()
  const isEdit = !!product
  const [merchants, setMerchants] = useState<any[]>([])
  const [form, setForm] = useState({
    merchant_id: product?.merchant_id || '',
    name: product?.name || '',
    description: product?.description || '',
    price: String(product?.price ?? ''),
    stock: String(product?.stock ?? '0'),
    category: product?.category || '',
    image_url: product?.image_url || '',
    is_active: product?.is_active !== undefined ? product.is_active : true,
  })
  const [loading, setLoading] = useState(false)
  const set = (k: string, v: any) => setForm(f => ({ ...f, [k]: v }))

  useEffect(() => {
    if (!isEdit) {
      adminAPI.getMerchants({ limit: 200 }).then(r => setMerchants(r.data.merchants || []))
    }
  }, [isEdit])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      if (isEdit) {
        await adminAPI.updateProductAdmin(product.id, {
          name: form.name, description: form.description,
          price: parseFloat(form.price), stock: parseInt(form.stock),
          category: form.category, image_url: form.image_url, is_active: form.is_active,
        })
        toast.success('Produit mis à jour')
      } else {
        if (!form.merchant_id) return toast.error('Choisissez une boutique')
        await adminAPI.createProductForMerchant(form.merchant_id, {
          name: form.name, description: form.description,
          price: parseFloat(form.price), stock: parseInt(form.stock),
          category: form.category, image_url: form.image_url, is_active: form.is_active,
        })
        toast.success('Produit créé')
      }
      onSaved()
    } catch (e: any) {
      toast.error(e.response?.data?.detail || 'Erreur')
    } finally { setLoading(false) }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b sticky top-0 bg-white">
          <h2 className="font-semibold text-gray-900">{isEdit ? 'Modifier le produit' : 'Nouveau produit'}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>
        <form onSubmit={submit} className="p-5 space-y-3">
          {!isEdit && (
            <div><label className="text-sm font-medium text-gray-700 block mb-1.5">Boutique *</label>
              <select required value={form.merchant_id} onChange={e => set('merchant_id', e.target.value)}>
                <option value="">— Choisir une boutique —</option>
                {merchants.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </div>
          )}
          <div><label className="text-sm font-medium text-gray-700 block mb-1.5">Nom *</label>
            <input type="text" required value={form.name} onChange={e => set('name', e.target.value)} /></div>
          <div><label className="text-sm font-medium text-gray-700 block mb-1.5">Description</label>
            <textarea rows={2} value={form.description} onChange={e => set('description', e.target.value)} className="resize-none" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="text-sm font-medium text-gray-700 block mb-1.5">Prix (FCFA) *</label>
              <input type="number" min={0} required value={form.price} onChange={e => set('price', e.target.value)} /></div>
            <div><label className="text-sm font-medium text-gray-700 block mb-1.5">Stock</label>
              <input type="number" min={0} value={form.stock} onChange={e => set('stock', e.target.value)} /></div>
          </div>
          <div><label className="text-sm font-medium text-gray-700 block mb-1.5">Catégorie</label>
            <input type="text" value={form.category} onChange={e => set('category', e.target.value)} /></div>
          <div><label className="text-sm font-medium text-gray-700 block mb-1.5">URL image</label>
            <input type="url" value={form.image_url} onChange={e => set('image_url', e.target.value)} /></div>
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={form.is_active} onChange={e => set('is_active', e.target.checked)} className="accent-green-500" />
            Actif (visible et vendable)
          </label>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Annuler</button>
            <button type="submit" disabled={loading} className="btn-primary flex-1 flex items-center justify-center gap-2">
              {loading ? <Loader size={14} className="animate-spin" /> : <Save size={14} />} Sauvegarder
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function AdminProductsPage() {
  const [products, setProducts] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState<any | 'new' | null>(null)
  const userName = Cookies.get('user_name') || 'Admin'
  const toast = useToast()
  const fmt = (n: number) => new Intl.NumberFormat('fr-FR').format(Math.round(n))

  const load = async () => {
    setLoading(true)
    try {
      const { data } = await adminAPI.getAllProducts({ search })
      setProducts(data.products); setTotal(data.total)
    } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [search])

  const toggleActive = async (id: string, active: boolean) => {
    try {
      await adminAPI.toggleProductActive(id, active)
      toast.success(active ? 'Produit activé' : 'Produit désactivé')
      load()
    } catch (e: any) { toast.error(e.response?.data?.detail || 'Erreur') }
  }

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Supprimer définitivement "${name}" ?`)) return
    try {
      await adminAPI.deleteProductAdmin(id)
      toast.success('Produit supprimé')
      load()
    } catch (e: any) { toast.error(e.response?.data?.detail || 'Erreur') }
  }

  return (
    <div className="flex">
      <Sidebar role="admin" userName={userName} />
      {editing && (
        <ProductModal
          product={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); load() }}
        />
      )}
      <main className="ml-64 flex-1 p-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">Tous les produits</h1>
            <p className="text-gray-500 text-sm mt-1">{total} produit(s) sur la plateforme</p>
          </div>
          <button onClick={() => setEditing('new')} className="btn-primary flex items-center gap-2">
            <Plus size={16} /> Nouveau produit
          </button>
        </div>

        <div className="relative mb-6 max-w-md">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input type="text" placeholder="Rechercher un produit..." value={search}
            onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>

        <div className="card p-0 overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                {['Produit', 'Boutique', 'Prix', 'Stock', 'Vendus', 'Statut', 'Actions'].map(h => (
                  <th key={h} className="text-left text-xs font-medium text-gray-500 px-5 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? [...Array(6)].map((_, i) => (
                <tr key={i}><td colSpan={7} className="px-5 py-4"><div className="h-4 bg-gray-100 rounded animate-pulse" /></td></tr>
              )) : products.length === 0 ? (
                <tr><td colSpan={7} className="px-5 py-12 text-center">
                  <Package size={36} className="text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-400 text-sm">Aucun produit</p>
                </td></tr>
              ) : products.map(p => (
                <tr key={p.id} className="table-row">
                  <td className="px-5 py-3">
                    <div className="font-medium text-gray-900 text-sm">{p.name}</div>
                    {p.category && <div className="text-xs text-gray-400">{p.category}</div>}
                  </td>
                  <td className="px-5 py-3 text-sm text-gray-600">
                    <a href={`/admin/merchants/${p.merchant_id}`} className="hover:underline text-green-600">
                      {p.merchant_name || p.merchant_id?.slice(0,8)}
                    </a>
                  </td>
                  <td className="px-5 py-3 text-sm font-medium text-gray-900">{fmt(p.price)} FCFA</td>
                  <td className="px-5 py-3">
                    <span className={`badge ${p.stock <= 5 ? 'badge-red' : p.stock <= 20 ? 'badge-yellow' : 'badge-green'}`}>
                      {p.stock}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-sm text-gray-600">{p.sold_count}</td>
                  <td className="px-5 py-3">
                    <span className={`badge ${p.is_active ? 'badge-green' : 'badge-gray'}`}>
                      {p.is_active ? 'Actif' : 'Inactif'}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2">
                      <button onClick={() => setEditing(p)} title="Modifier"
                        className="text-gray-400 hover:text-blue-500"><Edit2 size={15} /></button>
                      <button onClick={() => toggleActive(p.id, !p.is_active)}
                        title={p.is_active ? 'Désactiver' : 'Activer'}
                        className={p.is_active ? 'text-gray-400 hover:text-amber-500' : 'text-gray-400 hover:text-green-500'}>
                        <Power size={15} />
                      </button>
                      <button onClick={() => handleDelete(p.id, p.name)} title="Supprimer"
                        className="text-gray-400 hover:text-red-500"><Trash2 size={15} /></button>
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
