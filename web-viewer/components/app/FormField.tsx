import { useId, useState } from "react";
import { Ic } from "./Ic";

/** The board's white form field (`.fld.form`): the label sits inside until focus or a value floats it. */
export function TextField({
  label,
  ariaLabel,
  value,
  onChange,
  placeholder,
  error = null,
  area = false,
  inputMode,
  maxLength,
  field,
  disabled = false,
}: {
  label: string;
  ariaLabel?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  error?: string | null;
  area?: boolean;
  inputMode?: "numeric" | "decimal" | "email";
  maxLength?: number;
  /** Which required field this is, for "scroll to the first gap". */
  field?: string;
  disabled?: boolean;
}) {
  const id = useId();
  const [focus, setFocus] = useState(false);
  // An error floats the label (boards I11/I15), so the field still says what it wants.
  const float = focus || value !== "" || Boolean(error);
  const cls = ["fld", "form", area && "area", disabled && "dis", error ? "err" : focus && "act"].filter(Boolean).join(" ");
  const common = {
    id,
    className: "v",
    value,
    "aria-label": ariaLabel ?? label,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${id}-err` : undefined,
    placeholder: float ? placeholder : label,
    maxLength,
    "data-field": field,
    disabled,
    onFocus: () => setFocus(true),
    onBlur: () => setFocus(false),
  } as const;
  return (
    <div className={cls}>
      {float && (
        <label className="lb" htmlFor={id}>
          {label}
        </label>
      )}
      <div className="box">
        {area ? (
          <textarea {...common} rows={3} onChange={(e) => onChange(e.target.value)} />
        ) : (
          <input
            {...common}
            inputMode={inputMode}
            type={inputMode === "email" ? "email" : "text"}
            autoComplete="off"
            onChange={(e) => onChange(e.target.value)}
          />
        )}
        {error && <Ic name="error" className="errc" />}
      </div>
      {error && (
        <div className="sup" id={`${id}-err`}>
          {error}
        </div>
      )}
    </div>
  );
}
