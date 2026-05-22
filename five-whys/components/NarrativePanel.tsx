'use client'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import type { Narrative, Session, Member } from '@/types'

interface Props {
  session: Session
  currentMember: Member
  narrative: Narrative | null
  isGenerating: boolean
  onGenerate: () => Promise<void>
  onClose: () => void
}

export function NarrativePanel({ session, narrative, isGenerating, onGenerate, onClose }: Props) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    if (!narrative) return
    await navigator.clipboard.writeText(narrative.content)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const hasEnoughData = session.nodes.some((n) => n.opinions.length > 0)

  return (
    <div className="fixed inset-0 z-40 bg-warm-900/50 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in" onClick={onClose}>
      <div
        className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ヘッダー */}
        <div className="bg-gradient-to-br from-warm-500 to-warm-600 p-6 rounded-t-3xl text-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-warm-200 text-xs mb-1">内面化フェーズ — ナラティブ生成</p>
              <h2 className="text-xl font-bold">チームの物語</h2>
            </div>
            <button onClick={onClose} className="text-warm-200 hover:text-white text-2xl leading-none">×</button>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {!narrative ? (
            <div className="text-center py-8">
              <div className="text-5xl mb-4">{isGenerating ? '✨' : '📖'}</div>
              <h3 className="font-semibold text-warm-800 mb-2">
                {isGenerating ? 'ナラティブを紡いでいます…' : 'チームの物語を生成しましょう'}
              </h3>
              <p className="text-sm text-warm-500 mb-6 leading-relaxed max-w-sm mx-auto">
                {isGenerating
                  ? 'AIコーチが課題と強みを統合し、チームに届く物語を書いています'
                  : '探索の結果をもとに、AIコーチがチームの物語を紡ぎます。課題と強みを統合したナラティブが生成されます。'}
              </p>
              {!isGenerating && (
                <Button
                  onClick={onGenerate}
                  disabled={!hasEnoughData}
                  size="lg"
                >
                  {hasEnoughData ? 'ナラティブを生成する' : '意見を追加してから生成してください'}
                </Button>
              )}
              {isGenerating && (
                <div className="flex justify-center gap-1">
                  {[0, 1, 2].map((i) => (
                    <span
                      key={i}
                      className="w-2 h-2 rounded-full bg-warm-400 animate-pulse_soft"
                      style={{ animationDelay: `${i * 0.2}s` }}
                    />
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {/* ナラティブ本文 */}
              <div className="bg-warm-50 rounded-2xl p-5 border border-warm-200">
                <div className="prose prose-sm text-warm-800 whitespace-pre-wrap leading-relaxed">
                  {narrative.content}
                </div>
              </div>

              {/* アクション */}
              <div className="flex gap-3">
                <Button onClick={handleCopy} variant="secondary" className="flex-1">
                  {copied ? 'コピーしました！' : 'テキストをコピー'}
                </Button>
                <Button onClick={onGenerate} variant="ghost" disabled={isGenerating}>
                  再生成
                </Button>
              </div>

              {/* 生成日時 */}
              <p className="text-xs text-warm-400 text-center">
                {new Date(narrative.generated_at).toLocaleString('ja-JP')} 生成
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
