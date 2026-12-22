import { Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const ALL = "all";

/** Единая строка поиска и фильтра над списками панели и кабинета. */
export function ListFilters({ label, placeholder, query, onQuery, select, shown, total, onReset }: {
  label: string;
  placeholder: string;
  query: string;
  onQuery: (value: string) => void;
  select?: { label: string; all: string; value: string; options: { value: string; label: string }[]; onChange: (value: string) => void };
  shown: number;
  total: number;
  onReset: () => void;
}) {
  const known = select?.options.some((option) => option.value === select.value);
  return (
    <div className="list-filters-block">
      <div className="list-filters" data-select={select ? "" : undefined}>
        <div className="request-search">
          <Search aria-hidden="true" />
          <Input type="search" aria-label={label} placeholder={placeholder} value={query} onChange={(event) => onQuery(event.target.value)} />
        </div>
        {select ? (
          <Select value={known ? select.value : ALL} onValueChange={(value) => select.onChange(value === ALL ? "" : value)}>
            <SelectTrigger aria-label={select.label}><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{select.all}</SelectItem>
              {select.options.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
            </SelectContent>
          </Select>
        ) : null}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <p role="status">Показано {shown} из {total}</p>
        {query || (select && known) ? <Button variant="link" className="h-auto p-0" onClick={onReset}>Сбросить фильтры</Button> : null}
      </div>
    </div>
  );
}
