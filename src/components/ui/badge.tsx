import { cn, getStatusLabel } from '@/lib/utils'

interface BadgeProps {
  status: string
  className?: string
}

function getStatusStyle(status: string): { bg: string; border: string; text: string; dot: string } {
  const map: Record<string, { bg: string; border: string; text: string; dot: string }> = {
    APPROVED: {
      bg:     'bg-[#D8E8DF]',
      border: 'border-[#1B4332]',
      text:   'text-[#1B4332]',
      dot:    'bg-[#1B4332]',
    },
    PENDING: {
      bg:     'bg-[#F7E8C8]',
      border: 'border-[#D4952A]',
      text:   'text-[#784F08]',
      dot:    'bg-[#D4952A]',
    },
    REJECTED: {
      bg:     'bg-[#FADFD9]',
      border: 'border-[#C43127]',
      text:   'text-[#8A1E16]',
      dot:    'bg-[#C43127]',
    },
    CANCELLED: {
      bg:     'bg-[#E4DDD3]',
      border: 'border-[#78716C]',
      text:   'text-[#4A433D]',
      dot:    'bg-[#78716C]',
    },
    BLOCKED: {
      bg:     'bg-[#E4DDD3]',
      border: 'border-[#574E48]',
      text:   'text-[#4A433D]',
      dot:    'bg-[#574E48]',
    },
    IN_USE: {
      bg:     'bg-[#D8E8DF]',
      border: 'border-[#1B4332]',
      text:   'text-[#1B4332]',
      dot:    'bg-[#265943]',
    },
    COMPLETED: {
      bg:     'bg-[#DDE8F0]',
      border: 'border-[#284B63]',
      text:   'text-[#284B63]',
      dot:    'bg-[#284B63]',
    },
    IN_USE: { bg: 'bg-blue-400 text-slate-950', text: 'text-slate-950', dot: 'bg-slate-950' },
    COMPLETED: { bg: 'bg-slate-200 text-slate-800', text: 'text-slate-800', dot: 'bg-slate-600' },
  }
  return (
    map[status] ?? {
      bg:     'bg-[#E6DEC8]',
      border: 'border-[#CFC5B2]',
      text:   'text-[#574E48]',
      dot:    'bg-[#857A73]',
    }
  )
}

export function StatusBadge({ status, className }: BadgeProps) {
  const s = getStatusStyle(status)
  return (
    <span
      className={cn(
        'neo-badge whitespace-nowrap border',
        s.bg, s.border, s.text,
        className
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', s.dot)} />
      <span>{getStatusLabel(status)}</span>
    </span>
  )
}

interface RoleBadgeProps {
  role: string
  className?: string
}

export function RoleBadge({ role, className }: RoleBadgeProps) {
  const map: Record<string, { bg: string; border: string; text: string; label: string }> = {
    mahasiswa:   { bg: 'bg-[#E4DDD3]', border: 'border-[#574E48]', text: 'text-[#4A433D]', label: 'Mahasiswa'   },
    dosen:       { bg: 'bg-[#F7E8C8]', border: 'border-[#D4952A]', text: 'text-[#784F08]', label: 'Dosen'        },
    aslab:       { bg: 'bg-[#D8E8DF]', border: 'border-[#1B4332]', text: 'text-[#1B4332]', label: 'Asisten Lab'  },
    kaprodi:     { bg: 'bg-[#F7E8C8]', border: 'border-[#D4952A]', text: 'text-[#784F08]', label: 'Kaprodi'      },
    pembina_lab: { bg: 'bg-[#D8E8DF]', border: 'border-[#1B4332]', text: 'text-[#1B4332]', label: 'Pembina Lab'  },
    admin:       { bg: 'bg-[#F2DFE3]', border: 'border-[#5C1624]', text: 'text-[#5C1624]', label: 'Admin'        },
  }
  const s = map[role] ?? { bg: 'bg-[#E6DEC8]', border: 'border-[#CFC5B2]', text: 'text-[#574E48]', label: role }

  return (
    <span
      className={cn(
        'neo-badge text-[10px] uppercase tracking-wide border',
        s.bg, s.border, s.text,
        className
      )}
    >
      {s.label}
    </span>
  )
}
