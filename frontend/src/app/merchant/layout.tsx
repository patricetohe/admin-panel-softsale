import AuthGuard from '@/components/shared/AuthGuard'

export default function MerchantLayout({ children }: { children: React.ReactNode }) {
  return <AuthGuard role="merchant">{children}</AuthGuard>
}
