import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: '5WHYs — チームで深める戦略探索',
  description: 'コーチング技術とAIを統合した、チームの思考力を育てる5WHYsツール',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  )
}
