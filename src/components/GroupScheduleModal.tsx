import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, CalendarDays } from "lucide-react";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatGroupDates, groupAvailabilityLabel } from "@/lib/group-dates";
import { formatWorkshopPrice } from "@/lib/workshop-pricing";
import type { GroupSession } from "@/lib/workshop-dates.functions";

export function GroupScheduleModal({ enabled, sessions, slug }: { enabled: boolean; sessions: GroupSession[]; slug: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(enabled && sessions.length > 0), [enabled, sessions.length]);
  if (!enabled || !sessions.some((session) => session.bookingOpen)) return null;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-xl overflow-y-auto border-border bg-card p-6 sm:p-8" data-testid="schedule-modal">
        <DialogHeader className="text-left">
          <p className="section-kicker">Запись в группу открыта</p>
          <DialogTitle className="font-display text-3xl font-normal sm:text-4xl">Ближайшие мастер-классы</DialogTitle>
          <DialogDescription className="leading-relaxed">Выберите тему и день. Небольшая группа, материалы включены.</DialogDescription>
        </DialogHeader>
        <ul className="mt-5 grid gap-4">
          {sessions.filter((session) => session.bookingOpen).slice(0, 3).map((session) => (
            <li key={session.id} className="border-t border-border pt-4">
              <p className="flex items-start gap-2 text-sm text-primary"><CalendarDays className="mt-0.5 size-4 shrink-0" aria-hidden="true" />{formatGroupDates(session.date, session.secondDate)}</p>
              <h3 className="mt-1 font-display text-2xl">{session.theme}</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {formatWorkshopPrice(session.price)} за участника · {groupAvailabilityLabel(session).toLocaleLowerCase("ru-RU")}
              </p>
              <Link to="/groups/$sessionId" params={{ sessionId: session.id }} className="secondary-action"
                aria-label={`Подробнее: ${session.theme}`} onClick={() => setOpen(false)}>Подробнее →</Link>
            </li>
          ))}
        </ul>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/workshops/$slug" params={{ slug }} hash="request" className="primary-action" data-track="cta_click" data-track-place="schedule_modal" onClick={() => setOpen(false)}>
            Зарегистрироваться<ArrowRight aria-hidden="true" />
          </Link>
          <Link to="/groups" className="outline-action" onClick={() => setOpen(false)}>
            Все даты и темы
          </Link>
        </div>
      </DialogContent>
    </Dialog>
  );
}
