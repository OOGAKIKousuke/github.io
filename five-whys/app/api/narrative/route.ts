export const dynamic = 'force-dynamic'
import { NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createServerClient } from '@/lib/supabase'
import { nanoid } from 'nanoid'
import type { WhyNode, Opinion } from '@/types'

function buildTreeText(nodes: WhyNode[], treeType: 'problem' | 'strength'): string {
  const treeNodes = nodes.filter((n) => n.tree_type === treeType).sort((a, b) => a.depth - b.depth)
  return treeNodes
    .map((n) => {
      const indent = '  '.repeat(n.depth - 1)
      const opinions = n.opinions.map((o: Opinion) => `${indent}    [${o.member_name}] ${o.content}`).join('\n')
      return `${indent}深度${n.depth}: ${n.question || '（問い未設定）'}\n${opinions}`
    })
    .join('\n')
}

export async function POST(req: Request) {
  const supabase = createServerClient()
  const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY! })

  const { session_id, title, strength_question, nodes, members } = await req.json()

  const problemTree = buildTreeText(nodes, 'problem')
  const strengthTree = buildTreeText(nodes, 'strength')
  const memberNames = members.map((m: { name: string }) => m.name).join('、')

  const prompt = `あなたはチームのコーチです。以下の5WHYs探索の結果をもとに、チームに届くナラティブを日本語で書いてください。

## チームメンバー
${memberNames}

## 課題の問い（5WHYsで探索）
${title}

【課題ツリー探索結果】
${problemTree}

## 強みの問い（アプリシエイティブ・インクワイアリー）
${strength_question}

【強みツリー探索結果】
${strengthTree}

## ナラティブの要件
- 課題と強みの両方を統合して語る
- チームの「気づき」と「可能性」にフォーカスする
- 誰かを責めるのではなく、「状況」と「システム」を語る
- 最後に「このチームが持つ、これからの問い」を1文で締めくくる
- 温かく、チームが読んで勇気が出るトーンで
- 400〜600字程度

## 出力形式
タイトル（1行）

本文（3〜4段落）

これからの問い（1文）`

  const message = await anthropic.messages.create({
    model: 'claude-opus-4-7',
    max_tokens: 1024,
    system: 'あなたは組織コーチであり、チームの可能性を引き出す語り手です。アプリシエイティブ・インクワイアリーとナラティブコーチングの視点で、チームの物語を書いてください。',
    messages: [{ role: 'user', content: prompt }],
  })

  const content = message.content[0].type === 'text' ? message.content[0].text : ''

  const narrative = { id: nanoid(10), session_id, content, generated_at: new Date().toISOString() }
  await supabase.from('narratives').insert(narrative)

  return NextResponse.json(narrative)
}
