'use client'
import { useState } from 'react'
import { clsx } from 'clsx'
import { Button } from '@/components/ui/Button'
import { CoachingPrompt } from '@/components/CoachingPrompt'
import type { WhyNode, Member } from '@/types'

interface Props {
  node: WhyNode
  currentMember: Member
  onAddOpinion: (content: string) => Promise<void>
  onAddChild: (question: string) => Promise<void>
  onClose: () => void
}

export function OpinionPanel({ node, currentMember, onAddOpinion, onAddChild, onClose }: Props) {
  const [opinion, setOpinion] = useState('')
  const [childQuestion, setChildQuestion] = useState('')
  const [tab, setTab] = useState<'opinion' | 'deepen'>('opinion')
  const [saving, setSaving] = useState(false)

  const handleAddOpinion = async () => {
    if (!opinion.trim()) return
    setSaving(true)
    await onAddOpinion(opinion.trim())
    setOpinion('')
    setSaving(false)
  }

  const handleAddChild = async () => {
    if (!childQuestion.trim()) return
    setSaving(true)
    await onAddChild(childQuestion.trim())
    setChildQuestion('')
    setSaving(false)
  }

  const isMaxDepth = node.depth >= 5

  return (
    <div className="fixed inset-0 flex items-end sm:items-center justify-center z-40 p-4 bg-warm-900/40 backdrop-blur-sm animate-fade-in" onClick={onClose}>
      <div
        className="bg-white rounded-3xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ヘッダー */}
        <div className={clsx(
          'p-6 rounded-t-3xl',
          node.tree_type === 'problem' ? 'bg-problem-50' : 'bg-strength-50'
        )}>
          <div className="flex items-center justify-between mb-2">
            <span className={clsx(
              'text-xs font-bold px-2 py-0.5 rounded-full',
              node.tree_type === 'problem' ? 'bg-problem-100 text-problem-700' : 'bg-strength-100 text-strength-700'
            )}>
              {node.tree_type === 'problem' ? '課題ツリー' : '強みツリー'} 深度{node.depth}
            </span>
            <button onClick={onClose} className="text-warm-400 hover:text-warm-600 text-xl leading-none">×</button>
          </div>
          <p className="font-semibold text-warm-800 text-sm leading-relaxed">
            {node.question || 'このノードに問いを設定してください'}
          </p>
        </div>

        <div className="p-6 space-y-5">
          {/* コーチングプロンプト */}
          <CoachingPrompt node={node} />

          {/* タブ */}
          <div className="flex gap-1 bg-warm-100 p-1 rounded-xl">
            {(['opinion', 'deepen'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={clsx(
                  'flex-1 py-2 text-sm font-medium rounded-lg transition-all',
                  tab === t ? 'bg-white text-warm-800 shadow-sm' : 'text-warm-500'
                )}
              >
                {t === 'opinion' ? '意見を追加' : isMaxDepth ? '深度5 最深層' : '「なぜ？」を深める'}
              </button>
            ))}
          </div>

          {tab === 'opinion' ? (
            <div className="space-y-3">
              {/* 既存の意見 */}
              {node.opinions.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-warm-500">チームの声</p>
                  {node.opinions.map((o) => (
                    <div key={o.id} className="flex items-start gap-2.5 p-3 bg-warm-50 rounded-xl">
                      <span
                        className="flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-white text-xs font-bold"
                        style={{ backgroundColor: o.member_color }}
                      >
                        {o.member_name.charAt(0)}
                      </span>
                      <div>
                        <p className="text-xs font-medium text-warm-500 mb-0.5">{o.member_name}</p>
                        <p className="text-sm text-warm-800 leading-relaxed">{o.content}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* 入力 */}
              <div>
                <p className="text-xs font-semibold text-warm-500 mb-2">あなたの声を追加</p>
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className="w-5 h-5 rounded-full flex-shrink-0"
                    style={{ backgroundColor: currentMember.color }}
                  />
                  <span className="text-xs text-warm-600">
                    {currentMember.is_anonymous ? '匿名' : currentMember.name}
                  </span>
                </div>
                <textarea
                  value={opinion}
                  onChange={(e) => setOpinion(e.target.value)}
                  placeholder="感じたこと、気づいたこと、経験を自由に…"
                  className="w-full border border-warm-200 rounded-xl p-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-warm-300 bg-warm-50 text-warm-800 placeholder-warm-300"
                  rows={3}
                />
                <Button
                  onClick={handleAddOpinion}
                  disabled={!opinion.trim() || saving}
                  className="w-full mt-2"
                >
                  {saving ? '送信中…' : '声を届ける'}
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {isMaxDepth ? (
                <div className="text-center py-6">
                  <div className="text-3xl mb-2">🌿</div>
                  <p className="text-sm text-warm-600">深度5に到達しました。</p>
                  <p className="text-sm text-warm-600">ナラティブ生成に進みましょう。</p>
                </div>
              ) : (
                <>
                  <p className="text-xs font-semibold text-warm-500">次の「なぜ？」を設定</p>
                  <p className="text-xs text-warm-400">チームで合意した問いを入力してください</p>
                  <input
                    value={childQuestion}
                    onChange={(e) => setChildQuestion(e.target.value)}
                    placeholder={node.tree_type === 'problem' ? 'なぜ〜なのか？' : 'なぜ〜できているのか？'}
                    className="w-full border border-warm-200 rounded-xl p-3 text-sm focus:outline-none focus:ring-2 focus:ring-warm-300 bg-warm-50 text-warm-800 placeholder-warm-300"
                  />
                  <Button
                    onClick={handleAddChild}
                    disabled={!childQuestion.trim() || saving}
                    className="w-full"
                  >
                    {saving ? '追加中…' : '深度 {0} の問いを追加'.replace('{0}', String(node.depth + 1))}
                  </Button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
