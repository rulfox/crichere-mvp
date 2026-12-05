import { Ic } from "./Ic";

/**
 * The board's outlined select field (`.fld`) over a native <select>: keyboard, screen readers and
 * the phone's own picker come for free. Label floats once a value is chosen. `form` is the W4
 * white form field (`.fld.form`); `error` is the board's error state with its message below.
 */
export function Select({
  label,
  value,
  options,
  disabled = false,
  onChange,
  refFor,
  idPrefix = "ps",
  form = false,
  error = null,
  field,
}: {
  label: string;
  value: string | null;
  options: { value: string; label: string }[];
  disabled?: boolean;
  onChange: (value: string) => void;
  refFor?: (el: HTMLSelectElement | null) => void;
  idPrefix?: string;
  form?: boolean;
  error?: string | null;
  /** A data-field marker, for forms that find their first gap by query. */
  field?: string;
}) {
  const id = `${idPrefix}-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  const cls = ["fld", form && "form", disabled && "dis", error && "err", "sel"].filter(Boolean).join(" ");
  return (
    <div className={cls}>
      {value && (
        <label className="lb" htmlFor={id}>
          {label}
        </label>
      )}
      <div className="box">
        <select
          id={id}
          ref={refFor}
          data-field={field}
          className={value ? "v" : "ph"}
          value={value ?? ""}
          disabled={disabled}
          aria-label={label}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-err` : undefined}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="" disabled hidden>
            {label}
          </option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        {error ? <Ic name="error" className="errc" /> : <Ic name="arrow_drop_down" className="tr" />}
      </div>
      {error && (
        <div className="sup" id={`${id}-err`}>
          {error}
        </div>
      )}
    </div>
  );
}
