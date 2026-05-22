export const dynamic = 'force-dynamic'
import { NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'
import { nanoid } from 'nanoid'
import { COACHING_PROMPTS, MEMBER_COLORS } from '@/lib/coaching-prompts'
import type { SeciPhase } from '@/types'

function seciPhaseForDepth(depth: number): SeciPhase {
  if (depth <= 1) return 'socialization'
  if (depth <= 3) return 'externalization'
  if (depth === 4) return 'combination'
  return 'internalization'
}

export async function POST(req: Request) {
  const supabase = createServerClient()
  const { title, strength_question, creator_name, is_anonymous } = await req.json()

  const sessionId = nanoid(10)
  const memberId = nanoid(10)
  const color = MEMBER_COLORS[0]

  const { error: sessionError } = await supabase.from('sessions').insert({
    id: sessionId,
    title,
    strength_question,
    created_by: memberId,
    phase: 'socialization',
  })
  if (sessionError) return NextResponse.json({ error: sessionError.message }, { status: 500 })

  const { error: memberError } = await supabase.from('members').insert({
    id: memberId,
    session_id: sessionId,
    name: creator_name,
    color,
    is_anonymous,
  })
  if (memberError) return NextResponse.json({ error: memberError.message }, { status: 500 })

  const rootNodes = (['problem', 'strength'] as const).map((tree_type) => ({
    id: nanoid(10),
    session_id: sessionId,
    parent_id: null,
    question: tree_type === 'problem' ? title : strength_question,
    depth: 1,
    tree_type,
    seci_phase: seciPhaseForDepth(1),
    coaching_prompt: COACHING_PROMPTS[tree_type][1],
  }))

  const { error: nodeError } = await supabase.from('why_nodes').insert(rootNodes)
  if (nodeError) return NextResponse.json({ error: nodeError.message }, { status: 500 })

  return NextResponse.json({ sessionId, memberId, color })
}
