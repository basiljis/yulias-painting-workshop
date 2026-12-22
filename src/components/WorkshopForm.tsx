import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { GroupSessionPicker } from "@/components/GroupSessionPicker";
import { formatGroupDates } from "@/lib/group-dates";
import type { GroupSession } from "@/lib/workshop-dates.functions";
import { WorkshopDatePicker } from "@/components/WorkshopDatePicker";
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
  groupGoal, groupParticipants, groupThemeValue,
  workshopDirections,
  workshopGenres,
  workshopParticipants,
  workshopMaterials,
  workshopSubmissionSchema,
} from "@/lib/workshop-schema";
import { submitWorkshopRequest } from "@/lib/workshop-submission.functions";
import type { WorkshopType } from "@/lib/workshop-types";
import { estimateWorkshopPrice, formatWorkshopPrice } from "@/lib/workshop-pricing";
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
  bookingDate: string;
  groupSessionId: string;
  referenceType: "existing" | "custom";
  artworkTitle: string;
  comment: string;
  consent: boolean;
  trap: string;
};

const initialState: WorkshopFormState = {
  name: "",
  contact: "",
  goal: "",
  direction: "",
  genre: "",
  participants: "",
  participantCount: 1,
  materials: "",
  bookingDate: "",
  groupSessionId: "",
  referenceType: "existing",
  artworkTitle: "",
  comment: "",
  consent: false,
  trap: "",
};

export function WorkshopForm({ selection, basePrice: generalPrice, types, initialGoal, groupSessions }: {
  groupSessions?: GroupSession[] | null;
  selection: { goal: string; version: number } | undefined;
  initialGoal?: string;
  basePrice: number;
  types: Pick<WorkshopType, "goal" | "description" | "price">[];
}) {
  const [form, setForm] = useState<WorkshopFormState>(() => initialGoal === groupGoal
    ? { ...initialState, goal: initialGoal, participants: groupParticipants, direction: groupThemeValue,
      genre: groupThemeValue, materials: groupThemeValue, referenceType: "custom" }
    : { ...initialState, goal: initialGoal ?? "" });
  const selectedType = types.find((type) => type.goal === form.goal);
  const basePrice = selectedType?.price ?? generalPrice;
  const [step, setStep] = useState(() => workshopInitialStep(initialGoal));
  const [completed, setCompleted] = useState<number[]>(initialGoal ? [1] : []);
  const [selectedGroup, setSelectedGroup] = useState<GroupSession | null>(null);
  const isGroup = form.goal === groupGoal;
  const isGift = form.goal === "Мастер-класс в подарок";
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
    setForm((current) => {
      if (goal === groupGoal) return { ...current, goal, participants: groupParticipants,
        participantCount: 1, direction: groupThemeValue, genre: groupThemeValue,
        materials: groupThemeValue, bookingDate: "", groupSessionId: "", referenceType: "custom", artworkTitle: "" };
      if (current.goal === groupGoal) return { ...initialState, goal, name: current.name,
        contact: current.contact, comment: current.comment, consent: current.consent, trap: current.trap };
      return { ...current, goal };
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
  const [submittedId, setSubmittedId] = useState("");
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
      if (!form.goal) return "Выберите, для чего вы хотите создать картину";
    }
    if (step === 2) {
      if (!form.participants) return "Выберите, кто будет участвовать";
      if (!Number.isInteger(form.participantCount) || form.participantCount < 1 || form.participantCount > 5) return "Укажите от 1 до 5 участников";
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
    if (step === 4 && isGroup) {
      if (!selectedGroup || !form.groupSessionId) return "Выберите дату и тему группы";
      if (!Number.isInteger(form.participantCount) || form.participantCount < 1 || form.participantCount > selectedGroup.seatsLeft) {
        return "Укажите число мест в пределах доступных в выбранной группе";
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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step !== 5 || submitting) return;

    const parsed = workshopSubmissionSchema.safeParse({ ...form, interiorPhotoCount: interiorFiles.length });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Проверьте поля заявки");
      return;
    }

    setSubmitting(true);
    setError("");
    const payload = new FormData();
    Object.entries(form).forEach(([key, value]) => payload.append(key, String(value)));
    if (!isGroup) files.forEach((file) => payload.append("references", file));
    if (form.goal === "Для интерьера") interiorFiles.forEach((file) => payload.append("interior", file));

    try {
      const result = await submissionMutation.mutateAsync({ data: payload });
      if (!result.ok) {
        setError(result.message);
        if (isGroup || form.bookingDate) {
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
      setSubmitted(true);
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
    setSubmitted(false);
  }

  if (submitted) {
    return (
      <div className="request-success" role="status">
        <span className="success-mark">
          <Check aria-hidden="true" />
        </span>
        <p className="section-kicker">Заявка сохранена</p>
        <h3>{isGroup ? "Заявка в группу отправлена." : "Спасибо за вашу идею."}</h3>
        <p>
          {isGroup
            ? "Мы получили вашу заявку на мастер-класс по выбранной теме и свяжемся с вами, чтобы подтвердить участие."
            : "Мы получили пожелания к мастер-классу и свяжемся с вами по указанному контакту, чтобы обсудить детали."}
        </p>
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
        {submittedId ? (
          <>
            <p>Предоплату и остаток можно внести на странице оплаты — там же видно, сколько уже оплачено.</p>
            <Link className="primary-action" to="/pay/$requestId" params={{ requestId: submittedId }}>Перейти к оплате</Link>
          </>
        ) : null}
        <button type="button" className="outline-action" onClick={resetForm}>
          <RotateCcw aria-hidden="true" />
          Создать ещё одну заявку
        </button>
      </div>
    );
  }

  return (
    <div className="request-layout">
      <form ref={formRef} className="request-form" onSubmit={handleSubmit} noValidate>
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

        <div className="request-step" key={step}>
          {step === 1 ? (
            <>
              <div className="step-heading">
                <p className="section-kicker">Шаг {String(displayStep).padStart(2, "0")} / {String(stepCount).padStart(2, "0")}</p>
                <h3>Для чего будет ваша картина?</h3>
                <p>Так художник поймёт настроение и задачу будущего занятия.</p>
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
              <div className="step-heading"><p className="section-kicker">Шаг {String(displayStep).padStart(2, "0")} / {String(stepCount).padStart(2, "0")}</p><h3>Ваше участие</h3><p>{form.participants === "Индивидуально" ? `Персональная работа с Юлией. Стоимость — от ${formatWorkshopPrice(basePrice)}.` : "Выберите формат участия."}</p></div>
              <fieldset className="form-section" data-field="participants">
                <legend>Кто будет рисовать?</legend>
                <div className="choice-grid participant-grid">
                  {workshopParticipants.filter((participants) => showGroupFields(form.participants) || participants === "Индивидуально").map((participants) => (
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
                <span>Количество участников</span>
                <input type="number" min={form.participants === "Индивидуально" ? 1 : 2} max={5}
                  value={form.participantCount} disabled={form.participants === "Индивидуально" || form.participants === "С партнёром"}
                  onChange={(event) => update("participantCount", Number(event.target.value))} />
                <small>Не больше 5 человек. Стоимость за каждого участника — от {formatWorkshopPrice(basePrice)}.</small>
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
                <legend>Направление</legend>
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
                <legend>Жанр</legend>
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
                <legend>Материалы для рисования</legend>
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
                  <legend>Фото вашего интерьера</legend>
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
                <legend>Отправная точка</legend>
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
              <h3>{isGroup ? "Выберите тему и дату" : "Когда встретимся?"}</h3>
              {isGroup ? <p>Группа из пяти человек рисует на заданную тему. Выберите занятие и число мест — от {formatWorkshopPrice(pricePer)} за участника.</p> : null}
            </div>
              {isGroup ? <GroupSessionPicker initialSessions={groupSessions ?? null} value={form.groupSessionId} seats={form.participantCount}
                onSelect={(session) => {
                  setSelectedGroup(session);
                  setForm((current) => ({ ...current, groupSessionId: session.id,
                    participantCount: Math.max(1, Math.min(current.participantCount, session.seatsLeft)) }));
                  setCompleted((current) => current.filter((number) => number < 4));
                  setError("");
                }} onSeats={(seats) => update("participantCount", seats)} /> : <>
                <WorkshopDatePicker value={form.bookingDate} onChange={(date) => update("bookingDate", date)} />
                <p className="upload-hint">Можно продолжить без даты и согласовать встречу с Юлией.</p>
              </>}
            </>
          ) : null}

          {step === 5 ? (
            <>
              <div className="step-heading">
                <p className="section-kicker">Шаг {String(displayStep).padStart(2, "0")} / {String(stepCount).padStart(2, "0")}</p>
                <h3>Осталось познакомиться</h3>
                <p>Оставьте контакт — мы обсудим идею, материалы и организацию встречи.</p>
              </div>
              <div className="contact-fields">
                <label className="field-group">
                  <span>Как к вам обращаться?</span>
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
                <label className="field-group">
                  <span>Телефон или email</span>
                  <input
                    type="text"
                    autoComplete="email"
                    value={form.contact}
                    onChange={(event) => update("contact", event.target.value)}
                    placeholder="Как с вами связаться"
                    maxLength={160}
                    required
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
                  Согласен(на) на <a href="/consent" target="_blank" rel="noreferrer">обработку персональных данных</a> для связи по этой заявке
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

      <aside className="request-summary">
        <p className="section-kicker">{isGift ? "Детали сертификата" : "Детали записи"}</p>
        {isGroup ? <>
          <div className="summary-preview" data-empty={!selectedGroup?.image}>
            {selectedGroup?.image ? <img src={selectedGroup.image} alt={`Пример картины: ${selectedGroup.theme}`} /> : <span>Здесь появится пример картины выбранной группы</span>}
          </div>
          <dl>
            <div><dt>Формат</dt><dd>Группа из 5 человек</dd></div>
            <div><dt>Тема</dt><dd>{selectedGroup?.theme ?? "Пока не выбрана"}</dd></div>
            <div><dt>Даты</dt><dd>{selectedGroup ? formatGroupDates(selectedGroup.date, selectedGroup.secondDate) : "Пока не выбраны"}</dd></div>
            <div><dt>Мест в заявке</dt><dd>{form.participantCount}</dd></div>
          </dl>
          <p className="summary-note">Тема, программа и материалы подготовлены заранее для всей группы.</p>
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
          {form.goal === "Для интерьера" ? <div><dt>Интерьер</dt><dd>{interiorFiles.length ? `Фото: ${interiorFiles.length}` : "Нужно приложить фото"}</dd></div> : null}
        </dl>
        <p className="summary-note">За два сеанса по 2,5 часа. Материалы включены. Итоговую стоимость и размер холста согласуем до встречи.</p>
        <p className="summary-note">
          Это не шаблонное занятие: программа строится вокруг вашего замысла и опыта.
        </p>
        </>}
        <p className="summary-price" role="status">{form.goal && Number.isInteger(form.participantCount) && form.participantCount >= 1 && form.participantCount <= 5
          ? `От ${formatWorkshopPrice(estimateWorkshopPrice(form.goal, form.participantCount, pricePer))}` : `От ${formatWorkshopPrice(pricePer)}`}</p>
      </aside>
    </div>
  );
}
