'use client'
import { useEffect, useState } from 'react'
import { merchantAPI } from '@/lib/api'
import Sidebar from '@/components/shared/Sidebar'
import { Plus, Search, Edit2, Trash2, Package, X } from 'lucide-react'
import Cookies from 'js-cookie'

interface Product {
  id: string; name: string; description: string; price: number;
  stock: number; category: string; image_url: string; is_active: boolean; sold_count: number;
}

function ProductModal({ product, onClose, onSave }: { product?: Product | null, onClose: () => void, onSave: (d: any) => void }) {
  const [form, setForm] = useState({ name: product?.name || '', description: product?.description || '',
    price: product?.price || '', stock: product?.stock || 0, category: product?.category || '', image_url: product?.image_url || '' })
  const [loading, setLoading] = useState(false)
  const set = (k: string, v: any) => setForm(f => ({ ...f, [k]: v }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      if (product) await merchantAPI.updateProduct(product.id, form)
      else await merchantAPI.createProduct({ ...form, price: Number(form.price) })
      onSave({})
    } finally { setLoading(false) }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-xl">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="font-semibold text-gray-900">{product ? 'Modifier le produit' : 'Nouveau produit'}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div><label className="text-sm font-medium text-gray-700 block mb-1.5">Nom du produit *</label>
            <input type="text" required value={form.name} onChange={e => set('name', e.target.value)} placeholder="Huile de palme 1L" /></div>
          <div><label className="text-sm font-medium text-gray-700 block mb-1.5">Description</label>
            <textarea value={form.description} onChange={e => set('description', e.target.value)} rows={2} placeholder="Description courte..." className="resize-none" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="text-sm font-medium text-gray-700 block mb-1.5">Prix (FCFA) *</label>
              <input type="number" required min="0" value={form.price} onChange={e => set('price', e.target.value)} placeholder="1500" /></div>
            <div><label className="text-sm font-medium text-gray-700 block mb-1.5">Stock</label>
              <input type="number" min="0" value={form.stock} onChange={e => set('stock', Number(e.target.value))} placeholder="50" /></div>
          </div>
          <div><label className="text-sm font-medium text-gray-700 block mb-1.5">Catégorie</label>
            <input type="text" value={form.category} onChange={e => set('category', e.target.value)} placeholder="Alimentation, Hygiène..." /></div>
          <div><label className="text-sm font-medium text-gray-700 block mb-1.5">URL image</label>
            <input type="url" value={form.image_url} onChange={e => set('image_url', e.target.value)} placeholder="https://..." /></div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Annuler</button>
            <button type="submit" disabled={loading} className="btn-primary flex-1">{loading ? 'Sauvegarde...' : 'Sauvegarder'}</button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function CatalogPage() {
  const [products, setProducts] = useState<Product[]>([])
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState<'new' | Product | null>(null)
  const userName = Cookies.get('user_name') || 'Commerçant'

  const load = async () => {
    setLoading(true)
    const { data } = await merchantAPI.getProducts({ search })
    setProducts(data.products)
    setTotal(data.total)
    setLoading(false)
  }

  useEffect(() => { load() }, [search])

  const handleDelete = async (id: string) => {
    if (!confirm('Désactiver ce produit ?')) return
    await merchantAPI.deleteProduct(id)
    load()
  }

  const fmt = (n: number) => new Intl.NumberFormat('fr-FR').format(n)

  return (
    <div className="flex">
      <Sidebar role="merchant" userName={userName} />
      {modal && <ProductModal product={modal === 'new' ? null : modal} onClose={() => setModal(null)} onSave={() => { setModal(null); load() }} />}
      <main className="ml-64 flex-1 p-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">Catalogue produits</h1>
            <p className="text-gray-500 text-sm mt-1">{total} produit(s)</p>
          </div>
          <button onClick={() => setModal('new')} className="btn-primary flex items-center gap-2">
            <Plus size={16} /> Ajouter un produit
          </button>
        </div>

        {/* Recherche */}
        <div className="relative mb-6 max-w-md">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input type="text" placeholder="Rechercher un produit..." value={search}
            onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>

        {/* Table */}
        <div className="card p-0 overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                {['Produit', 'Prix', 'Stock', 'Vendus', 'Statut', ''].map(h => (
                  <th key={h} className="text-left text-xs font-medium text-gray-500 px-5 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                [...Array(5)].map((_, i) => (
                  <tr key={i} className="border-b border-gray-100">
                    <td colSpan={6} className="px-5 py-4"><div className="h-4 bg-gray-100 rounded animate-pulse" /></td>
                  </tr>
                ))
              ) : products.length === 0 ? (
                <tr><td colSpan={6} className="px-5 py-12 text-center">
                  <Package size={40} className="text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-400 text-sm">Aucun produit. Commencez par en ajouter un.</p>
                </td></tr>
              ) : products.map(p => (
                <tr key={p.id} className="table-row">
                  <td className="px-5 py-4">
                    <div className="font-medium text-gray-900 text-sm">{p.name}</div>
                    {p.category && <div className="text-xs text-gray-400 mt-0.5">{p.category}</div>}
                  </td>
                  <td className="px-5 py-4 text-sm font-medium text-gray-900">{fmt(p.price)} FCFA</td>
                  <td className="px-5 py-4">
                    <span className={`badge ${p.stock <= 5 ? 'badge-red' : p.stock <= 20 ? 'badge-yellow' : 'badge-green'}`}>
                      {p.stock} unités
                    </span>
                  </td>
                  <td className="px-5 py-4 text-sm text-gray-600">{p.sold_count}</td>
                  <td className="px-5 py-4">
                    <span className={`badge ${p.is_active ? 'badge-green' : 'badge-gray'}`}>
                      {p.is_active ? 'Actif' : 'Inactif'}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-2">
                      <button onClick={() => setModal(p)} className="text-gray-400 hover:text-blue-500 transition-colors"><Edit2 size={15} /></button>
                      <button onClick={() => handleDelete(p.id)} className="text-gray-400 hover:text-red-500 transition-colors"><Trash2 size={15} /></button>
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
