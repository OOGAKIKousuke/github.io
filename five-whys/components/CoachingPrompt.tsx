'use client'
import { clsx } from 'clsx'
import { SECI_GUIDES } from '@/lib/coaching-prompts'
import type { WhyNode } from '@/types'

interface Props {
  node: WhyNode
}

const SECI_COLORS: Record<string, string> = {
  socialization:    'bg-amber-50 border-amber-200 text-amber-800',
  externalization:  'bg-blue-50 border-blue-200 text-blue-800',
  combination:      'bg-purple-50 border-purple-200 text-purple-800',
  internalization:  'bg-green-50 border-green-200 text-green-800',
}

export function CoachingPrompt({ node }: Props) {
  const guide = SECI_GUIDES[node.depth]

  return (
    <div className="space-y-3 animate-fade-in">
      {/* SECIフェーズバッジ */}
      <div className={clsx('inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold border', SECI_COLORS[node.seci_phase])}>
        <span className="w-1.5 h-1.5 rounded-full bg-current opacity-70" />
        {guide.phase}フェーズ
      </div>

      {/* コーチからのガイダンス */}
      <div className="bg-warm-50 border border-warm-200 rounded-2xl p-4">
        <p className="text-xs font-semibold text-warm-500 mb-1">コーチより</p>
        <p className="text-sm text-warm-800 leading-relaxed">{guide.message}</p>
      </div>

      {/* ノード固有のコーチングプロンプト */}
      <div className={clsx(
        'rounded-2xl p-4 border',
        node.tree_type === 'problem'
          ? 'bg-problem-50 border-problem-200'
          : 'bg-strength-50 border-strength-200'
      )}>
        <p className={clsx('text-xs font-semibold mb-1', node.tree_type === 'problem' ? 'text-problem-500' : 'text-strength-600')}>
          {node.tree_type === 'problem' ? '問いかけ（課題側）' : '問いかけ（強み側）'}
        </p>
        <p className="text-sm leading-relaxed text-warm-800">
          {node.coaching_prompt}
        </p>
      </div>
    </div>
  )
}
