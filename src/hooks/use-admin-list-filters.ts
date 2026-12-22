import { getRouteApi } from "@tanstack/react-router";

const route = getRouteApi("/_authenticated/admin");

/** Поиск (q) и фильтр (f) открытого списка панели хранятся в адресе: их можно сохранить в закладке и вернуть кнопкой «Назад». */
export function useAdminListFilters() {
  const search = route.useSearch();
  const navigate = route.useNavigate();
  function set(key: "q" | "f", value: string) {
    void navigate({
      to: ".", replace: true, resetScroll: false,
      search: (prev) => {
        const next = { ...prev };
        if (value) next[key] = value; else delete next[key];
        return next;
      },
    });
  }
  function reset() {
    void navigate({
      to: ".", replace: true, resetScroll: false,
      search: (prev) => {
        const next = { ...prev };
        delete next.q;
        delete next.f;
        return next;
      },
    });
  }
  return { q: search.q ?? "", f: search.f ?? "", set, reset };
}
