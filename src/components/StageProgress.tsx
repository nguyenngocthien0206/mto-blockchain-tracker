import type { StageStatus } from '../lib/types'

const COLORS: Record<StageStatus, string> = {
  not_started: 'bg-slate-200',
  awaiting_customer: 'bg-orange-400',
  locked: 'bg-emerald-500',
}

/** One segment per stage, coloured by status, with the stage codes under it. */
export function StageProgress({ stages }: { stages: readonly { id: string; code: string; name: string; status: StageStatus }[] }) {
  const locked = stages.filter((s) => s.status === 'locked').length
  return (
    <div>
      <div
        className="flex gap-1"
        role="progressbar"
        aria-label="Tiến độ các giai đoạn"
        aria-valuemin={0}
        aria-valuemax={stages.length}
        aria-valuenow={locked}
      >
        {stages.map((stage) => (
          <div key={stage.id} className={`h-2 flex-1 rounded-full ${COLORS[stage.status]}`} title={`${stage.code} ${stage.name}`} />
        ))}
      </div>
      <div className="mt-1 flex gap-1 text-[11px] text-slate-500">
        {stages.map((stage) => (
          <span key={stage.id} className="flex-1 truncate text-center">
            {stage.code}
          </span>
        ))}
      </div>
    </div>
  )
}
