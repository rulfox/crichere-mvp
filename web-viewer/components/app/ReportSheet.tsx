import { useId, useRef, useState } from "react";
import { appApi } from "@/lib/client/app-api";
import {
  canSendReport,
  LEAGUE_REASONS,
  MAX_REPORT_DETAILS,
  PERSON_REASONS,
  reportBody,
  reportSentLine,
  type ReportReason,
  type ReportSubject,
} from "@/lib/league-detail";
import { Ic } from "./Ic";
import { useMediaQuery } from "./useMediaQuery";
import { useModalFocus } from "./useModalFocus";

type Step = "reason" | "details" | "sent" | "already";

/**
 * Report a person or a league (moderation-states, W3b report-states / report-desktop; app
 * ModerationUi.kt ReportSheet): reason, details (required for "Something else"), then sent or
 * already reported. "Also block this person" blocks after the report goes through. Phone: a bottom
 * sheet; from 600px a centred dialog. It can't be closed while sending.
 */
export function ReportSheet({
  subject,
  onClose,
  onBlocked,
}: {
  subject: ReportSubject;
  onClose: () => void;
  onBlocked: (userId: string, name: string) => void;
}) {
  const wide = useMediaQuery("(min-width: 600px)");
  const ref = useRef<HTMLElement>(null);
  const titleId = useId();
  const [step, setStep] = useState<Step>("reason");
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [alsoBlock, setAlsoBlock] = useState(false);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const person = subject.type === "USER";
  const reasons = person ? PERSON_REASONS : LEAGUE_REASONS;
  const required = reason === "SOMETHING_ELSE";
  const atLimit = details.length >= MAX_REPORT_DETAILS;
  const close = () => !sending && onClose();
  useModalFocus(ref, close, "first");

  async function send() {
    if (!reason || !canSendReport(reason, details)) return;
    setSending(true);
    setFailed(false);
    const r = await appApi.report(reportBody(subject, reason, details));
    if (r.ok) {
      if (person && alsoBlock) {
        const b = await appApi.block(subject.userId, true);
        if (b.ok) onBlocked(subject.userId, subject.name);
      }
      setSending(false);
      setStep("sent");
      return;
    }
    setSending(false);
    if (r.error.code === "REPORT_ALREADY_OPEN") setStep("already");
    else setFailed(true);
  }

  let body: React.ReactNode;
  if (step === "reason") {
    body = (
      <>
        <div className="eyebrow" style={{ paddingTop: 14 }}>
          {person ? "REPORT A PERSON" : "REPORT A LEAGUE"}
        </div>
        <h2 id={titleId}>What&apos;s the problem?</h2>
        <div role="radiogroup" aria-labelledby={titleId}>
          {reasons.map((r) => {
            const on = reason === r.value;
            return (
              <button
                type="button"
                key={r.value}
                role="radio"
                aria-checked={on}
                className={on ? "radio on" : "radio"}
                onClick={() => setReason(r.value)}
              >
                <Ic name={on ? "radio_button_checked" : "radio_button_unchecked"} />
                {r.label}
              </button>
            );
          })}
        </div>
        <div style={{ padding: "8px 18px 0" }}>
          <button type="button" className={reason ? "btn pri" : "btn pri dis"} disabled={!reason} onClick={() => setStep("details")}>
            Next
          </button>
        </div>
      </>
    );
  } else if (step === "details") {
    const label = reasons.find((r) => r.value === reason)?.label ?? "";
    const canSend = canSendReport(reason, details) && !sending;
    body = (
      <div className="rsheet" style={{ paddingTop: 10 }}>
        <div className="rhd">
          <button type="button" aria-label="Back" disabled={sending} onClick={() => setStep("reason")}>
            <Ic name="arrow_back" />
          </button>
          <h2 id={titleId}>Report {subject.name}</h2>
        </div>
        <span className="rchip">{label}</span>
        <label className="rlab" htmlFor={`${titleId}-d`}>
          <span>{required ? "Tell us what's wrong" : "Add details"}</span>
          <span>{required ? "Required" : "Optional"}</span>
        </label>
        <textarea
          id={`${titleId}-d`}
          className="rarea"
          aria-label="Report details"
          value={details}
          disabled={sending}
          maxLength={MAX_REPORT_DETAILS}
          placeholder={required ? "Describe the problem in a sentence or two." : "What should our team look at?"}
          onChange={(e) => setDetails(e.target.value.slice(0, MAX_REPORT_DETAILS))}
        />
        <div className="rhelp">
          <span>
            {atLimit ? "That's the limit. Extra text isn't added." : required ? "Needed so the team knows what to check." : "Helps the team find it faster."}
          </span>
          <span>
            {details.length} / {MAX_REPORT_DETAILS}
          </span>
        </div>
        {person && (
          <label className="rblock">
            <input type="checkbox" className="sr" checked={alsoBlock} disabled={sending} onChange={(e) => setAlsoBlock(e.target.checked)} />
            <span className={alsoBlock ? "cb on" : "cb"} aria-hidden="true">
              {alsoBlock && <Ic name="check" />}
            </span>
            <div>
              <div className="t">Also block this person</div>
              <div className="s">Hides their photo and uploads from you. They aren&apos;t told.</div>
            </div>
          </label>
        )}
        {failed && (
          <div className="rerr" role="alert">
            Your report didn&apos;t send. Your text is still here.
          </div>
        )}
        <div className="rsend">
          <button type="button" className={canSend ? "btn pri" : sending ? "btn pri busy" : "btn pri dis"} disabled={!canSend} onClick={() => void send()}>
            {sending && <span className="spin" aria-hidden="true" />}
            {sending ? "Sending…" : failed ? "Retry" : "Send report"}
          </button>
        </div>
      </div>
    );
  } else {
    const sent = step === "sent";
    const written = details.trim();
    body = (
      <div className="rsheet" style={{ paddingTop: 18 }}>
        <div className="rout">
          <span className="ci">
            <Ic name={sent ? "check" : "hourglass_top"} />
          </span>
          <h2 id={titleId}>{sent ? "Thanks. Our team will review this." : "You've already reported this. Our team will review it."}</h2>
          <p>{sent ? reportSentLine(subject) : "Your earlier report is still open, so this one wasn't sent again."}</p>
        </div>
        {!sent && written && (
          <>
            <div className="rwrote">WHAT YOU WROTE</div>
            <p>{written}</p>
          </>
        )}
        <div className="rsend" style={{ marginTop: 18 }}>
          <button type="button" className="btn pri" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    );
  }

  if (wide) {
    return (
      <div className="scrimd fixed" onClick={(e) => e.target === e.currentTarget && close()}>
        <section ref={ref} className="rdlg" role="dialog" aria-modal="true" aria-labelledby={titleId}>
          {body}
        </section>
      </div>
    );
  }
  return (
    <>
      <div className="scrimd fixed" style={{ padding: 0 }} onClick={close} />
      <section ref={ref} className="sheetb fixed rsheetb" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="handle" />
        {body}
      </section>
    </>
  );
}
