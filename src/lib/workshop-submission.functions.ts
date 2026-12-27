import { createServerFn } from "@tanstack/react-start";
import { workshopDateProblem, workshopDurationLabel } from "@/lib/workshop-duration";

import { groupGoal, isSimplifiedGoal, laterDetails, workshopSubmissionSchema } from "@/lib/workshop-schema";
import { defaultPricePerPerson, estimateWorkshopPrice } from "@/lib/workshop-pricing";
import { paintingSizeLabel } from "@/lib/painting-size";
import { typePrice, participantLimitProblem } from "@/lib/workshop-types";
import { getCallerId } from "@/lib/workshop-caller.server";
import { bookingAccountSchema, findRepeatBooking, identityRequiredMessage, repeatBookingMessage } from "@/lib/booking-account";

const MAX_FILES = 3;
const MAX_FILE_SIZE = 8 * 1024 * 1024;
const allowedTypes: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function textValue(data: FormData, key: string) {
  const value = data.get(key);
  return typeof value === "string" ? value : "";
}

export const submitWorkshopRequest = createServerFn({ method: "POST" })
  .inputValidator((data: FormData) => {
    if (!(data instanceof FormData)) throw new Error("Expected form data");
    const references = data.getAll("references");
    const interior = data.getAll("interior");
    if (references.length > MAX_FILES || interior.length > MAX_FILES ||
        [...references, ...interior].some((file) => !(file instanceof File) || file.size === 0 || file.size > MAX_FILE_SIZE || !Object.hasOwn(allowedTypes, file.type))) {
      throw new Error("Добавьте до трёх изображений каждого типа, до 8 МБ каждое.");
    }
    const parsed = workshopSubmissionSchema.safeParse({
      name: textValue(data, "name"),
      contact: textValue(data, "contact"),
      goal: textValue(data, "goal"),
      direction: textValue(data, "direction"),
      genre: textValue(data, "genre"),
      participants: textValue(data, "participants"),
      participantCount: textValue(data, "participantCount"),
      materials: textValue(data, "materials"),
      sessionDays: textValue(data, "sessionDays") || "2",
      paintingSize: textValue(data, "paintingSize") || "standard",
      bookingDate: textValue(data, "bookingDate"),
      groupSessionId: textValue(data, "groupSessionId"),
      interiorPhotoCount: interior.length,
      referenceType: textValue(data, "referenceType"),
      artworkTitle: textValue(data, "artworkTitle"),
      comment: textValue(data, "comment"),
      consent: textValue(data, "consent") === "true",
      trap: textValue(data, "trap"),
    });

    if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Проверьте поля заявки");
    const accountEmail = textValue(data, "accountEmail");
    const account = accountEmail
      ? bookingAccountSchema.safeParse({ email: accountEmail, password: textValue(data, "accountPassword") }) : null;
    if (account && !account.success) throw new Error(account.error.issues[0]?.message ?? "Проверьте почту и пароль");
    return {
      submission: parsed.data, files: references as File[], interiorFiles: interior as File[],
      account: account?.data ?? null, confirmRepeat: textValue(data, "confirmRepeat") === "true",
    };
  })
  .handler(async ({ data }) => {
    const submission = isSimplifiedGoal(data.submission.goal)
      ? { ...data.submission, ...laterDetails, referenceType: "custom" as const, artworkTitle: "", interiorPhotoCount: 0 }
      : data.submission;
    const isGroup = submission.goal === groupGoal;
    const files = isGroup || isSimplifiedGoal(submission.goal) ? [] : data.files;
    const interiorFiles = isGroup || isSimplifiedGoal(submission.goal) ? [] : data.interiorFiles;
    const id = crypto.randomUUID();
    let userId = await getCallerId();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (!isGroup && submission.bookingDate) {
      const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Moscow" }).format(new Date());
      const { data: date, error: dateError } = await supabaseAdmin.from("workshop_dates")
        .select("date").eq("date", submission.bookingDate).eq("is_available", true).gte("date", today).maybeSingle();
      if (dateError) return { ok: false as const, kind: "booking" as const, message: "Не удалось проверить дату. Попробуйте ещё раз." };
      const problem = workshopDateProblem(submission.bookingDate, date ? [date.date] : []);
      if (problem) return { ok: false as const, kind: "booking" as const, message: problem };
    }
    let pricePerPerson = defaultPricePerPerson;
    if (isGroup) {
      const { data: session } = await supabaseAdmin.from("group_sessions")
        .select("price_rub").eq("id", submission.groupSessionId).maybeSingle();
      if (!session) return { ok: false as const, kind: "booking" as const, message: "Эта группа больше недоступна. Выберите другую дату." };
      pricePerPerson = session.price_rub;
    } else {
      const { data: settings } = await supabaseAdmin.from("workshop_settings")
        .select("price_per_person_rub").maybeSingle();
      if (settings) pricePerPerson = settings.price_per_person_rub;
      const { data: type } = await supabaseAdmin.from("workshop_types")
        .select("price_rub, is_published, max_participants").eq("goal", submission.goal).maybeSingle();
      if (!type?.is_published) return { ok: false as const, kind: "other" as const, message: "Этот мастер-класс больше недоступен. Выберите другой вариант." };
      const limitProblem = participantLimitProblem(submission.participantCount, type.max_participants);
      if (limitProblem) return { ok: false as const, kind: "other" as const, message: limitProblem };
      pricePerPerson = typePrice(type.price_rub, pricePerPerson);
    }
    const estimatedPrice = estimateWorkshopPrice(submission.goal, submission.participantCount, pricePerPerson, submission.paintingSize);
    const { settleWithin } = await import("@/lib/timeweb-mail.server");

    // Заявка всегда привязана к кабинету: так участник видит статус и получает ссылку на оплату.
    let confirmationMail: Promise<void> | null = null;
    if (!userId && !submission.trap) {
      if (!data.account) return { ok: false as const, kind: "account" as const, message: identityRequiredMessage };
      const { createBookingAccount, sendBookingConfirmation } = await import("@/lib/booking-account.server");
      const account = await createBookingAccount(submission.name, data.account.email, data.account.password);
      if (!account.ok) return { ok: false as const, kind: "account" as const, message: account.message };
      userId = account.userId;
      confirmationMail = sendBookingConfirmation(data.account.email, account.token).catch((error: unknown) => {
        console.error(`[booking account] confirmation failed: ${error instanceof Error ? error.message : "unknown error"}`);
      });
    }

    if (userId && !data.confirmRepeat) {
      const { data: mine } = await supabaseAdmin.from("workshop_requests")
        .select("group_session_id, booking_date, status, participant_count").eq("user_id", userId).neq("status", "cancelled").limit(200);
      const repeat = findRepeatBooking(mine ?? [], { groupSessionId: isGroup ? submission.groupSessionId : "", bookingDate: isGroup ? "" : submission.bookingDate });
      if (repeat) {
        if (confirmationMail) await settleWithin(confirmationMail);
        return { ok: false as const, kind: repeat.kind === "group" ? "repeat-group" as const : "repeat-date" as const, message: repeatBookingMessage(repeat) };
      }
    }

    const uploadedPaths: string[] = [];
    const interiorPaths: string[] = [];

    for (const file of [...files, ...interiorFiles]) {
      const extension = allowedTypes[file.type];
      if (!extension) continue;
      const path = `${id}/${crypto.randomUUID()}.${extension}`;
      const { error } = await supabaseAdmin.storage
        .from("workshop-references")
        .upload(path, file, { contentType: file.type, upsert: false });

      if (error) {
        if (uploadedPaths.length) {
          await supabaseAdmin.storage.from("workshop-references").remove(uploadedPaths);
        }
        if (confirmationMail) await settleWithin(confirmationMail);
        return {
          ok: false as const,
          kind: "other" as const,
          message: "Не удалось загрузить референсы. Попробуйте ещё раз без них или позже.",
        };
      }
      uploadedPaths.push(path);
      if (interiorFiles.includes(file)) interiorPaths.push(path);
    }

    const { error } = await supabaseAdmin.from("workshop_requests").insert({
      id,
      user_id: userId,
      name: submission.name,
      contact: submission.contact,
      goal: submission.goal,
      direction: submission.direction,
      genre: submission.genre,
      participants: submission.participants,
      participant_count: submission.participantCount,
      materials: submission.materials,
      session_days: isGroup ? null : submission.sessionDays,
      painting_size: isGroup ? null : submission.paintingSize,
      booking_date: isGroup ? null : submission.bookingDate || null,
      group_session_id: isGroup ? submission.groupSessionId : null,
      estimated_price_rub: estimatedPrice,
      interior_paths: interiorPaths,
      reference_type: submission.referenceType,
      artwork_title: submission.referenceType === "existing" ? submission.artworkTitle : null,
      comment: submission.comment,
      reference_paths: uploadedPaths.filter((path) => !interiorPaths.includes(path)),
      consent: submission.consent,
      rules_accepted_at: new Date().toISOString(),
    });

    if (error) {
      if (uploadedPaths.length) {
        await supabaseAdmin.storage.from("workshop-references").remove(uploadedPaths);
      }
      if (confirmationMail) await settleWithin(confirmationMail);
      return {
        ok: false as const,
        kind: isGroup || submission.bookingDate ? "booking" as const : "other" as const,
        message: isGroup ? "В этой группе не осталось нужного числа мест или запись закрыта. Выберите другую дату и отправьте заявку снова."
          : submission.bookingDate ? "Эта дата уже занята или закрыта. Выберите другую дату в календаре и отправьте заявку снова." : "Не удалось сохранить заявку. Пожалуйста, попробуйте ещё раз.",
      };
    }

    if (!submission.trap) {
      const { sendTimewebMail } = await import("@/lib/timeweb-mail.server");
      await settleWithin((async () => {
      const { ownerNoticeEmail } = await import("@/lib/email-content");
      const { formatEmailDate, formatRub } = await import("@/lib/email-templates");
      const { currentSiteOrigin } = await import("@/lib/site-url.server");
      let groupText = "";
      if (isGroup) {
        const { data: session } = await supabaseAdmin.from("group_sessions")
          .select("session_date, second_session_date, theme").eq("id", submission.groupSessionId).maybeSingle();
        groupText = session ? `${session.theme}, ${formatEmailDate(session.session_date)}${session.second_session_date ? `; второй день: ${formatEmailDate(session.second_session_date)}` : ""}` : submission.groupSessionId;
      }
      const referenceText =
        submission.referenceType === "existing"
          ? `Картина Юлии: ${submission.artworkTitle}`
          : `Свои референсы: ${uploadedPaths.length} файл(ов)`;
      const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(submission.contact);
      const rows: [string, string][] = isGroup ? [
        ["Имя", submission.name],
        ["Контакт", submission.contact],
        ["Цель", submission.goal],
        ["Группа", groupText],
        ["Мест", String(submission.participantCount)],
        ["Стоимость", formatRub(estimatedPrice)],
        ["Комментарий", submission.comment || "—"],
      ] : [
        ["Имя", submission.name],
        ["Контакт", submission.contact],
        ["Цель", submission.goal],
        ["Формат", submission.participants],
        ["Участников", String(submission.participantCount)],
        ["Материалы", submission.materials],
        ["Длительность", workshopDurationLabel(submission.sessionDays)],
        ["Картина", paintingSizeLabel(submission.paintingSize)],
        ["Первый сеанс", submission.bookingDate ? formatEmailDate(submission.bookingDate) : "Согласовать с Юлией"],
        ["Стоимость", formatRub(estimatedPrice)],
        ["Фото интерьера", String(interiorPaths.length)],
        ["Направление", submission.direction],
        ["Жанр", submission.genre],
        ["Референсы", referenceText],
        ["Комментарий", submission.comment || "—"],
      ];
      const notice = ownerNoticeEmail({
        subject: "Новая заявка на мастер-класс",
        kicker: "Заявка с сайта",
        title: "Новая заявка",
        intro: `${submission.name} оставил(а) заявку на мастер-класс.`,
        rows,
        siteUrl: currentSiteOrigin(),
      });
      const { notifyTelegramAdmins } = await import("@/lib/telegram.server");
      const { mailTextForTelegram } = await import("@/lib/telegram-auth");
      await Promise.all([
        sendTimewebMail({ ...notice, notificationId: `workshop-request-${id}`, ...(isEmail ? { replyTo: submission.contact } : {}) }),
        notifyTelegramAdmins(mailTextForTelegram(notice.text)),
      ]);
      const { sendRequestReceivedEmail } = await import("@/lib/request-emails.server");
      await Promise.all([sendRequestReceivedEmail(id), confirmationMail ?? Promise.resolve()]);
      })());
    }

    const { data: payment } = await supabaseAdmin.from("payment_settings").select("prepayment_timing").maybeSingle();
    return {
      ok: true as const, id,
      /** Оплата открыта сразу; иначе ссылка придёт после подтверждения записи. */
      payNow: payment?.prepayment_timing === "on_booking" && estimatedPrice > 0,
      confirmEmail: confirmationMail !== null,
    };
  });
