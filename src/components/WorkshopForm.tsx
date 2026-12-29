import { workshopTicketCount } from "@/lib/workshop-tickets";
import { groupTicketCount } from "@/lib/group-calendar";
import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { TelegramSignIn } from "@/components/TelegramSignIn";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useAuthUser } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { bookingAccountSchema } from "@/lib/booking-account";
import { isTelegramEmail } from "@/lib/telegram-auth";
import { getTelegramEnabled } from "@/lib/telegram-auth.functions";
import { GroupSessionPicker } from "@/components/GroupSessionPicker";
import { WorkshopDatePicker } from "@/components/WorkshopDatePicker";
import { workshopDurationLabel, workshopDurationOptions } from "@/lib/workshop-duration";
import { formatGroupDates, groupSizeLabel } from "@/lib/group-dates";
import type { GroupSession } from "@/lib/workshop-dates.functions";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ImagePlus,
  Paperclip,
  RotateCcw,
  Send,
} from "lucide-react";

import anniversaryBouquet from "@/assets/anniversary-bouquet.webp";
import autumnPark from "@/assets/autumn-park.webp";
import eveningCalm from "@/assets/evening-calm.webp";
import flowerWorld from "@/assets/flower-world.webp";
import pinkRain from "@/assets/pink-rain.webp";
import redSquare from "@/assets/red-square.webp";
import {
  certificateGoal, duoGoal, groupGoal, groupParticipants, groupThemeValue, isCertificateGoal, isSimplifiedGoal, laterDetails,
  workshopDirections,
  workshopGenres,
  workshopParticipants,
  workshopMaterials,
  workshopSubmissionSchema,
} from "@/lib/workshop-schema";
import { submitWorkshopRequest } from "@/lib/workshop-submission.functions";
import { defaultMaxParticipants, participantLimitProblem, type WorkshopType } from "@/lib/workshop-types";
import { estimateWorkshopPrice, formatWorkshopPrice } from "@/lib/workshop-pricing";
import { paintingSizeLabel } from "@/lib/painting-size";
import { trackEvent } from "@/lib/analytics";
import { showGroupFields, workshopInitialStep, workshopStepIds, workshopStepLabel } from "@/lib/workshop-flow";

const artworks = [
  {
    title: "Юбилейный букет",
    image: anniversaryBouquet,
    details: "Живопись · цветы",
  },
  {
    title: "Осень в Воронцовском парке",
    image: autumnPark,
    details: "Холст, масло · 30 × 40 см",
  },
  {
    title: "Красная площадь осенью",
    image: redSquare,
    details: "Холст, масло · 60 × 70 см",
  },
  {
    title: "Розовый дождь",
    image: pinkRain,
    details: "Цифровое искусство",
  },
  {
    title: "Цветочный мир",
    image: flowerWorld,
    details: "Цифровое искусство",
  },
  {
    title: "Вечерний покой",
    image: eveningCalm,
    details: "Холст, масло · 50 × 60 см",
  },
];

type WorkshopFormState = {
  name: string;
  contact: string;
  goal: string;
  direction: string;
  genre: string;
  participants: string;
  participantCount: number;
  materials: string;
  sessionDays: number;
  paintingSize: "standard" | "small";
  bookingDate: string;
  groupSessionId: string;
  referenceType: "existing" | "custom";
  artworkTitle: string;
  comment: string;
  consent: boolean;
  trap: string;
};

function Required() {
  return <><span className="required-mark" aria-hidden="true">*</span><span className="sr-only"> (обязательно)</span></>;
}

const initialState: WorkshopFormState = {
  name: "",
  contact: "",
  goal: "",
  direction: "",
  genre: "",
  participants: "",
  participantCount: 1,
  materials: "",
  sessionDays: 0,
  paintingSize: "standard",
  bookingDate: "",
  groupSessionId: "",
  referenceType: "existing",
  artworkTitle: "",
  comment: "",
  consent: false,
  trap: "",
};

/** В короткой записи состав участников задаёт формат, а замысел уточняется в кабинете. */
function simplifiedDefaults(goal: string): Partial<WorkshopFormState> {
  if (!isSimplifiedGoal(goal)) return {};
  const two = goal === duoGoal;
  return { participants: two ? "С партнёром" : "Индивидуально", participantCount: two ? 2 : 1, ...laterDetails, referenceType: "custom", artworkTitle: "" };
}

export function WorkshopForm({ selection, basePrice: generalPrice, types, initialGoal, groupSessions, initialGroupSession, initialCount = 1 }: {
  initialCount?: number;
  initialGroupSession?: GroupSession | null;
  groupSessions?: GroupSession[] | null;
  selection: { goal: string; version: number; count?: number } | undefined;
  initialGoal?: string;
  basePrice: number;
  types: Pick<WorkshopType, "goal" | "description" | "price" | "maxParticipants">[];
}) {
  const [form, setForm] = useState<WorkshopFormState>(() => initialGoal === groupGoal
    ? { ...initialState, goal: initialGoal, participants: groupParticipants, direction: groupThemeValue,
      genre: groupThemeValue, materials: groupThemeValue, sessionDays: 2, referenceType: "custom", participantCount: groupTicketCount(initialCount, initialGroupSession?.capacity ?? 20), groupSessionId: initialGroupSession?.id ?? "" }
    : { ...initialState, goal: initialGoal ?? "", ...simplifiedDefaults(initialGoal ?? "") });
  const selectedType = types.find((type) => type.goal === form.goal);
  const basePrice = selectedType?.price ?? generalPrice;
  const maxCount = selectedType?.maxParticipants ?? defaultMaxParticipants;
  const [step, setStep] = useState(() => workshopInitialStep(initialGoal));
  const [completed, setCompleted] = useState<number[]>(initialGoal ? [1] : []);
  const [selectedGroup, setSelectedGroup] = useState<GroupSession | null>(initialGroupSession ?? null);
  const isGroup = form.goal === groupGoal;
  const isGift = isCertificateGoal(form.goal);
  const isSimple = isSimplifiedGoal(form.goal);
  const commentLabel = isGift ? "Пожелания к сертификату" : isGroup ? "Пожелания к участию" : "Пожелания к мастер-классу";
  const commentPlaceholder = isGift
    ? "Например: сертификат для мамы, добавить тёплое поздравление…"
    : isGroup
      ? "Например: участвую впервые, хочу уточнить уровень подготовки…"
      : "Например: расскажите о своём опыте и ожиданиях от занятия…";
  const stepIds = workshopStepIds(form.goal);
  const displayStep = stepIds.indexOf(step) + 1;
  const stepCount = stepIds.length;

  function selectGoal(goal: string) {
    if (goal !== form.goal) void trackEvent("service_select", { place: "form", service: goal });
    setForm((current) => {
      if (goal === groupGoal) return { ...current, goal, participants: groupParticipants,
        participantCount: 1, direction: groupThemeValue, genre: groupThemeValue,
        materials: groupThemeValue, sessionDays: 2, paintingSize: "standard", bookingDate: "", groupSessionId: "", referenceType: "custom", artworkTitle: "" };
      const base = current.goal === groupGoal || isSimplifiedGoal(current.goal) !== isSimplifiedGoal(goal)
        ? { ...initialState, goal, name: current.name, contact: current.contact, comment: current.comment, consent: current.consent, trap: current.trap,
          sessionDays: current.goal === groupGoal ? 0 : current.sessionDays, paintingSize: current.paintingSize }
        : { ...current, goal };
      return { ...base, ...simplifiedDefaults(goal), ...(goal === certificateGoal ? { bookingDate: "" } : {}) };
    });
    setSelectedGroup(null);
    setError("");
    setCompleted([]);
  }
  const queryClient = useQueryClient();
  const pricePer = isGroup ? selectedGroup?.price ?? basePrice : basePrice;
  const [files, setFiles] = useState<File[]>([]);
  const [interiorFiles, setInteriorFiles] = useState<File[]>([]);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const formStarted = useRef(false);
  const [submittedId, setSubmittedId] = useState("");
  const user = useAuthUser();
  const [identity, setIdentity] = useState<"email" | "telegram">("email");
  const [accountEmail, setAccountEmail] = useState("");
  const [accountPassword, setAccountPassword] = useState("");
  const [repeat, setRepeat] = useState<{ kind: "repeat-group" | "repeat-date"; message: string } | null>(null);
  const [outcome, setOutcome] = useState({ payNow: false, confirmEmail: "" });
  const loadTelegram = useServerFn(getTelegramEnabled);
  const telegram = useQuery({ queryKey: ["telegram-enabled"], queryFn: () => loadTelegram(), staleTime: 300_000, enabled: step === 5 && !user });
  const telegramEnabled = telegram.data?.enabled === true;
  // Почта кабинета служит контактом, если человек не оставил телефон.
  const accountMail = user && !isTelegramEmail(user.email) ? user.email : "";
  const contactFallback = user ? accountMail : identity === "email" ? accountEmail.trim().toLowerCase() : "";
  const contactOptional = user ? Boolean(accountMail) : identity === "email";
  const runSubmission = useServerFn(submitWorkshopRequest);
  const submissionMutation = useMutation({ mutationFn: runSubmission });
  const formRef = useRef<HTMLFormElement>(null);
  const shouldScroll = useRef(false);
  const previousStep = useRef(step);

  function scrollTo(selector: string) {
    const target = formRef.current?.querySelector(selector);
    target?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
  }

  useEffect(() => {
    if (!selection) return;
    selectGoal(selection.goal);
    if (selection.count !== undefined) {
      const max = types.find((type) => type.goal === selection.goal)?.maxParticipants ?? defaultMaxParticipants;
      const count = workshopTicketCount(selection.goal, max, selection.count);
      setForm((current) => ({ ...current, participantCount: count,
        participants: selection.goal === groupGoal ? groupParticipants : count === 1 ? "Индивидуально" : count === 2 ? "С партнёром" : "С семьёй" }));
    }
    setSubmitted(false);
    setCompleted([1]);
    setStep(workshopInitialStep(selection.goal));
    setError("");
    shouldScroll.current = true;
  }, [selection]);

  useEffect(() => {
    if (shouldScroll.current) {
      shouldScroll.current = false;
      scrollTo(".step-navigation");
    }
  }, [form.goal, step, submitted, selection]);

  useEffect(() => {
    if (previousStep.current !== step && step > 1) scrollTo(".step-navigation");
    previousStep.current = step;
  }, [step]);

  const selectedArtwork =
    !isGroup && form.referenceType === "existing"
      ? artworks.find((artwork) => artwork.title === form.artworkTitle)
      : undefined;

  function update<Field extends keyof WorkshopFormState>(
    field: Field,
    value: WorkshopFormState[Field],
  ) {
    setForm((current) => ({ ...current, [field]: value }));
    setError("");
    setCompleted((current) => current.filter((number) => number < step));
  }

  function validateCurrentStep() {
    if (step === 1) {
      if (!form.goal) return "Выберите формат занятия";
    }
    if (step === 2) {
      if (!form.participants) return "Выберите, кто будет участвовать";
      const limitProblem = participantLimitProblem(form.participantCount, maxCount);
      if (limitProblem) return limitProblem;
    }
    if (step === 3) {
      if (!form.direction) return "Выберите направление или пункт «Нужен совет художника»";
      if (!form.genre) return "Выберите жанр или пункт «Пока не знаю»";
      if (!form.materials) return "Выберите материалы или попросите совет художника";
      if (form.goal === "Для интерьера" && !interiorFiles.length) return "Приложите фото интерьера для подбора цвета";
      if (form.referenceType === "existing" && !form.artworkTitle) {
        return "Выберите картину Юлии или перейдите к своим референсам";
      }
    }
    if (step === 4 && !isGroup && ![1, 2].includes(form.sessionDays)) return "Выберите 1 или 2 дня";
    if (step === 4 && isGroup) {
      if (!selectedGroup || !form.groupSessionId) return "Выберите дату и тему группы";
      if (!Number.isInteger(form.participantCount) || form.participantCount < 1 || form.participantCount > selectedGroup.capacity) {
        return `Укажите число мест — не больше ${selectedGroup.capacity}`;
      }
    }
    return "";
  }

  function goNext() {
    const validationError = validateCurrentStep();
    if (validationError) {
      setError(validationError);
      return;
    }
    setError("");
    setCompleted((current) => [...new Set([...current, step])]);
    void trackEvent("form_step_complete", { step, service: form.goal });
    setStep(stepIds[stepIds.indexOf(step) + 1] ?? 5);
  }

  function handleFiles(event: ChangeEvent<HTMLInputElement>, interior = false) {
    const nextFiles = Array.from(event.target.files ?? []);
    const validTypes = ["image/jpeg", "image/png", "image/webp"];
    if (
      nextFiles.length > 3 ||
      nextFiles.some((file) => !validTypes.includes(file.type) || file.size > 8 * 1024 * 1024)
    ) {
      if (interior) setInteriorFiles([]); else setFiles([]);
      setFileInputKey((current) => current + 1);
      setError("Добавьте до трёх изображений JPG, PNG или WEBP, каждое не больше 8 МБ.");
      return;
    }
    if (interior) setInteriorFiles(nextFiles); else setFiles(nextFiles);
    setError("");
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send(false);
  }

  async function send(confirmRepeat: boolean) {
    if (step !== 5 || submitting) return;

    let account: { email: string; password: string } | null = null;
    if (!user) {
      if (identity === "telegram") {
        setError("Подтвердите личность через Telegram кнопкой выше или выберите «Почта и пароль».");
        return;
      }
      const parsedAccount = bookingAccountSchema.safeParse({ email: accountEmail, password: accountPassword });
      if (!parsedAccount.success) {
        setError(parsedAccount.error.issues[0]?.message ?? "Проверьте почту и пароль");
        return;
      }
      account = parsedAccount.data;
    }
    const values = { ...form, contact: form.contact.trim() || account?.email || contactFallback };
    const parsed = workshopSubmissionSchema.safeParse({ ...values, interiorPhotoCount: interiorFiles.length });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Проверьте поля заявки");
      return;
    }

    setSubmitting(true);
    setError("");
    setRepeat(null);

    try {
      // Если кабинет с такой почтой и паролем уже есть — входим; иначе сервер создаст новый.
      let signedIn = Boolean(user);
      if (account) {
        const { error: failure } = await supabase.auth.signInWithPassword({ email: account.email, password: account.password });
        signedIn = !failure;
      }
      const payload = new FormData();
      Object.entries(values).forEach(([key, value]) => payload.append(key, String(value)));
      if (!isGroup) files.forEach((file) => payload.append("references", file));
      if (form.goal === "Для интерьера") interiorFiles.forEach((file) => payload.append("interior", file));
      if (account && !signedIn) {
        payload.append("accountEmail", account.email);
        payload.append("accountPassword", account.password);
      }
      if (confirmRepeat) payload.append("confirmRepeat", "true");

      const result = await submissionMutation.mutateAsync({ data: payload });
      if (!result.ok) {
        if (result.kind === "repeat-group" || result.kind === "repeat-date") {
          setRepeat({ kind: result.kind, message: result.message });
          return;
        }
        setError(result.message);
        if (result.kind === "booking") {
          if (isGroup) {
            update("groupSessionId", "");
            setSelectedGroup(null);
          } else update("bookingDate", "");
          setStep(4);
          setCompleted((current) => current.filter((number) => number < 4));
          await queryClient.invalidateQueries({ queryKey: [isGroup ? "group-sessions" : "workshop-dates"] });
          setError(result.message);
        }
        return;
      }
      setSubmittedId(result.id);
      setOutcome({ payNow: result.payNow, confirmEmail: result.confirmEmail && account ? account.email : "" });
      setAccountPassword("");
      setSubmitted(true);
      void trackEvent("lead_submit", { service: form.goal });
      await queryClient.invalidateQueries({ queryKey: [isGroup ? "group-sessions" : "workshop-dates"] });
    } catch (error) {
      setError(error instanceof Error ? error.message : "Не удалось отправить заявку. Проверьте соединение и попробуйте ещё раз.");
    } finally {
      setSubmitting(false);
    }
  }

  function resetForm() {
    setForm(initialState);
    setSelectedGroup(null);
    setFiles([]);
    setInteriorFiles([]);
    setFileInputKey((current) => current + 1);
    setStep(1);
    setCompleted([]);
    setError("");
    setRepeat(null);
    setAccountPassword("");
    setSubmitted(false);
  }

  if (submitted) {
    return (
      <div className="request-success" role="status">
        <span className="success-mark">
          <Check aria-hidden="true" />
        </span>
        <p className="section-kicker">Заявка сохранена</p>
        <h3>{isGroup ? "Заявка в группу отправлена." : isSimple ? "Заявка отправлена." : "Спасибо за вашу идею."}</h3>
        <p>
          {isGroup
            ? "Мы получили вашу заявку на мастер-класс по выбранной теме и свяжемся с вами, чтобы подтвердить участие."
            : isGift ? "Мы получили заявку на сертификат и свяжемся с вами по указанному контакту, чтобы подтвердить её."
            : isSimple ? "Мы получили вашу заявку и свяжемся с вами, чтобы подтвердить запись."
            : "Мы получили пожелания к мастер-классу и свяжемся с вами по указанному контакту, чтобы обсудить детали."}
        </p>
        {isSimple && !isGift ? <p data-testid="success-details">После подтверждения в личном кабинете можно будет рассказать о замысле и загрузить референсы или фото интерьера.</p> : null}
        {isGroup && selectedGroup ? <p>Группа «{selectedGroup.theme}» · {formatGroupDates(selectedGroup.date, selectedGroup.secondDate)} · Мест в заявке: {form.participantCount}</p> : null}
        {selectedArtwork ? (
          <div className="success-artwork">
            <img src={selectedArtwork.image} alt={selectedArtwork.title} />
            <span>
              Вы выбрали
              <strong>{selectedArtwork.title}</strong>
            </span>
          </div>
        ) : null}
        {outcome.confirmEmail ? (
          <p data-testid="success-account">
            Для вас создан личный кабинет. Мы отправили письмо на {outcome.confirmEmail} — подтвердите почту,
            чтобы видеть статус записи и оплату.
            Если письма нет, выберите «Забыли пароль?» на странице входа.
          </p>
        ) : (
          <p data-testid="success-account">Статус записи и оплата видны в личном кабинете, в разделе «Мои мастер-классы».</p>
        )}
        <p data-testid="success-payment">
          {outcome.payNow
            ? "Чтобы закрепить запись, внесите предоплату — на странице оплаты видно, сколько уже оплачено."
            : "Ссылку на оплату пришлём после подтверждения записи: в личный кабинет, на почту и в Telegram, если он подключён."}
        </p>
        <div className="success-actions">
          {outcome.payNow && submittedId
            ? <Link className="primary-action" to="/pay/$requestId" params={{ requestId: submittedId }}>Перейти к оплате</Link>
            : outcome.confirmEmail ? null : <Link className="primary-action" to="/account">Открыть кабинет</Link>}
          <button type="button" className="outline-action" onClick={resetForm}>
            <RotateCcw aria-hidden="true" />
            Создать ещё одну заявку
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="request-layout">
      <form ref={formRef} className="request-form" onSubmit={handleSubmit} noValidate
        onFocusCapture={() => { if (formStarted.current) return; formStarted.current = true; void trackEvent("form_start", { service: form.goal }); }}>
        <div className="step-navigation" data-group={isGroup} aria-label="Этапы заявки">
          {stepIds.map((number, index) => {
            const label = workshopStepLabel(form.goal, number);
            return (
              <button
                key={label}
                type="button"
                className="step-tab"
                data-active={step === number}
                data-completed={completed.includes(number)}
                disabled={number > step && !completed.includes(number)}
                onClick={() => {
                  if (number !== step) {
                    setStep(number);
                    setError("");
                  }
                }}
                aria-current={step === number ? "step" : undefined}
              >
                <span>{completed.includes(number) ? <Check aria-hidden="true" /> : `0${index + 1}`}</span>
                {label}
                {completed.includes(number) ? <span className="sr-only"> — выполнено</span> : null}
              </button>
            );
          })}
        </div>

        <p className="required-note"><span className="required-mark" aria-hidden="true">*</span> — обязательные поля</p>

        <div className="request-step" key={step}>
          {step === 1 ? (
            <>
              <div className="step-heading">
                <p className="section-kicker">Шаг {String(displayStep).padStart(2, "0")} / {String(stepCount).padStart(2, "0")}</p>
                <h3>Выберите формат <Required /></h3>
                <p>О замысле картины можно будет рассказать позже — после подтверждения записи, в личном кабинете.</p>
              </div>
              <div className="choice-grid goal-grid">
                {types.map(({ goal }) => (
                  <button
                    key={goal}
                    type="button"
                    className="choice-card"
                    data-selected={form.goal === goal}
                    aria-pressed={form.goal === goal}
                    onClick={() => selectGoal(goal)}
                  >
                    <span className="choice-indicator">{form.goal === goal ? <Check /> : null}</span>
                    {goal}
                  </button>
                ))}
              </div>
              {form.goal ? <p className="upload-hint">{selectedType?.description}</p> : null}
            </>
          ) : null}

          {step === 2 ? (
            <>
              <div className="step-heading"><p className="section-kicker">Шаг {String(displayStep).padStart(2, "0")} / {String(stepCount).padStart(2, "0")}</p><h3>Ваше участие</h3><p>{form.participants === "Индивидуально" ? "Персональная работа с Юлией. Выберите стандартную или меньшую картину." : "Выберите формат участия."}</p></div>
              <fieldset className="form-section" data-field="participants">
                <legend>Кто будет рисовать? <Required /></legend>
                <div className="choice-grid participant-grid">
                  {workshopParticipants.filter((participants) => (showGroupFields(form.participants) || participants === "Индивидуально") && (maxCount > 1 || participants === "Индивидуально")).map((participants) => (
                    <button
                      key={participants}
                      type="button"
                      className="choice-chip"
                      data-selected={form.participants === participants}
                      aria-pressed={form.participants === participants}
                      onClick={() => {
                        setForm((current) => ({ ...current, participants, participantCount: participants === "Индивидуально" ? 1 : 2 }));
                        setError("");
                        setCompleted((current) => current.filter((number) => number < 2));
                      }}
                    >
                      {participants}
                    </button>
                  ))}
                </div>
              </fieldset>
              {form.participants === "Индивидуально" ? <button type="button" className="text-link" onClick={() => update("participants", "")}>Изменить формат участия</button> : null}
              {form.participants && showGroupFields(form.participants) ? <label className="field-group form-section" data-field="count">
                <span>Количество участников <Required /></span>
                <input type="number" min={form.participants === "Индивидуально" ? 1 : 2} max={maxCount}
                  value={form.participantCount} disabled={form.participants === "Индивидуально" || form.participants === "С партнёром"}
                  onChange={(event) => update("participantCount", Number(event.target.value))} />
                <small>Не больше {maxCount} человек. Стоимость зависит от выбранного размера картины.</small>
              </label> : null}
            </>
          ) : null}

          {step === 3 ? (
            <>
              <div className="step-heading">
                <p className="section-kicker">Шаг {String(displayStep).padStart(2, "0")} / {String(stepCount).padStart(2, "0")}</p>
                <h3>Какой образ хочется создать?</h3>
                <p>Не обязательно знать точные термины — Юлия поможет с выбором.</p>
              </div>

              <fieldset className="form-section">
                <legend>Направление <Required /></legend>
                <div className="choice-grid direction-grid">
                  {workshopDirections.map((direction) => (
                    <button
                      key={direction}
                      type="button"
                      className="choice-chip"
                      data-selected={form.direction === direction}
                      aria-pressed={form.direction === direction}
                      onClick={() => update("direction", direction)}
                    >
                      {direction}
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset className="form-section" data-field="genre">
                <legend>Жанр <Required /></legend>
                <div className="choice-grid genre-grid">
                  {workshopGenres.map((genre) => (
                    <button
                      key={genre}
                      type="button"
                      className="choice-chip"
                      data-selected={form.genre === genre}
                      aria-pressed={form.genre === genre}
                      onClick={() => update("genre", genre)}
                    >
                      {genre}
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset className="form-section reference-section" data-field="materials">
                <legend>Материалы для рисования <Required /></legend>
                <div className="choice-grid genre-grid">
                  {workshopMaterials.map((material) => (
                    <button key={material} type="button" className="choice-chip"
                      data-selected={form.materials === material} aria-pressed={form.materials === material}
                      onClick={() => update("materials", material)}>{material}</button>
                  ))}
                </div>
                <p className="upload-hint">В стоимость входят холст или бумага, краски выбранного типа, кисти, палитра и расходные материалы. Подходящую основу подберём под вашу технику.</p>
              </fieldset>

              {form.goal === "Для интерьера" ? (
                <fieldset className="form-section" data-field="interior">
                  <legend>Фото вашего интерьера <Required /></legend>
                  <p className="upload-hint">Обязательно приложите фото комнаты или стены, где будет картина. Юлия подберёт оттенки под интерьер.</p>
                  <label className="upload-dropzone">
                    <ImagePlus aria-hidden="true" />
                    <strong>Добавить фото интерьера</strong>
                    <span>До 3 файлов · JPG, PNG, WEBP · до 8 МБ каждый</span>
                    <input key={`interior-${fileInputKey}`} type="file" accept="image/jpeg,image/png,image/webp" multiple
                      className="sr-only" onChange={(event) => handleFiles(event, true)} />
                  </label>
                  {interiorFiles.length ? <ul className="file-list" aria-label="Фотографии интерьера">
                    {interiorFiles.map((file) => <li key={`${file.name}-${file.lastModified}`}><Paperclip aria-hidden="true" /><span>{file.name}</span></li>)}
                  </ul> : null}
                </fieldset>
              ) : null}

              <fieldset className="form-section reference-section" data-field="reference">
                <legend>Отправная точка <Required /></legend>
                <div className="reference-tabs">
                  <button
                    type="button"
                    data-active={form.referenceType === "existing"}
                    onClick={() => update("referenceType", "existing")}
                  >
                    Картина Юлии
                  </button>
                  <button
                    type="button"
                    data-active={form.referenceType === "custom"}
                    onClick={() => update("referenceType", "custom")}
                  >
                    Свои референсы
                  </button>
                </div>

                {form.referenceType === "existing" ? (
                  <div className="artwork-choice-grid">
                    {artworks.map((artwork) => (
                      <button
                        key={artwork.title}
                        type="button"
                        className="artwork-choice"
                        data-selected={form.artworkTitle === artwork.title}
                        aria-pressed={form.artworkTitle === artwork.title}
                        aria-label={`Выбрать картину «${artwork.title}»`}
                        onClick={() => update("artworkTitle", artwork.title)}
                      >
                        <span className="artwork-image-wrap">
                          <img src={artwork.image} alt="" loading="lazy" />
                          <span className="artwork-check">
                            <Check aria-hidden="true" />
                          </span>
                        </span>
                        <strong>{artwork.title}</strong>
                        <small>{artwork.details}</small>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="upload-area">
                    <label className="upload-dropzone">
                      <ImagePlus aria-hidden="true" />
                      <strong>Добавить изображения</strong>
                      <span>До 3 файлов · JPG, PNG, WEBP · не больше 8 МБ каждый</span>
                      <input
                        key={fileInputKey}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        multiple
                        onChange={(event) => handleFiles(event)}
                        className="sr-only"
                      />
                    </label>
                    {files.length ? (
                      <ul className="file-list" aria-label="Выбранные файлы">
                        {files.map((file) => (
                          <li key={`${file.name}-${file.lastModified}`}>
                            <Paperclip aria-hidden="true" />
                            <span>{file.name}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="upload-hint">
                        Можно продолжить без файлов и описать идею в комментарии к заявке.
                      </p>
                    )}
                  </div>
                )}
              </fieldset>
            </>
          ) : null}

          {step === 4 ? (
            <><div className="step-heading"><p className="section-kicker">Шаг {String(displayStep).padStart(2, "0")} / {String(stepCount).padStart(2, "0")}</p>
              <h3>{isGroup ? <>Выберите тему и дату <Required /></> : "Длительность и размер картины"}</h3>
              {isGroup ? <p>Небольшая группа рисует на заданную тему. Выберите занятие и число мест — от {formatWorkshopPrice(pricePer)} за участника.</p> : null}
              {isGift ? <p>Сертификат именной. Даты встречи получатель подарка согласует с Юлией сам.</p> : null}
            </div>
              {isGroup ? <GroupSessionPicker initialSessions={groupSessions ?? null} value={form.groupSessionId} seats={form.participantCount}
                onSelect={(session) => {
                  setSelectedGroup(session);
                  setForm((current) => ({ ...current, groupSessionId: session.id,
                    participantCount: Math.max(1, Math.min(current.participantCount, session.capacity)) }));
                  setCompleted((current) => current.filter((number) => number < 4));
                  setError("");
                }} onSeats={(seats) => update("participantCount", seats)} /> : <>
                {form.goal === certificateGoal ? <fieldset className="form-section" data-field="certificate-people">
                  <legend>На сколько человек сертификат? <Required /></legend>
                  <div className="choice-grid participant-grid">
                    {[1, 2].map((people) => <button key={people} type="button" className="choice-chip"
                      aria-pressed={form.participantCount === people} data-selected={form.participantCount === people}
                      onClick={() => { setForm((current) => ({ ...current, participantCount: people, participants: people === 1 ? "Индивидуально" : "С партнёром" })); setError(""); }}>
                      {people === 1 ? "На одного" : "На двоих"}</button>)}
                  </div>
                </fieldset> : null}
                <fieldset className="form-section">
                  <legend>Сколько дней? <Required /></legend>
                  <div className="choice-grid participant-grid">
                    {[1, 2].map((days) => <button key={days} type="button" className="choice-chip"
                      aria-pressed={form.sessionDays === days} data-selected={form.sessionDays === days}
                      onClick={() => update("sessionDays", days)}>{days === 1 ? "1 день" : "2 дня"}</button>)}
                  </div>
                  <p className="upload-hint">{workshopDurationOptions} Количество дней не меняет стоимость.</p>
                </fieldset>
                {isGift ? null : <WorkshopDatePicker value={form.bookingDate} sessionDays={form.sessionDays} onChange={(date) => update("bookingDate", date)} />}
                <fieldset className="form-section">
                  <legend>Размер картины <Required /></legend>
                  <div className="choice-grid participant-grid">
                    {(["standard", "small"] as const).map((size) => <button key={size} type="button" className="choice-card painting-size-choice"
                      aria-pressed={form.paintingSize === size} data-selected={form.paintingSize === size}
                      onClick={() => update("paintingSize", size)}>
                      <span>{size === "standard" ? "Стандартная картина" : "Меньшая картина"}</span>
                      <small>{formatWorkshopPrice(estimateWorkshopPrice(form.goal, 1, basePrice, size))} за участника</small>
                    </button>)}
                  </div>
                  <p className="upload-hint">Те же сюжеты и техники. Каждая сторона вдвое меньше: например, 100 × 100 см → 50 × 50 см. Стоимость — половина цены стандартной картины.</p>
                </fieldset>
                <p className="summary-note">{form.sessionDays ? `${workshopDurationLabel(form.sessionDays)}.` : workshopDurationOptions} Все материалы включены.</p>
              </>}
            </>
          ) : null}

          {step === 5 ? (
            <>
              <div className="step-heading">
                <p className="section-kicker">Шаг {String(displayStep).padStart(2, "0")} / {String(stepCount).padStart(2, "0")}</p>
                <h3>Осталось познакомиться</h3>
                <p>{isSimple ? "Оставьте контакт — Юлия подтвердит запись и согласует детали встречи." : "Оставьте контакт — мы обсудим идею, материалы и организацию встречи."}</p>
              </div>
              <div className="contact-fields">
                <label className="field-group">
                  <span>Как к вам обращаться? <Required /></span>
                  <input
                    type="text"
                    autoComplete="name"
                    value={form.name}
                    onChange={(event) => update("name", event.target.value)}
                    placeholder="Ваше имя"
                    maxLength={100}
                    required
                  />
                </label>
                {user ? (
                  <p className="identity-confirmed" data-testid="identity-confirmed">
                    <Check aria-hidden="true" />
                    <span>Вы вошли{accountMail ? ` как ${accountMail}` : " через Telegram"}. Заявка появится в вашем личном кабинете — там же статус и оплата.</span>
                  </p>
                ) : (
                  <fieldset className="identity-section" data-testid="identity-section">
                    <legend>Личный кабинет <Required /></legend>
                    <p className="upload-hint">В кабинете вы увидите статус записи и получите ссылку на оплату. Если кабинет уже есть — введите его почту и пароль, если нет — мы создадим его.</p>
                    {telegramEnabled ? (
                      <div className="reference-tabs">
                        <button type="button" data-active={identity === "email"} onClick={() => { setIdentity("email"); setError(""); }}>Почта и пароль</button>
                        <button type="button" data-active={identity === "telegram"} onClick={() => { setIdentity("telegram"); setError(""); }}>Через Telegram</button>
                      </div>
                    ) : null}
                    {identity === "telegram" && telegramEnabled ? (
                      <div className="identity-telegram">
                        <TelegramSignIn mode="login" label="Подтвердить через Telegram" onDone={() => setError("")} />
                        <p className="upload-hint">После подтверждения в боте вернитесь на эту страницу и отправьте заявку.</p>
                      </div>
                    ) : (
                      <div className="identity-fields">
                        <label className="field-group">
                          <span>Почта <Required /></span>
                          <input type="email" autoComplete="email" value={accountEmail} maxLength={254} required
                            placeholder="name@example.ru"
                            onChange={(event) => { setAccountEmail(event.target.value); setError(""); }} />
                        </label>
                        <label className="field-group">
                          <span>Пароль <Required /></span>
                          <input type="password" autoComplete="current-password" value={accountPassword} maxLength={72} required
                            placeholder="Не короче 8 символов"
                            onChange={(event) => { setAccountPassword(event.target.value); setError(""); }} />
                        </label>
                      </div>
                    )}
                  </fieldset>
                )}
                <label className="field-group">
                  <span>{contactOptional ? <>Телефон для связи <small>необязательно</small></> : <>Телефон или email <Required /></>}</span>
                  <input
                    type="text"
                    autoComplete={contactOptional ? "tel" : "email"}
                    value={form.contact}
                    onChange={(event) => update("contact", event.target.value)}
                    placeholder={contactOptional ? "+7 900 000-00-00" : "Как с вами связаться"}
                    maxLength={160}
                    required={!contactOptional}
                  />
                </label>
                <label className="field-group">
                  <span>{commentLabel} <small>необязательно</small></span>
                  <textarea
                    value={form.comment}
                    onChange={(event) => update("comment", event.target.value)}
                    placeholder={commentPlaceholder}
                    rows={5}
                    maxLength={2000}
                  />
                </label>
              </div>
              <label className="consent-field">
                <input
                  type="checkbox"
                  checked={form.consent}
                  onChange={(event) => update("consent", event.target.checked)}
                />
                <span>
                  Согласен(на) на <a href="/consent" target="_blank" rel="noreferrer">обработку персональных данных</a> для связи по этой заявке <Required />
                </span>
              </label>
              <p className="rules-note">
                Отправляя заявку, вы принимаете <a href="/rules" target="_blank" rel="noreferrer">правила посещения мастер-класса</a>:
                внесённая предоплата при отмене записи не возвращается.
              </p>
              <input
                type="text"
                className="form-trap"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                value={form.trap}
                onChange={(event) => update("trap", event.target.value)}
              />
            </>
          ) : null}
        </div>

        <div className="form-message" aria-live="polite">
          {error ? <p role="alert">{error}</p> : null}
        </div>

        <div className="form-actions">
          {step > 1 ? (
            <button
              type="button"
              className="back-action"
              onClick={() => {
                setStep(stepIds[stepIds.indexOf(step) - 1] ?? 1);
                setError("");
              }}
            >
              <ArrowLeft aria-hidden="true" />
              Назад
            </button>
          ) : (
            <span />
          )}

          {step < 5 ? (
            <button key="continue" type="button" className="primary-action" onClick={(event) => { event.preventDefault(); goNext(); }}>
              Продолжить
              <ArrowRight aria-hidden="true" />
            </button>
          ) : (
            <button key="submit" type="submit" className="primary-action" disabled={submitting}>
              {submitting ? "Отправляем…" : "Отправить заявку"}
              {submitting ? null : <Send aria-hidden="true" />}
            </button>
          )}
        </div>
      </form>

      <AlertDialog open={repeat !== null} onOpenChange={(open) => { if (!open) setRepeat(null); }}>
        <AlertDialogContent data-testid="repeat-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>Вы уже записаны</AlertDialogTitle>
            <AlertDialogDescription>{repeat?.message}</AlertDialogDescription>
          </AlertDialogHeader>
          <p className="text-sm"><Link to="/account" className="text-primary underline underline-offset-4">Открыть мои записи</Link></p>
          <AlertDialogFooter>
            <AlertDialogCancel>{repeat?.kind === "repeat-group" ? "Не отправлять" : "Закрыть"}</AlertDialogCancel>
            {repeat?.kind === "repeat-group"
              ? <AlertDialogAction onClick={() => void send(true)}>Да, отправить ещё одну</AlertDialogAction>
              : <AlertDialogAction onClick={() => { update("bookingDate", ""); setStep(4); }}>Выбрать другую дату</AlertDialogAction>}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <aside className="request-summary">
        <p className="section-kicker">{isGift ? "Детали сертификата" : "Детали записи"}</p>
        {isGroup ? <>
          <div className="summary-preview summary-group-preview" data-empty={!selectedGroup?.image}>
            {selectedGroup?.image ? <img src={selectedGroup.image} alt={`Пример картины: ${selectedGroup.theme}`} /> : <span>Здесь появится пример картины выбранной группы</span>}
          </div>
          <dl>
            <div><dt>Формат</dt><dd>{selectedGroup ? groupSizeLabel(selectedGroup.capacity) : "Небольшая группа"}</dd></div>
            <div><dt>Тема</dt><dd>{selectedGroup?.theme ?? "Пока не выбрана"}</dd></div>
            <div><dt>Даты</dt><dd>{selectedGroup ? formatGroupDates(selectedGroup.date, selectedGroup.secondDate) : "Пока не выбраны"}</dd></div>
            <div><dt>Мест в заявке</dt><dd>{form.participantCount}</dd></div>
          </dl>
          <p className="summary-note">Тема, программа и материалы подготовлены заранее для всей группы.</p>
        </> : isSimple ? <>
          <dl>
            <div><dt>Формат</dt><dd>{form.goal}</dd></div>
            <div><dt>Участники</dt><dd>{form.participantCount === 1 ? "1 человек" : "2 человека"}</dd></div>
            <div><dt>Длительность</dt><dd>{form.sessionDays ? workshopDurationLabel(form.sessionDays) : "Выберите 1 или 2 дня"}</dd></div>
            <div><dt>Картина</dt><dd>{paintingSizeLabel(form.paintingSize)}</dd></div>
            <div><dt>Даты</dt><dd>{isGift ? "Согласует получатель подарка" : form.bookingDate ? formatGroupDates(form.bookingDate) : "Согласуем с Юлией лично"}</dd></div>
          </dl>
          <p className="summary-note">Материалы включены в стоимость.</p>
          <p className="summary-note">{isGift
            ? "Сюжет и референсы Юлия обсудит с получателем подарка."
            : "Замысел, референсы и фото интерьера можно будет добавить в личном кабинете после подтверждения записи."}</p>
        </> : <>
        <div className="summary-preview" data-empty={!selectedArtwork}>
          {selectedArtwork ? (
            <img src={selectedArtwork.image} alt={selectedArtwork.title} />
          ) : (
            <span>Здесь появится выбранная картина</span>
          )}
        </div>
        <dl>
          <div>
            <dt>Повод</dt>
            <dd>{form.goal || "Пока не выбран"}</dd>
          </div>
          <div>
            <dt>Участники</dt>
            <dd>{form.participants ? `${form.participants} · ${form.participantCount} чел.` : "Пока не выбрано"}</dd>
          </div>
          <div>
            <dt>Направление</dt>
            <dd>{form.direction || "Пока не выбрано"}</dd>
          </div>
          <div>
            <dt>Жанр</dt>
            <dd>{form.genre || "Пока не выбран"}</dd>
          </div>
          <div>
            <dt>Референс</dt>
            <dd>
              {form.referenceType === "custom"
                ? files.length
                  ? `Свои изображения: ${files.length}`
                  : "Своя идея"
                : form.artworkTitle || "Выберите картину"}
            </dd>
          </div>
        </dl>
        <dl>
          <div><dt>Материалы</dt><dd>{form.materials || "Пока не выбраны"}</dd></div>
          <div><dt>Длительность</dt><dd>{form.sessionDays ? workshopDurationLabel(form.sessionDays) : "Выберите 1 или 2 дня"}</dd></div>
          <div><dt>Картина</dt><dd>{paintingSizeLabel(form.paintingSize)}</dd></div>
          <div><dt>Даты</dt><dd>{form.bookingDate ? formatGroupDates(form.bookingDate) : "Согласуем с Юлией лично"}</dd></div>
          {form.goal === "Для интерьера" ? <div><dt>Интерьер</dt><dd>{interiorFiles.length ? `Фото: ${interiorFiles.length}` : "Нужно приложить фото"}</dd></div> : null}
        </dl>
        <p className="summary-note">Материалы включены. Размер холста согласуем до встречи. Если Юлия открыла свободные даты, можно выбрать первую встречу; иначе согласуем даты лично.</p>
        <p className="summary-note">
          Это не шаблонное занятие: программа строится вокруг вашего замысла и опыта.
        </p>
        </>}
        <p className="summary-price" role="status">{form.goal && Number.isInteger(form.participantCount) && form.participantCount >= 1 && form.participantCount <= 20
          ? `От ${formatWorkshopPrice(estimateWorkshopPrice(form.goal, form.participantCount, pricePer, form.paintingSize))}` : `От ${formatWorkshopPrice(pricePer)}`}</p>
      </aside>
    </div>
  );
}
