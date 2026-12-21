import { createFileRoute, notFound } from "@tanstack/react-router";

import { NotFoundPage, notFoundHead } from "@/components/NotFoundPage";

/** Любой неизвестный адрес: ответ 404 с собственным заголовком и noindex. */
export const Route = createFileRoute("/$")({
  staticData: { sitemap: false },
  loader: () => { throw notFound(); },
  head: () => notFoundHead(),
  notFoundComponent: NotFoundPage,
  component: NotFoundPage,
});
