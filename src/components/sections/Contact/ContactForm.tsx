"use client";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactElement,
} from "react";
import { useTranslation } from "react-i18next";
import styled from "styled-components";
import { Button } from "@/components/ui/Button/Button";
import { Field, Input } from "@/components/ui/Input/Input";
import { EMAIL_ADDRESS, links } from "@/config/links";
import { STORAGE_KEYS } from "@/config/storage";
import { grid } from "@/theme/tokens/grid";
import { motion } from "@/theme/tokens/motion";

const ScForm = styled.form`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.data.space[4]};
  max-width: ${grid.box};
  margin-top: ${({ theme }) => theme.data.space[5]};
`;

const ScTextarea = styled.textarea`
  width: 100%;
  padding: ${({ theme }) => theme.data.space[3]}
    ${({ theme }) => theme.data.inlineSpace[4]};
  border-radius: ${({ theme }) => theme.data.radius.sm};
  border: 1px solid ${({ theme }) => theme.data.semantic.borderStrong};
  background: ${({ theme }) => theme.data.semantic.surface};
  color: ${({ theme }) => theme.data.semantic.text};
  font-family: ${({ theme }) => theme.data.type.fontBody};
  font-size: ${({ theme }) => theme.data.type.scale.body.size};
  line-height: ${({ theme }) => theme.data.type.scale.body.lineHeight};
  resize: vertical;
  transition: border-color ${({ theme }) => theme.data.motion.duration.fast}
    ${({ theme }) => theme.data.motion.easing.standard};
  &:focus {
    border-color: ${({ theme }) => theme.data.semantic.text};
  }
  &[aria-invalid="true"] {
    border-color: ${({ theme }) => theme.data.semantic.error};
  }
  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;
const ScFieldMessage = styled.p<{
  $error?: boolean;
}>`
  margin: ${({ theme }) => theme.data.space[2]} 0 0;
  font-size: ${({ theme }) => theme.data.type.scale.bodySm.size};
  line-height: ${({ theme }) => theme.data.type.scale.bodySm.lineHeight};
  color: ${({ theme, $error }) => ($error ? theme.data.semantic.error : theme.data.semantic.textSubtle)};
`;
const ScLiveRegion = styled.div``;
type CounterState = "idle" | "warn" | "over";
const ScCounter = styled.p<{
  $state: CounterState;
}>`
  margin: ${({ theme }) => theme.data.space[2]} 0 0;
  font-size: ${({ theme }) => theme.data.type.scale.bodySm.size};
  line-height: ${({ theme }) => theme.data.type.scale.bodySm.lineHeight};
  text-align: end;
  font-variant-numeric: tabular-nums;
  font-weight: ${({ $state }) => ($state === "idle" ? 400 : 600)};
  color: ${({ theme, $state }) => {
    if ($state === "over") return theme.data.semantic.error;
    if ($state === "warn") return theme.data.semantic.warning;
    return theme.data.semantic.textSubtle;
  }};
`;
const ScNoJsNote = styled.p`
  display: none;
  margin: 0;
  font-size: ${({ theme }) => theme.data.type.scale.bodySm.size};
  line-height: ${({ theme }) => theme.data.type.scale.bodySm.lineHeight};
  color: ${({ theme }) => theme.data.semantic.text};
  a {
    color: ${({ theme }) => theme.data.semantic.brandText};
    text-decoration: underline;
    overflow-wrap: anywhere;
  }
  @media (scripting: none) {
    display: block;
  }
`;
const ScSubmitButton = styled(Button)`
  align-self: flex-start;

  @media (scripting: none) {
    display: none;
  }
`;

const ScFallbackPanel = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => theme.data.space[3]};
  padding: ${({ theme }) => theme.data.space[3]}
    ${({ theme }) => theme.data.inlineSpace[4]};
  border-radius: ${({ theme }) => theme.data.radius.lg};
  border: 1px solid ${({ theme }) => theme.data.semantic.border};
  background: ${({ theme }) => theme.data.semantic.surfaceSunken};
`;
const ScFallbackText = styled.p`
  flex: 1 1 200px;
  margin: 0;
  font-size: ${({ theme }) => theme.data.type.scale.bodySm.size};
  color: ${({ theme }) => theme.data.semantic.textMuted};
`;
const ScFallbackEmail = styled.strong`
  color: ${({ theme }) => theme.data.semantic.text};
  font-weight: 600;
  overflow-wrap: anywhere;
`;
const ScCopyButton = styled(Button)`
  flex: none;
`;
const ScCopyErrorText = styled.p`
  flex-basis: 100%;
  margin: 0;
  font-size: ${({ theme }) => theme.data.type.scale.bodySm.size};
  line-height: ${({ theme }) => theme.data.type.scale.bodySm.lineHeight};
  color: ${({ theme }) => theme.data.semantic.error};
`;
function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(value.trim());
}
function hasEmailFormatError(value: string): boolean {
  return value.trim() !== "" && !isValidEmail(value);
}
function hasMessage(value: string): boolean {
  return value.trim().length > 0;
}
const COPY_FEEDBACK_MS = motion.durationMs.spinReduced;
const EMAIL_FIELD_ID = "contact-email";
const EMAIL_ERROR_ID = `${EMAIL_FIELD_ID}-error`;
const EMAIL_HELP_ID = `${EMAIL_FIELD_ID}-help`;
const MESSAGE_FIELD_ID = "contact-message";
const MESSAGE_ERROR_ID = `${MESSAGE_FIELD_ID}-error`;
const MESSAGE_COUNTER_ID = `${MESSAGE_FIELD_ID}-counter`;
export const MAILTO_URL_MAX = 2083;
export const MESSAGE_MAX = 1200;
const WARN_FRACTION = 0.85;
export const MESSAGE_WARN = Math.round(MESSAGE_MAX * WARN_FRACTION);
export function buildMailtoUrl(subject: string, body: string): string {
  return `${links.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
export function exceedsMailtoBudget(message: string, url: string): boolean {
  return message.length > MESSAGE_MAX || url.length > MAILTO_URL_MAX;
}
/** Coste por carácter en el enlace de un texto corriente: espacios y alguna
 *  tilde. Hasta `SAMPLE` caracteres completa la muestra, que aún es corta. */
const TYPICAL_COST = 1.45;
const SAMPLE = 200;

/**
 * Caracteres que admite ESTE mensaje. Tildes y saltos de línea ocupan varios
 * en el enlace, así que un texto con muchos topa antes de `MESSAGE_MAX`. Un
 * «¿» suelto no anuncia nada: ahí manda el coste de un texto corriente.
 */
export function messageLimit(message: string, url: string): number {
  if (message === "") return MESSAGE_MAX;
  const encoded = encodeURIComponent(message).length;
  const available = MAILTO_URL_MAX - url.length;
  const missing = available < 0 ? 0 : Math.max(0, SAMPLE - message.length);
  const costPerCharacter =
    (encoded + TYPICAL_COST * missing) / (message.length + missing);
  const remaining = Math.floor(available / costPerCharacter);
  return Math.max(0, Math.min(MESSAGE_MAX, message.length + remaining));
}
interface ContactDraft {
  readonly email: string;
  readonly message: string;
}
function readDraft(): ContactDraft | null {
  try {
    const draft: unknown = JSON.parse(
      window.sessionStorage.getItem(STORAGE_KEYS.contactDraft) ?? "null",
    );
    if (typeof draft !== "object" || draft === null) return null;
    const { email, message } = draft as Record<string, unknown>;
    return typeof email === "string" && typeof message === "string"
      ? { email, message }
      : null;
  } catch {
    return null;
  }
}
function saveDraft(draft: ContactDraft): void {
  try {
    if (draft.email === "" && draft.message === "") {
      window.sessionStorage.removeItem(STORAGE_KEYS.contactDraft);
    } else {
      window.sessionStorage.setItem(
        STORAGE_KEYS.contactDraft,
        JSON.stringify(draft),
      );
    }
  } catch {
    // Sin almacenamiento no hay borrador: el formulario funciona igual.
  }
}
/**
 * Abre el correo de quien escribe con el mensaje ya puesto. Nada sale por la
 * red desde aquí: si no hay aplicación de correo, se ofrece la dirección.
 */
export function ContactForm(): ReactElement {
  const { t } = useTranslation("home");
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState(false);
  const [message, setMessage] = useState("");
  const [messageError, setMessageError] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const emailFailedOnceRef = useRef(false);
  const messageFailedOnceRef = useRef(false);
  const [outcome, setOutcome] = useState<"idle" | "handedOff" | "tooLong">(
    "idle",
  );
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "error">(
    "idle",
  );
  const copyResetRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Tras montar, no en el estado inicial: el HTML horneado no lo conoce.
  useEffect(() => {
    const draft = readDraft();
    if (draft === null) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- una sola vez, al montar
    setEmail(draft.email);
    setMessage(draft.message);
  }, []);
  useEffect(
    () => () => {
      if (copyResetRef.current) clearTimeout(copyResetRef.current);
    },
    [],
  );
  function cancelCopyReset(): void {
    if (copyResetRef.current) {
      clearTimeout(copyResetRef.current);
      copyResetRef.current = null;
    }
  }
  const contactEmail = email.trim();
  const mailtoUrl = buildMailtoUrl(
    t("Home.contact.form.subject"),
    contactEmail
      ? t("Home.contact.form.body", {
          email: contactEmail,
          message: message.trim(),
        })
      : message.trim(),
  );
  const overBudget = exceedsMailtoBudget(message, mailtoUrl);
  const limit = messageLimit(message, mailtoUrl);
  const counterState: CounterState = overBudget
    ? "over"
    : message.length >= Math.round(limit * WARN_FRACTION)
      ? "warn"
      : "idle";
  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const emailInvalid = hasEmailFormatError(email);
    const messageInvalid = !hasMessage(message);
    setEmailError(emailInvalid);
    setMessageError(messageInvalid);
    if (emailInvalid) emailFailedOnceRef.current = true;
    if (messageInvalid) messageFailedOnceRef.current = true;
    if (emailInvalid || messageInvalid) {
      setOutcome("idle");
      cancelCopyReset();
      setCopyStatus("idle");
      (emailInvalid ? emailRef : messageRef).current?.focus();
      return;
    }
    if (overBudget) {
      cancelCopyReset();
      setCopyStatus("idle");
      setOutcome("tooLong");
      return;
    }
    window.location.assign(mailtoUrl);
    setOutcome("handedOff");
  }
  async function handleCopy(): Promise<void> {
    if (!navigator.clipboard) {
      cancelCopyReset();
      setCopyStatus("error");
      return;
    }
    try {
      await navigator.clipboard.writeText(EMAIL_ADDRESS);
      cancelCopyReset();
      setCopyStatus("copied");
      copyResetRef.current = setTimeout(() => {
        copyResetRef.current = null;
        setCopyStatus("idle");
      }, COPY_FEEDBACK_MS);
    } catch {
      cancelCopyReset();
      setCopyStatus("error");
    }
  }
  return (
    <ScForm
      onSubmit={handleSubmit}
      method="dialog"
      noValidate
    >
      <ScNoJsNote data-nojs-note>
        {t("Home.contact.form.noscript")}{" "}
        <a href={links.email}>{EMAIL_ADDRESS}</a>
      </ScNoJsNote>
      <div>
        <Field
          label={t("Home.contact.form.label")}
          htmlFor={EMAIL_FIELD_ID}
        >
          <Input
            ref={emailRef}
            id={EMAIL_FIELD_ID}
            name="email"
            type="email"
            placeholder={t("Home.contact.form.placeholder")}
            value={email}
            aria-describedby={
              emailError ? `${EMAIL_ERROR_ID} ${EMAIL_HELP_ID}` : EMAIL_HELP_ID
            }
            aria-invalid={emailError ? true : undefined}
            onChange={(event) => {
              setEmail(event.target.value);
              saveDraft({ email: event.target.value, message });
              if (emailError) setEmailError(false);
            }}
            onBlur={() => {
              if (emailFailedOnceRef.current) {
                setEmailError(hasEmailFormatError(email));
              }
            }}
            autoComplete="email"
          />
        </Field>
        <ScLiveRegion role="status">
          {emailError && (
            <ScFieldMessage
              id={EMAIL_ERROR_ID}
              $error
            >
              {t("Home.contact.form.emailError")}
            </ScFieldMessage>
          )}
        </ScLiveRegion>
        <ScFieldMessage id={EMAIL_HELP_ID}>
          {t("Home.contact.form.help")}
        </ScFieldMessage>
      </div>
      <div>
        <Field
          label={t("Home.contact.form.messageLabel")}
          htmlFor={MESSAGE_FIELD_ID}
        >
          <ScTextarea
            ref={messageRef}
            id={MESSAGE_FIELD_ID}
            name="message"
            required
            rows={4}
            placeholder={t("Home.contact.form.messagePlaceholder")}
            value={message}
            aria-describedby={
              messageError
                ? `${MESSAGE_ERROR_ID} ${MESSAGE_COUNTER_ID}`
                : MESSAGE_COUNTER_ID
            }
            aria-invalid={messageError ? true : undefined}
            onChange={(event) => {
              setMessage(event.target.value);
              saveDraft({ email, message: event.target.value });
              if (messageError) setMessageError(false);
              if (outcome === "tooLong") setOutcome("idle");
            }}
            onBlur={() => {
              if (messageFailedOnceRef.current) {
                setMessageError(!hasMessage(message));
              }
            }}
          />
        </Field>
        <ScLiveRegion role="status">
          {messageError && (
            <ScFieldMessage
              id={MESSAGE_ERROR_ID}
              $error
            >
              {t("Home.contact.form.messageError")}
            </ScFieldMessage>
          )}
        </ScLiveRegion>
        <ScCounter
          id={MESSAGE_COUNTER_ID}
          $state={counterState}
        >
          {t("Home.contact.form.counter", {
            used: message.length,
            max: limit,
          })}
        </ScCounter>
        <ScLiveRegion role="status">
          {counterState !== "idle" && (
            <ScFieldMessage $error={counterState === "over"}>
              {t(
                counterState === "over"
                  ? "Home.contact.form.counterOver"
                  : "Home.contact.form.counterWarn",
              )}
            </ScFieldMessage>
          )}
        </ScLiveRegion>
      </div>
      {/* Sin esto, el error que reaparece al salir del campo empuja el botón
          entre pulsar y soltar, y el clic se pierde. */}
      <ScSubmitButton
        type="submit"
        onMouseDown={(event) => event.preventDefault()}
        size="lg"
        aria-label={t("Home.contact.form.submitAria")}
      >
        {t("Home.contact.form.submit")}
      </ScSubmitButton>
      {outcome !== "idle" && (
        <ScFallbackPanel role="status">
          <ScFallbackText>
            {t(
              outcome === "tooLong"
                ? "Home.contact.form.fallbackLeadTooLong"
                : "Home.contact.form.fallbackLead",
            )}{" "}
            <ScFallbackEmail>{EMAIL_ADDRESS}</ScFallbackEmail>
          </ScFallbackText>
          <ScCopyButton
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopy}
          >
            {t(
              copyStatus === "copied"
                ? "Home.contact.form.copied"
                : "Home.contact.form.copyAddress",
            )}
          </ScCopyButton>
          {copyStatus === "error" && (
            <ScCopyErrorText>
              {t("Home.contact.form.copyError")}
            </ScCopyErrorText>
          )}
        </ScFallbackPanel>
      )}
    </ScForm>
  );
}
