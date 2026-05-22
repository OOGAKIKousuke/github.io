'use client'
import { GROUND_RULES } from '@/lib/coaching-prompts'
import { Button } from '@/components/ui/Button'

interface Props {
  onAccept: () => void
}

export function GroundRules({ onAccept }: Props) {
  return (
    <div className="fixed inset-0 bg-warm-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in">
      <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-8">
        <div className="text-center mb-6">
          <div className="text-4xl mb-3">🌱</div>
          <h2 className="text-xl font-bold text-warm-800">セッションを始める前に</h2>
          <p className="text-sm text-warm-600 mt-1">このチームのグラウンドルール</p>
        </div>

        <ul className="space-y-3 mb-8">
          {GROUND_RULES.map((rule, i) => (
            <li key={i} className="flex items-start gap-3">
              <span className="mt-0.5 flex-shrink-0 w-6 h-6 rounded-full bg-strength-100 text-strength-700 text-xs font-bold flex items-center justify-center">
                {i + 1}
              </span>
              <span className="text-warm-800 text-sm leading-relaxed">{rule}</span>
            </li>
          ))}
        </ul>

        <Button onClick={onAccept} className="w-full" size="lg">
          このルールで始める
        </Button>
      </div>
    </div>
  )
}
