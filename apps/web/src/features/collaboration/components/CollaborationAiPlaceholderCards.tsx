import { MessageSquareQuote, Sparkles, WandSparkles } from "lucide-react"

import { Button } from "@workspace/ui/components/button"

import { StatusBadge } from "@/components/shared/StatusBadge"

const cards = [
  {
    title: "خلاصه دستیار CRM",
    description: "خلاصه‌ای از گفتگو و تصمیم‌های مهم این کانال",
    icon: Sparkles,
  },
  {
    title: "پاسخ پیشنهادی",
    description: "پیشنهاد پاسخ برای پرسش‌های باز کانال",
    icon: WandSparkles,
  },
] as const

export function CollaborationAiPlaceholderCards({
  className,
}: {
  className?: string
}) {
  return (
    <div
      role="group"
      aria-label="دستیار CRM"
      className={`grid min-w-0 gap-3 ${className ?? ""}`}
    >
      {cards.map((card) => {
        const Icon = card.icon
        return (
          <Button
            key={card.title}
            type="button"
            variant="outline"
            disabled
            className="h-auto min-h-20 w-full flex-col items-stretch justify-start gap-2 rounded-2xl border-[var(--app-divider)] bg-[var(--app-surface)] p-3 text-start opacity-90"
          >
            <span className="flex w-full items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-xs font-bold text-[var(--app-heading)]">
                <span className="grid size-7 place-items-center rounded-lg bg-[var(--app-primary-soft)] text-[var(--app-primary)]">
                  <Icon className="size-3.5" aria-hidden="true" />
                </span>
                {card.title}
              </span>
              <StatusBadge size="xs" tone="neutral" dot={false}>
                به‌زودی
              </StatusBadge>
            </span>
            <span className="flex items-center gap-1.5 text-[10px] leading-5 font-normal text-[var(--app-text-secondary)]">
              <MessageSquareQuote className="size-3 shrink-0" aria-hidden="true" />
              {card.description}
            </span>
          </Button>
        )
      })}
    </div>
  )
}
