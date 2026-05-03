'use client'
import { useEffect, useState } from 'react'
import { adminAPI } from '@/lib/api'
import Sidebar from '@/components/shared/Sidebar'
import { useToast } from '@/components/shared/Toast'
import { Coins, Plus, Edit2, Trash2, X, Loader, Save } from 'lucide-react'
import Cookies from 'js-cookie'

const SYSTEM_PLANS = ['free', 'starter', 'pro', 'enterprise']

interface PlanForm {
  key: string
  price: string
  max_products: string
  max_messages: string
  max_customers: string
}

function PlanModal({ planKey, plan, onClose, onSaved }:
  { planKey?: string, plan?: any, onClose: () => void, onSaved: () => void }) {
  const toast = useToast()
  const isEdit = !!planKey
  const [form, setForm] = useState<PlanForm>({
    key: planKey || '',
    price: String(plan?.price ?? ''),
    max_products: String(plan?.max_products ?? ''),
    max_messages: String(plan?.max_messages ?? ''),
    max_customers: String(plan?.max_customers ?? ''),
  })
  const [loading, setLoading] = useState(false)
  const set = (k: keyof PlanForm, v: string) => setForm(f => ({ ...f, [k]: v }))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    const payload = {
      price: parseFloat(form.price),
      max_products: parseInt(form.max_products),
      max_messages: parseInt(form.max_messages),
      max_customers: parseInt(form.max_customers),
    }
    try {
      if (isEdit) {
        await adminAPI.updatePlan(planKey!, payload)
        toast.success('Plan mis à jour')
      } else {
        await adminAPI.createPlan({ key: form.key, ...payload })
        toast.success('Plan créé')
      }
      onSaved()
    } catch (e: any) {
      toast.error(e.response?.data?.detail || 'Erreur')
    } finally { setLoading(false) }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-xl">
        <div className="flex items-center justify-between p-5 border-b">
          <h2 className="font-semibold text-gray-900">{isEdit ? `Modifier "${planKey}"` : 'Nouveau plan'}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>
        <form onSubmit={submit} className="p-5 space-y-3">
          {!isEdit && (
            <div>
              <label className="text-sm font-medium text-gray-700 block mb-1.5">Clé du plan (alphanumérique + _)</label>
              <input type="text" required pattern="[a-zA-Z0-9_]+" value={form.key}
                onChange={e => set('key', e.target.value.toLowerCase())} placeholder="custom_premium" />
            </div>
          )}
          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1.5">Prix (FCFA / mois)</label>
            <input type="number" min={0} required value={form.price} onChange={e => set('price', e.target.value)} />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1.5">Produits max</label>
            <input type="number" min={0} required value={form.max_products} onChange={e => set('max_products', e.target.value)} />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1.5">Messages / mois max</label>
            <input type="number" min={0} required value={form.max_messages} onChange={e => set('max_messages', e.target.value)} />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1.5">Clients max</label>
            <input type="number" min={0} required value={form.max_customers} onChange={e => set('max_customers', e.target.value)} />
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Annuler</button>
            <button type="submit" disabled={loading} className="btn-primary flex-1 flex items-center justify-center gap-2">
              {loading ? <Loader size={14} className="animate-spin" /> : <Save size={14} />}
              {isEdit ? 'Enregistrer' : 'Créer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function AdminPlansPage() {
  const [plans, setPlans] = useState<Record<string, any>>({})
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState<{ key?: string, plan?: any } | null>(null)
  const userName = Cookies.get('user_name') || 'Admin'
  const toast = useToast()
  const fmt = (n: number) => new Intl.NumberFormat('fr-FR').format(n)

  const load = async () => {
    setLoading(true)
    try {
      const { data } = await adminAPI.getAdminSettings()
      setPlans(data.plans || {})
    } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  const handleDelete = async (key: string) => {
    if (SYSTEM_PLANS.includes(key)) {
      return toast.error('Plan système — non supprimable')
    }
    if (!confirm(`Supprimer le plan "${key}" ?`)) return
    try {
      await adminAPI.deletePlan(key)
      toast.success('Plan supprimé')
      load()
    } catch (e: any) { toast.error(e.response?.data?.detail || 'Erreur') }
  }

  return (
    <div className="flex">
      <Sidebar role="admin" userName={userName} />
      {editing && (
        <PlanModal
          planKey={editing.key}
          plan={editing.plan}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); load() }}
        />
      )}
      <main className="ml-64 flex-1 p-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900 flex items-center gap-2">
              <Coins size={22} className="text-amber-500" /> Plans tarifaires
            </h1>
            <p className="text-gray-500 text-sm mt-1">Configurez les paliers d'abonnement de la plateforme</p>
          </div>
          <button onClick={() => setEditing({})} className="btn-primary flex items-center gap-2">
            <Plus size={16} /> Nouveau plan
          </button>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 gap-5">
            {[...Array(4)].map((_, i) => <div key={i} className="card h-40 animate-pulse bg-gray-100" />)}
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-5">
            {Object.entries(plans).map(([key, p]: [string, any]) => (
              <div key={key} className="card relative">
                {SYSTEM_PLANS.includes(key) && (
                  <span className="absolute top-3 right-3 text-xs text-gray-400">Système</span>
                )}
                <h3 className="font-semibold text-gray-900 capitalize text-lg mb-1">{key}</h3>
                <div className="text-2xl font-bold text-gray-900 mb-4">
                  {p.price === 0 ? 'Gratuit' : `${fmt(p.price)} FCFA`}
                  {p.price > 0 && <span className="text-sm font-normal text-gray-400">/mois</span>}
                </div>
                <ul className="space-y-1.5 text-sm text-gray-600 mb-4">
                  <li>{fmt(p.max_products)} produits</li>
                  <li>{fmt(p.max_messages)} messages / mois</li>
                  <li>{fmt(p.max_customers)} clients</li>
                </ul>
                <div className="flex gap-2 pt-3 border-t border-gray-100">
                  <button onClick={() => setEditing({ key, plan: p })}
                    className="btn-secondary flex-1 flex items-center justify-center gap-1 text-xs">
                    <Edit2 size={12} /> Modifier
                  </button>
                  {!SYSTEM_PLANS.includes(key) && (
                    <button onClick={() => handleDelete(key)}
                      className="text-red-500 hover:bg-red-50 px-3 py-1.5 rounded-lg border border-red-100 text-xs">
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
