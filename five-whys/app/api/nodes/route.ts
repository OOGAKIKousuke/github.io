export const dynamic = 'force-dynamic'
import { NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'
import { nanoid } from 'nanoid'
import { COACHING_PROMPTS } from '@/lib/coaching-prompts'
import type { TreeType, SeciPhase } from '@/types'

function seciPhaseForDepth(depth: number): SeciPhase {
  if (depth <= 1) return 'socialization'
  if (depth <= 3) return 'externalization'
  if (depth === 4) return 'combination'
  return 'internalization'
}

export async function POST(req: Request) {
  const supabase = createServerClient()
  const { session_id, parent_id, question, depth, tree_type } = await req.json() as {
    session_id: string
    parent_id: string
    question: string
    depth: number
    tree_type: TreeType
  }

  const newDepth = Math.min(depth + 1, 5)
  const node = {
    id: nanoid(10),
    session_id,
    parent_id,
    question,
    depth: newDepth,
    tree_type,
    seci_phase: seciPhaseForDepth(newDepth),
    coaching_prompt: COACHING_PROMPTS[tree_type][newDepth],
  }

  const { error } = await supabase.from('why_nodes').insert(node)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ ...node, opinions: [], reactions: [] })
}

export async function PATCH(req: Request) {
  const supabase = createServerClient()
  const { id, question, is_convergence_point } = await req.json()
  const { error } = await supabase
    .from('why_nodes')
    .update({ question, is_convergence_point })
    .eq('id', id)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}

export async function PUT(req: Request) {
  const supabase = createServerClient()
  const { node_id, member_id, member_name, member_color, content } = await req.json()

  const opinion = {
    id: nanoid(10),
    node_id,
    member_id,
    member_name,
    member_color,
    content,
  }

  const { error } = await supabase.from('opinions').insert(opinion)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(opinion)
}
