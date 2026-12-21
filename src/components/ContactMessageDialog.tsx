import { useMutation } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check, Send } from "lucide-react";
import { useState, type FormEvent } from "react";

import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { contactMessageSchema, type ContactMessageInput } from "@/lib/contact-message-schema";
import { submitContactMessage } from "@/lib/contact-message.functions";

const initialForm: ContactMessageInput = { name: "", contact: "", message: "", consent: false, trap: "" };

export function ContactMessageDialog({ inline = false }: { inline?: boolean }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<ContactMessageInput>(initialForm);
  const [problem, setProblem] = useState("");
  const [sent, setSent] = useState(false);
  const runSubmission = useServerFn(submitContactMessage);
  const submission = useMutation({
    mutationFn: runSubmission,
    onMutate: () => setProblem(""),
    onError: () => setProblem("Не удалось отправить сообщение. Пожалуйста, попробуйте ещё раз."),
    onSuccess: (result) => {
      if (!result.ok) {
        setProblem(result.message);
        return;
      }
      setForm(initialForm);
      setSent(true);
    },
  });

  function update<Key extends keyof ContactMessageInput>(key: Key, value: ContactMessageInput[Key]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = contactMessageSchema.safeParse(form);
    if (!parsed.success) {
      setProblem(parsed.error.issues[0]?.message ?? "Проверьте поля сообщения");
      return;
    }
    submission.mutate({ data: parsed.data });
  }

  function changeOpen(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) {
      setProblem("");
      setSent(false);
      submission.reset();
    }
  }

  const body = (<>
        <div>
          <p className="section-kicker">Связаться с мастерской</p>
          <h2 className="font-display text-4xl font-normal">Написать Юлии</h2>
          <p className="text-sm text-muted-foreground">Расскажите о своём вопросе или идее и оставьте контакт для ответа.</p>
        </div>
        {sent ? (
          <div className="contact-success" role="status">
            <Check aria-hidden="true" />
            <h3>Сообщение отправлено</h3>
            <p>Спасибо! Ваше сообщение сохранено и передано Юлии.</p>
            <button type="button" className="primary-action" onClick={() => { setSent(false); changeOpen(false); }}>Написать ещё</button>
          </div>
        ) : (
          <form className="contact-form" onSubmit={submit}>
            <label className="field-group">
              <span>Ваше имя</span>
              <input type="text" autoComplete="name" value={form.name} onChange={(event) => update("name", event.target.value)} maxLength={100} required />
            </label>
            <label className="field-group">
              <span>Телефон или email</span>
              <input type="text" autoComplete="email" value={form.contact} onChange={(event) => update("contact", event.target.value)} maxLength={160} required />
            </label>
            <label className="field-group">
              <span>Сообщение</span>
              <textarea value={form.message} onChange={(event) => update("message", event.target.value)} rows={6} maxLength={5000} required />
            </label>
            <label className="consent-field">
              <input type="checkbox" checked={form.consent} onChange={(event) => update("consent", event.target.checked)} />
              <span>Согласен(на) на <Link to="/consent" target="_blank">обработку персональных данных</Link> для ответа на это сообщение</span>
            </label>
            <input type="text" className="form-trap" tabIndex={-1} autoComplete="off" aria-hidden="true" value={form.trap} onChange={(event) => update("trap", event.target.value)} />
            <div className="form-message" aria-live="polite">{problem ? <p role="alert">{problem}</p> : null}</div>
            <button type="submit" className="primary-action" disabled={submission.isPending}>
              {submission.isPending ? "Отправляем…" : "Отправить сообщение"}
              {submission.isPending ? null : <Send aria-hidden="true" />}
            </button>
          </form>
        )}
    </>);
  if (inline) return <section className="contact-inline" aria-label="Написать Юлии">{body}</section>;
  return <Dialog open={open} onOpenChange={changeOpen}>
    <DialogTrigger asChild><button type="button" className="footer-contact-button">Написать Юлии <Send aria-hidden="true" /></button></DialogTrigger>
    <DialogContent className="contact-dialog"><DialogTitle className="sr-only">Сообщение Юлии</DialogTitle><DialogDescription className="sr-only">Форма обратной связи</DialogDescription>{body}</DialogContent>
  </Dialog>;
}
