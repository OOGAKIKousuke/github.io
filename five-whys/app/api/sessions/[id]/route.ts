export const dynamic = 'force-dynamic'
import { NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'
import { nanoid } from 'nanoid'
import { MEMBER_COLORS } from '@/lib/coaching-prompts'

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = createServerClient()
  const { id } = await params

  const [sessionRes, nodesRes, membersRes] = await Promise.all([
    supabase.from('sessions').select('*').eq('id', id).single(),
    supabase.from('why_nodes').select('*').eq('session_id', id).order('depth').order('created_at'),
    supabase.from('members').select('*').eq('session_id', id).order('joined_at'),
  ])

  if (sessionRes.error) return NextResponse.json({ error: sessionRes.error.message }, { status: 404 })

  const nodeIds = (nodesRes.data ?? []).map((n) => n.id)
  const opinionsRes = nodeIds.length > 0
    ? await supabase.from('opinions').select('*').in('node_id', nodeIds)
    : { data: [] }

  const nodes = (nodesRes.data ?? []).map((n) => ({
    ...n,
    opinions: (opinionsRes.data ?? []).filter((o) => o.node_id === n.id),
    reactions: [],
  }))

  return NextResponse.json({ ...sessionRes.data, nodes, members: membersRes.data ?? [] })
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = createServerClient()
  const { name, is_anonymous } = await req.json()
  const { id } = await params

  const members = await supabase.from('members').select('color').eq('session_id', id)
  const usedColors = (members.data ?? []).map((m) => m.color)
  const color = MEMBER_COLORS.find((c) => !usedColors.includes(c)) ?? MEMBER_COLORS[0]

  const memberId = nanoid(10)
  const { error } = await supabase.from('members').insert({
    id: memberId,
    session_id: id,
    name,
    color,
    is_anonymous,
  })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ memberId, color })
}
