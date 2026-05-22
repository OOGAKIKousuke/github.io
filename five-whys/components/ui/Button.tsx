'use client'
import { clsx } from 'clsx'

interface Props extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
}

export function Button({ variant = 'primary', size = 'md', className, children, ...props }: Props) {
  return (
    <button
      className={clsx(
        'inline-flex items-center justify-center font-medium rounded-xl transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed',
        {
          primary: 'bg-warm-500 text-white hover:bg-warm-600 focus:ring-warm-400 shadow-sm',
          secondary: 'bg-warm-100 text-warm-800 hover:bg-warm-200 focus:ring-warm-300',
          ghost: 'text-warm-700 hover:bg-warm-50 focus:ring-warm-200',
          danger: 'bg-problem-500 text-white hover:bg-problem-700 focus:ring-problem-300',
        }[variant],
        { sm: 'px-3 py-1.5 text-sm', md: 'px-4 py-2 text-sm', lg: 'px-6 py-3 text-base' }[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
}
