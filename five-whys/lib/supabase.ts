import { createClient } from '@supabase/supabase-js'

// クライアントサイド用（NEXT_PUBLIC_プレフィックスで公開）
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'https://placeholder.supabase.co',
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? 'placeholder',
  { realtime: { params: { eventsPerSecond: 10 } } }
)

// サーバーサイドAPIルート用（実行時に呼び出す）
export function createServerClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}
