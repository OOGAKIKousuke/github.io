'use client'
import { useEffect, useState, useRef } from 'react'
import { useParams } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { useSessionStore } from '@/lib/store'
import { WhyWorkspace } from '@/components/WhyWorkspace'
import { GroundRules } from '@/components/GroundRules'
import type { Session, Member } from '@/types'

export default function SessionPage() {
  const { id } = useParams<{ id: string }>()
  const { setSession, setCurrentMember, upsertNode, addMember } = useSessionStore()
  const [loading, setLoading] = useState(true)
  const [showRules, setShowRules] = useState(false)
  const [rulesAccepted, setRulesAccepted] = useState(false)
  const [inviteCopied, setInviteCopied] = useState(false)
  const realtimeRef = useRef<ReturnType<typeof supabase.channel> | null>(null)

  useEffect(() => {
    const alreadyAccepted = sessionStorage.getItem(`rules_accepted_${id}`)
    if (!alreadyAccepted) setShowRules(true)
    else setRulesAccepted(true)
  }, [id])

  useEffect(() => {
    const load = async () => {
      const res = await fetch(`/api/sessions/${id}`)
      const data: Session = await res.json()
      setSession(data)

      // ローカルストレージからメンバー情報を復元
      const stored = localStorage.getItem(`member_${id}`)
      if (stored) {
        const { memberId, name, color, is_anonymous } = JSON.parse(stored)
        const member = data.members.find((m: Member) => m.id === memberId)
        setCurrentMember(member ?? {
          id: memberId, session_id: id, name, color,
          is_anonymous, joined_at: new Date().toISOString(),
        })
      }

      setLoading(false)
    }
    load()
  }, [id, setSession, setCurrentMember])

  // Supabase Realtime購読
  useEffect(() => {
    if (loading) return

    const channel = supabase
      .channel(`session:${id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'why_nodes', filter: `session_id=eq.${id}` },
        (payload) => upsertNode({ ...(payload.new as any), opinions: [], reactions: [] })
      )
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'why_nodes', filter: `session_id=eq.${id}` },
        (payload) => upsertNode(payload.new as any)
      )
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'opinions' },
        async (payload) => {
          const opinion = payload.new as any
          const { session } = useSessionStore.getState()
          const node = session?.nodes.find((n) => n.id === opinion.node_id)
          if (node) upsertNode({ ...node, opinions: [...node.opinions, opinion] })
        }
      )
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'members', filter: `session_id=eq.${id}` },
        (payload) => addMember(payload.new as Member)
      )
      .subscribe()

    realtimeRef.current = channel
    return () => { supabase.removeChannel(channel) }
  }, [loading, id, upsertNode, addMember])

  const handleAcceptRules = () => {
    sessionStorage.setItem(`rules_accepted_${id}`, '1')
    setShowRules(false)
    setRulesAccepted(true)
  }

  const handleCopyInvite = async () => {
    await navigator.clipboard.writeText(id)
    setInviteCopied(true)
    setTimeout(() => setInviteCopied(false), 2000)
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="text-4xl mb-3 animate-pulse_soft">🌱</div>
          <p className="text-warm-500 text-sm">セッションを読み込み中…</p>
        </div>
      </div>
    )
  }

  return (
    <div className="w-screen h-screen flex flex-col overflow-hidden">
      {/* グラウンドルールモーダル */}
      {showRules && <GroundRules onAccept={handleAcceptRules} />}

      {/* ヘッダー */}
      <header className="flex-shrink-0 bg-white border-b border-warm-100 px-4 py-2.5 flex items-center justify-between shadow-sm z-20">
        <div className="flex items-center gap-2">
          <span className="text-lg">🌳</span>
          <span className="font-bold text-warm-800 text-sm">5WHYs</span>
        </div>
        <button
          onClick={handleCopyInvite}
          className="text-xs text-warm-500 hover:text-warm-700 border border-warm-200 rounded-lg px-3 py-1.5 bg-warm-50 hover:bg-warm-100 transition-colors"
        >
          {inviteCopied ? 'コピーしました！' : `招待ID: ${id}`}
        </button>
      </header>

      {/* ワークスペース */}
      <div className="flex-1 overflow-hidden">
        {rulesAccepted && <WhyWorkspace />}
      </div>
    </div>
  )
}
