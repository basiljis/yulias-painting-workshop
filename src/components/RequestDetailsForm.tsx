import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { ImagePlus, Paperclip } from "lucide-react";

import { Button } from "@/components/ui/button";
import { maxDetailFiles, paintingPurposes } from "@/lib/request-details";
import { saveRequestDetails } from "@/lib/request-details.functions";
import { workshopMaterials } from "@/lib/workshop-schema";

type DetailsRequest = {
  id: string; purpose: string | null; idea: string | null; materials: string | null;
  reference_paths: string[]; interior_paths: string[]; details_submitted_at: string | null;
};

const fileTypes = ["image/jpeg", "image/png", "image/webp"];

/** После подтверждения записи участник рассказывает о замысле и загружает референсы и фото интерьера. */
export function RequestDetailsForm({ request }: { request: DetailsRequest }) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(!request.details_submitted_at);
  const [purpose, setPurpose] = useState(request.purpose ?? "");
  const [materials, setMaterials] = useState(request.details_submitted_at ? request.materials ?? "" : "");
  const [idea, setIdea] = useState(request.idea ?? "");
  const [references, setReferences] = useState<File[]>([]);
  const [interior, setInterior] = useState<File[]>([]);
  const [inputKey, setInputKey] = useState(0);
  const [problem, setProblem] = useState("");
  const run = useServerFn(saveRequestDetails);
  const save = useMutation({
    mutationFn: async () => {
      const payload = new FormData();
      payload.append("requestId", request.id);
      payload.append("purpose", purpose);
      payload.append("materials", materials);
      payload.append("idea", idea);
      references.forEach((file) => payload.append("references", file));
      interior.forEach((file) => payload.append("interior", file));
      const result = await run({ data: payload });
      if (!result.ok) throw new Error(result.message);
    },
    onError: (error) => setProblem(error.message),
    onSuccess: async () => {
      setReferences([]);
      setInterior([]);
      setInputKey((current) => current + 1);
      setEditing(false);
      await queryClient.invalidateQueries({ queryKey: ["my-requests"] });
    },
  });

  function pick(event: ChangeEvent<HTMLInputElement>, set: (files: File[]) => void) {
    const next = Array.from(event.target.files ?? []);
    if (next.length > 3 || next.some((file) => !fileTypes.includes(file.type) || file.size > 8 * 1024 * 1024)) {
      set([]);
      setInputKey((current) => current + 1);
      setProblem("Добавьте до трёх изображений JPG, PNG или WEBP, каждое не больше 8 МБ.");
      return;
    }
    set(next);
    setProblem("");
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!purpose) return setProblem("Выберите, для чего будет картина");
    if (!materials) return setProblem("Выберите материалы или попросите совет");
    setProblem("");
    save.mutate();
  }

  if (!editing) {
    return (
      <div className="request-details-panel" data-testid="request-details">
        <p className="account-section-kicker">Ваш замысел</p>
        <dl className="mt-2 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
          <div><dt className="text-muted-foreground">Для чего картина</dt><dd>{request.purpose ?? "—"}</dd></div>
          <div><dt className="text-muted-foreground">Материалы</dt><dd>{request.materials ?? "—"}</dd></div>
          <div><dt className="text-muted-foreground">Референсы</dt><dd>{request.reference_paths.length || "Нет"}</dd></div>
          <div><dt className="text-muted-foreground">Фото интерьера</dt><dd>{request.interior_paths.length || "Нет"}</dd></div>
        </dl>
        {request.idea ? <p className="mt-3 text-sm">{request.idea}</p> : null}
        {save.isSuccess ? <p role="status" className="mt-3 text-sm">Сохранено. Юлия получила ваши пожелания.</p> : null}
        <Button variant="outline" size="sm" className="mt-4" onClick={() => setEditing(true)}>Изменить или добавить изображения</Button>
      </div>
    );
  }

  return (
    <form className="request-details-panel" data-testid="request-details" onSubmit={submit} noValidate>
      <p className="account-section-kicker">Запись подтверждена</p>
      <h4 className="font-display text-xl">Расскажите о замысле</h4>
      <p className="mt-1 text-sm text-muted-foreground">По этим сведениям Юлия подготовит эскиз. Если идеи пока нет — отметьте это, обсудим вместе.</p>
      <fieldset className="mt-4">
        <legend className="text-sm">Для чего будет картина? <span className="required-mark" aria-hidden="true">*</span></legend>
        <div className="request-details-chips">
          {paintingPurposes.map((item) => <button key={item} type="button" className="choice-chip" aria-pressed={purpose === item}
            data-selected={purpose === item} onClick={() => { setPurpose(item); setProblem(""); }}>{item}</button>)}
        </div>
      </fieldset>
      <fieldset className="mt-4">
        <legend className="text-sm">Материалы <span className="required-mark" aria-hidden="true">*</span></legend>
        <div className="request-details-chips">
          {workshopMaterials.map((item) => <button key={item} type="button" className="choice-chip" aria-pressed={materials === item}
            data-selected={materials === item} onClick={() => { setMaterials(item); setProblem(""); }}>{item}</button>)}
        </div>
      </fieldset>
      <label className="mt-4 grid gap-2 text-sm">
        <span>Опишите идею <small className="text-muted-foreground">необязательно</small></span>
        <textarea className="request-details-text" rows={4} maxLength={2000} value={idea}
          placeholder="Например: морской пейзаж в спокойных тонах для спальни, размер около 60 × 80 см…"
          onChange={(event) => setIdea(event.target.value)} />
      </label>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="upload-dropzone">
            <ImagePlus aria-hidden="true" />
            <strong>Референсы: картины и образы</strong>
            <span>До 3 файлов за раз · JPG, PNG, WEBP · до 8 МБ</span>
            <input key={`references-${inputKey}`} type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only"
              aria-label="Добавить референсы" onChange={(event) => pick(event, setReferences)} />
          </label>
          <FileNames files={references} stored={request.reference_paths.length} />
        </div>
        <div>
          <label className="upload-dropzone">
            <ImagePlus aria-hidden="true" />
            <strong>Фото интерьера</strong>
            <span>Если картина для дома: комната или стена, где она будет висеть</span>
            <input key={`interior-${inputKey}`} type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only"
              aria-label="Добавить фото интерьера" onChange={(event) => pick(event, setInterior)} />
          </label>
          <FileNames files={interior} stored={request.interior_paths.length} />
        </div>
      </div>
      {problem ? <p role="alert" className="mt-3 text-sm text-destructive">{problem}</p> : null}
      <div className="mt-4 flex flex-wrap gap-3">
        <Button type="submit" size="sm" disabled={save.isPending}>{save.isPending ? "Сохраняем…" : "Сохранить и отправить Юлии"}</Button>
        {request.details_submitted_at ? <Button type="button" variant="outline" size="sm" onClick={() => setEditing(false)}>Отмена</Button> : null}
      </div>
    </form>
  );
}

function FileNames({ files, stored }: { files: File[]; stored: number }) {
  return <>
    {stored ? <p className="mt-2 text-xs text-muted-foreground">Уже загружено: {stored} из {maxDetailFiles}</p> : null}
    {files.length ? <ul className="file-list" aria-label="Выбранные файлы">
      {files.map((file) => <li key={`${file.name}-${file.lastModified}`}><Paperclip aria-hidden="true" /><span>{file.name}</span></li>)}
    </ul> : null}
  </>;
}
