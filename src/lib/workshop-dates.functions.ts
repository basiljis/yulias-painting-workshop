import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { defaultPricePerPerson } from "@/lib/workshop-pricing";
import { buildWorkshopTypes } from "@/lib/workshop-types";
import type { Database } from "@/integrations/supabase/types";

function publicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
      headers.set("apikey", key);
      return fetch(input, { ...init, headers });
    } },
  });
}

function moscowToday() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Moscow" }).format(new Date());
}

export const getWorkshopDates = createServerFn({ method: "GET" }).handler(async () => {
  const client = publicClient();
  const today = moscowToday();
  const { data, error } = await client.from("workshop_dates").select("date").eq("is_available", true).gte("date", today).order("date").limit(366);
  if (error) throw new Error("Не удалось получить свободные даты");
  return (data ?? []).map((row) => row.date);
});

async function publishedGroupSessions(id?: string) {
  const client = publicClient();
  let query = client.from("group_sessions")
    .select("id, session_date, second_session_date, theme, description, image_url, image_path, capacity, seats_taken, price_rub")
    .eq("is_published", true).gte("session_date", moscowToday()).order("session_date").order("id").limit(100);
  if (id) query = query.eq("id", id);
  const { data, error } = await query;
  if (error) throw new Error("Не удалось получить даты групп");
  const rows = data ?? [];
  const paths = rows.flatMap((row) => (row.image_path ? [row.image_path] : []));
  const signed = new Map<string, string>();
  if (paths.length) {
    // Картинки закрыты от прямого чтения; ссылки выдаются только для опубликованных групп, найденных выше.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const result = await supabaseAdmin.storage.from("workshop-themes").createSignedUrls(paths, 60 * 60 * 12);
    for (const item of result.data ?? []) if (item.path && item.signedUrl) signed.set(item.path, item.signedUrl);
  }
  return rows.map((row) => ({
    id: row.id,
    date: row.session_date,
    secondDate: row.second_session_date,
    theme: row.theme,
    description: row.description,
    image: (row.image_path ? signed.get(row.image_path) : undefined) ?? row.image_url ?? null,
    capacity: row.capacity,
    price: row.price_rub,
    seatsLeft: Math.max(0, row.capacity - row.seats_taken),
  }));
}

export const getGroupSessions = createServerFn({ method: "GET" }).handler(() => publishedGroupSessions());

export const getGroupSession = createServerFn({ method: "GET" })
  .inputValidator(z.object({ id: z.uuid() }))
  .handler(async ({ data }) => (await publishedGroupSessions(data.id))[0] ?? null);

const defaultSocialLinks = {
  telegram: "https://t.me/Pro_yuliaaa",
  instagram: "https://www.instagram.com/yulia_prosetskaya/",
  whatsapp: "https://wa.me/79091565640",
};

export const getWorkshopSettings = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await publicClient().from("workshop_settings")
    .select("price_per_person_rub, telegram_url, instagram_url, whatsapp_url, directions, schedule_modal_enabled, snow_enabled").maybeSingle();
  if (error) console.error("workshop_settings read failed", error.message);
  return {
    pricePerPerson: data?.price_per_person_rub ?? defaultPricePerPerson,
    directions: data?.directions ?? "",
    scheduleModalEnabled: data?.schedule_modal_enabled ?? true,
    snowEnabled: data?.snow_enabled ?? false,
    socialLinks: {
      telegram: data?.telegram_url ?? defaultSocialLinks.telegram,
      instagram: data?.instagram_url ?? defaultSocialLinks.instagram,
      whatsapp: data?.whatsapp_url ?? defaultSocialLinks.whatsapp,
    },
  };
});

/** Типы мастер-классов для главной страницы; при сбое чтения показываются тексты по умолчанию. */
export const getWorkshopTypes = createServerFn({ method: "GET" }).handler(async () => {
  const client = publicClient();
  const [types, settings] = await Promise.all([
    client.from("workshop_types").select("goal, slug, note, description, details, steps, seo_title, meta_description, h1, capacity_text, max_participants, price_rub, image_path, image_title, image_author, image_year, second_image_path, second_image_title, second_image_author, second_image_year, tags, sort_order").limit(100),
    client.from("workshop_settings").select("price_per_person_rub").maybeSingle(),
  ]);
  if (types.error) console.error("workshop_types read failed", types.error.message);
  const rows = types.data ?? [];
  const paths = rows.flatMap((row) => [row.image_path, row.second_image_path].filter((path): path is string => Boolean(path)));
  const images = new Map<string, string>();
  if (paths.length) {
    // Картинки закрыты от прямого чтения; ссылки выдаются только для картин типов, показанных на сайте.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const result = await supabaseAdmin.storage.from("workshop-themes").createSignedUrls(paths, 60 * 60 * 12);
    for (const item of result.data ?? []) if (item.path && item.signedUrl) images.set(item.path, item.signedUrl);
  }
  return buildWorkshopTypes(rows, settings.data?.price_per_person_rub ?? defaultPricePerPerson, images, Boolean(types.error));
});

export type GroupSession = Awaited<ReturnType<typeof getGroupSessions>>[number];
