'use client'
import { useEffect, useState } from 'react'
import { merchantAPI } from '@/lib/api'
import Sidebar from '@/components/shared/Sidebar'
import { Save, CheckCircle, Phone, Bot, Clock } from 'lucide-react'
import Cookies from 'js-cookie'

export default function SettingsPage() {
  const [settings, setSettings] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const userName = Cookies.get('user_name') || 'Commerçant'
  const set = (k: string, v: any) => setSettings((s: any) => ({ ...s, [k]: v }))

  useEffect(() => {
    merchantAPI.getSettings().then(r => setSettings(r.data)).finally(() => setLoading(false))
  }, [])

  const handleSave = async () => {
    setSaving(true)
    await merchantAPI.updateSettings({
      name: settings.name,
      description: settings.description,
      twilio_account_sid: settings.twilio_account_sid,
      twilio_auth_token: settings.twilio_auth_token,
      twilio_phone_number: settings.twilio_phone_number,
      fedapay_key: settings.fedapay_key,
      agent_personality: settings.agent_personality,
    })
    setSaving(false)
    setSaved(true)
    setTimeout(() => setSaved(false), 3000)
  }

  if (loading) return (
    <div className="flex">
      <Sidebar role="merchant" userName={userName} />
      <main className="ml-64 flex-1 p-8"><div className="animate-pulse space-y-4"><div className="h-8 bg-gray-200 rounded w-48" /><div className="h-64 bg-gray-100 rounded-xl" /></div></main>
    </div>
  )

  return (
    <div className="flex">
      <Sidebar role="merchant" userName={userName} merchantName={settings?.name} />
      <main className="ml-64 flex-1 p-8 max-w-3xl">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">Paramètres de la boutique</h1>
            <p className="text-gray-500 text-sm mt-1">Configuration de votre agent IA et intégrations</p>
          </div>
          <button onClick={handleSave} disabled={saving}
            className="btn-primary flex items-center gap-2">
            {saved ? <><CheckCircle size={15} /> Sauvegardé</> : <><Save size={15} /> {saving ? 'Sauvegarde...' : 'Sauvegarder'}</>}
          </button>
        </div>

        <div className="space-y-6">
          {/* Infos boutique */}
          <div className="card">
            <h2 className="text-base font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <div className="w-6 h-6 rounded bg-green-100 flex items-center justify-center">
                <Phone size={13} className="text-green-600" />
              </div>
              Informations boutique
            </h2>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">Nom de la boutique</label>
                <input type="text" value={settings?.name || ''} onChange={e => set('name', e.target.value)} />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">Description</label>
                <textarea rows={3} value={settings?.description || ''} onChange={e => set('description', e.target.value)}
                  placeholder="Décrivez votre boutique en quelques mots..." className="resize-none" />
              </div>
            </div>
          </div>

          {/* Twilio */}
          <div className="card">
            <h2 className="text-base font-semibold text-gray-900 mb-1 flex items-center gap-2">
              <div className="w-6 h-6 rounded bg-red-100 flex items-center justify-center">
                <Phone size={13} className="text-red-600" />
              </div>
              Twilio — WhatsApp
            </h2>
            <p className="text-xs text-gray-400 mb-4">Connectez votre numéro WhatsApp via Twilio</p>
            <div className="space-y-3">
              {settings?.has_twilio && (
                <div className="bg-green-50 border border-green-200 rounded-lg px-4 py-2.5 flex items-center gap-2">
                  <CheckCircle size={15} className="text-green-500" />
                  <span className="text-sm text-green-700">Twilio connecté</span>
                </div>
              )}
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">Account SID</label>
                <input type="text" value={settings?.twilio_account_sid || ''} onChange={e => set('twilio_account_sid', e.target.value)} placeholder="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">Auth Token</label>
                <input type="password" value={settings?.twilio_auth_token || ''} onChange={e => set('twilio_auth_token', e.target.value)} placeholder="••••••••••••••••••••••••••••••••" />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">Numéro WhatsApp</label>
                <input type="text" value={settings?.twilio_phone_number || ''} onChange={e => set('twilio_phone_number', e.target.value)} placeholder="+14155238886" />
              </div>
            </div>
          </div>

          {/* FedaPay */}
          <div className="card">
            <h2 className="text-base font-semibold text-gray-900 mb-1 flex items-center gap-2">
              <div className="w-6 h-6 rounded bg-blue-100 flex items-center justify-center">
                <span className="text-xs font-bold text-blue-600">F</span>
              </div>
              FedaPay — Paiement
            </h2>
            <p className="text-xs text-gray-400 mb-4">Intégration TMoney et Moov Money via FedaPay</p>
            {settings?.has_fedapay && (
              <div className="bg-green-50 border border-green-200 rounded-lg px-4 py-2.5 flex items-center gap-2 mb-3">
                <CheckCircle size={15} className="text-green-500" />
                <span className="text-sm text-green-700">FedaPay connecté</span>
              </div>
            )}
            <div>
              <label className="text-sm font-medium text-gray-700 block mb-1.5">Clé secrète FedaPay</label>
              <input type="password" value={settings?.fedapay_key || ''} onChange={e => set('fedapay_key', e.target.value)} placeholder="sk_live_..." />
            </div>
          </div>

          {/* Personnalité agent */}
          <div className="card">
            <h2 className="text-base font-semibold text-gray-900 mb-1 flex items-center gap-2">
              <div className="w-6 h-6 rounded bg-purple-100 flex items-center justify-center">
                <Bot size={13} className="text-purple-600" />
              </div>
              Personnalité de l'agent IA
            </h2>
            <p className="text-xs text-gray-400 mb-4">Personnalisez comment votre agent répond aux clients</p>
            <div>
              <label className="text-sm font-medium text-gray-700 block mb-1.5">Instructions supplémentaires</label>
              <textarea rows={4} value={settings?.agent_personality || ''}
                onChange={e => set('agent_personality', e.target.value)}
                placeholder="Ex: Sois toujours très chaleureux. Utilise parfois des expressions locales. Propose des réductions le vendredi..."
                className="resize-none" />
              <p className="text-xs text-gray-400 mt-1.5">Ces instructions seront ajoutées au comportement de base de l'agent.</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
