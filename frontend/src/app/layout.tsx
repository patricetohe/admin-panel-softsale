import type { Metadata } from 'next'
import './globals.css'
import { ToastProvider } from '@/components/shared/Toast'

export const metadata: Metadata = {
  title: 'WhatsApp Commerce — Panel',
  description: 'SaaS de vente via WhatsApp pour commerçants africains',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  )
}
