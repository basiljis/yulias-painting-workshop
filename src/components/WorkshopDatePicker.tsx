import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { getWorkshopDates } from "@/lib/workshop-dates.functions";

export function WorkshopDatePicker({ value, sessionDays, onChange }: { value: string; sessionDays: number; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  const getDates = useServerFn(getWorkshopDates);
  const dates = useQuery({ queryKey: ["workshop-dates"], queryFn: () => getDates(), staleTime: 0 });
  const selected = value ? new Date(`${value}T12:00:00`) : undefined;
  const first = dates.data?.[0];
  const initialMonth = selected ?? (first ? new Date(`${first}T12:00:00`) : undefined);
  return <fieldset className="form-section">
    <legend>{sessionDays === 1 ? "Дата занятия" : "Дата первой встречи"}</legend>
    <p className="upload-hint">{dates.data?.length ? "Юлия открыла свободные даты: выберите подходящую или согласуйте время лично." : "Даты согласуем с Юлией лично — календарь не нужен."} {sessionDays === 2 ? "Вторую встречу согласуем отдельно." : ""}</p>
    {dates.data?.length ? <Popover open={open} onOpenChange={(next) => { setOpen(next); if (next) void dates.refetch(); }}>
      <PopoverTrigger asChild><button type="button" className="outline-action" disabled={dates.isPending || dates.isError || !dates.data?.length}>
        {selected ? format(selected, "d MMMM yyyy", { locale: ru }) : "Выбрать свободную дату"}
      </button></PopoverTrigger>
      <PopoverContent className="workshop-calendar-popover w-auto p-0 pointer-events-auto" align="start">
        <Calendar mode="single" locale={ru} selected={selected} {...(initialMonth ? { defaultMonth: initialMonth } : {})}
          disabled={(date) => !dates.data?.includes(format(date, "yyyy-MM-dd"))}
          onSelect={(date) => { if (date) { onChange(format(date, "yyyy-MM-dd")); setOpen(false); } }}
          className="pointer-events-auto" />
      </PopoverContent>
    </Popover> : null}
    {value ? <button type="button" className="secondary-action" onClick={() => onChange("")}>Согласовать даты с Юлией</button> : null}
    {dates.isPending ? <p role="status">Проверяем свободные даты…</p> : null}
    {dates.isError ? <p role="alert">Не удалось загрузить даты. <button type="button" onClick={() => void dates.refetch()}>Повторить</button></p> : null}
  </fieldset>;
}