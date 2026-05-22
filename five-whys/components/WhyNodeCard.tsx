'use client'
import { Handle, Position } from '@xyflow/react'
import { clsx } from 'clsx'
import type { WhyNodeData } from '@/types'

export function WhyNodeCard({ data }: { data: WhyNodeData }) {
  const { node, isActive, onSelect } = data
  const isStrength = node.tree_type === 'strength'

  return (
    <>
      <Handle type="target" position={Position.Top} className="!bg-transparent !border-0 !w-0 !h-0" />

      <button
        onClick={() => onSelect(node.id)}
        className={clsx(
          'w-52 rounded-2xl border-2 p-3 text-left transition-all duration-200 shadow-sm hover:shadow-md hover:-translate-y-0.5',
          isActive && 'ring-2 ring-offset-2',
          isStrength
            ? [
                'bg-strength-50 border-strength-300',
                isActive && 'ring-strength-400',
              ]
            : [
                'bg-problem-50 border-problem-300',
                isActive && 'ring-problem-400',
              ]
        )}
      >
        {/* 深度バッジ */}
        <div className="flex items-center justify-between mb-2">
          <span className={clsx(
            'text-xs font-bold px-2 py-0.5 rounded-full',
            isStrength ? 'bg-strength-100 text-strength-700' : 'bg-problem-100 text-problem-700'
          )}>
            WHY {node.depth}
          </span>
          {node.opinions.length > 0 && (
            <span className="text-xs text-warm-400">{node.opinions.length}件の声</span>
          )}
        </div>

        {/* 問い */}
        <p className={clsx(
          'text-xs font-medium leading-relaxed',
          node.question ? 'text-warm-800' : 'text-warm-300 italic'
        )}>
          {node.question || '問いを設定してください'}
        </p>

        {/* 声のプレビュー */}
        {node.opinions.length > 0 && (
          <div className="mt-2 flex gap-1">
            {node.opinions.slice(0, 4).map((o) => (
              <span
                key={o.id}
                title={o.member_name}
                className="w-5 h-5 rounded-full border-2 border-white flex-shrink-0"
                style={{ backgroundColor: o.member_color }}
              />
            ))}
            {node.opinions.length > 4 && (
              <span className="text-xs text-warm-400 self-center">+{node.opinions.length - 4}</span>
            )}
          </div>
        )}

        {/* 収束ポイントマーク */}
        {node.is_convergence_point && (
          <div className="mt-2 text-xs text-amber-600 font-semibold">⚡ 収束ポイント</div>
        )}
      </button>

      {node.depth < 5 && (
        <Handle type="source" position={Position.Bottom} className="!bg-transparent !border-0 !w-0 !h-0" />
      )}
    </>
  )
}
