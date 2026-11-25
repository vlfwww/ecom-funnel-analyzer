import {
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";

function useBodyScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [locked]);
}

export type SelectOption = { value: string; label: string };

export function Select({
  value,
  onChange,
  options,
  placeholder = "Выберите",
  disabled = false,
  "aria-label": ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  "aria-label"?: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const selected = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className={`custom-select${open ? " is-open" : ""}${disabled ? " is-disabled" : ""}`} ref={rootRef}>
      <button
        type="button"
        className="custom-select-trigger"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={ariaLabel}
        onClick={() => setOpen((v) => !v)}
      >
        <span className={selected ? "" : "custom-select-placeholder"}>
          {selected?.label ?? placeholder}
        </span>
        <ChevronDown size={16} className="custom-select-chevron" aria-hidden />
      </button>
      {open ? (
        <ul id={listId} className="custom-select-menu" role="listbox" aria-label={ariaLabel}>
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <li key={opt.value} role="option" aria-selected={active}>
                <button
                  type="button"
                  className={`custom-select-option${active ? " is-active" : ""}`}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                >
                  <span>{opt.label}</span>
                  {active ? <Check size={14} aria-hidden /> : null}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

export function Button({
  variant = "ghost",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger" }) {
  return (
    <button
      className={`btn ${variant === "primary" ? "btn-primary" : variant === "danger" ? "btn-danger" : "btn-ghost"} ${className}`}
      {...props}
    />
  );
}

export function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className={`field${error ? " has-error" : ""}`}>
      <label>{label}</label>
      {children}
      <div className="field-error" aria-live="polite">{error || null}</div>
    </div>
  );
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} />;
}

export function StatusBadge({
  status,
  label,
}: {
  status: "ok" | "warn" | "danger" | "info" | "muted";
  label: string;
}) {
  const cls =
    status === "ok" ? "badge-ok" :
    status === "warn" ? "badge-warn" :
    status === "danger" ? "badge-danger" :
    status === "info" ? "badge-info" :
    status === "muted" ? "badge-muted" : "";
  return <span className={`badge ${cls}`}>{label}</span>;
}

export function EmptyState({ title, text }: { title: string; text?: string }) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      {text ? <p className="muted">{text}</p> : null}
    </div>
  );
}

export function Skeleton({ height = 16 }: { height?: number }) {
  return <div className="skeleton" style={{ height }} />;
}

export function SidePanel({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useBodyScrollLock(true);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <>
      <div className="modal-backdrop" onClick={onClose} />
      <aside className="side-panel" role="dialog" aria-modal="true" aria-label={title}>
        <div className="side-panel-head">
          <h2 style={{ margin: 0 }}>{title}</h2>
          <Button type="button" onClick={onClose} aria-label="Закрыть">✕</Button>
        </div>
        <div className="side-panel-body">{children}</div>
      </aside>
    </>,
    document.body,
  );
}

export function Modal({
  title,
  onClose,
  children,
  wide,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  useBodyScrollLock(true);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div className="modal-root" role="presentation">
      <div className="modal-backdrop" onClick={onClose} />
      <div
        className={`modal-dialog${wide ? " is-wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="modal-head">
          <h2 style={{ margin: 0 }}>{title}</h2>
          <Button type="button" onClick={onClose} aria-label="Закрыть">✕</Button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmDialog({
  title,
  text,
  onConfirm,
  onCancel,
}: {
  title: string;
  text: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useBodyScrollLock(true);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return createPortal(
    <div className="modal-root" role="presentation">
      <div className="modal-backdrop" onClick={onCancel} />
      <div className="modal-dialog is-confirm" role="alertdialog" aria-modal="true" aria-label={title}>
        <h3 style={{ margin: "0 0 8px" }}>{title}</h3>
        <p className="muted" style={{ margin: "0 0 16px" }}>{text}</p>
        <div className="modal-actions">
          <Button type="button" onClick={onCancel}>Отмена</Button>
          <Button type="button" variant="primary" onClick={onConfirm}>Подтвердить</Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export function Tooltip({ tip, children }: { tip: string; children: ReactNode }) {
  return (
    <span className="tooltip" data-tip={tip}>
      {children}
    </span>
  );
}

export function QtyStepper({
  value,
  onDecrease,
  onIncrease,
  min = 0,
  max,
}: {
  value: number;
  onDecrease: () => void;
  onIncrease: () => void;
  min?: number;
  max?: number;
}) {
  return (
    <div className="qty-stepper">
      <Button type="button" onClick={onDecrease} disabled={value <= min} aria-label="Уменьшить">
        −
      </Button>
      <span className="qty-stepper-value tabular">{value}</span>
      <Button type="button" onClick={onIncrease} disabled={max != null && value >= max} aria-label="Увеличить">
        +
      </Button>
    </div>
  );
}

function buildPageItems(page: number, pages: number): Array<number | "…"> {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const items: Array<number | "…"> = [1];
  const start = Math.max(2, page - 1);
  const end = Math.min(pages - 1, page + 1);
  if (start > 2) items.push("…");
  for (let i = start; i <= end; i++) items.push(i);
  if (end < pages - 1) items.push("…");
  items.push(pages);
  return items;
}

export function Pagination({
  page,
  pages,
  onChange,
}: {
  page: number;
  pages: number;
  onChange: (page: number) => void;
}) {
  if (pages <= 1) return null;
  const items = buildPageItems(page, pages);

  return (
    <nav className="pagination" aria-label="Пагинация">
      <button
        type="button"
        className="pagination-btn pagination-nav"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
        aria-label="Предыдущая страница"
      >
        <ChevronDown size={16} style={{ transform: "rotate(90deg)" }} aria-hidden />
      </button>
      {items.map((item, idx) =>
        item === "…" ? (
          <span key={`e-${idx}`} className="pagination-ellipsis" aria-hidden>
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            className={`pagination-btn${item === page ? " is-active" : ""}`}
            aria-current={item === page ? "page" : undefined}
            aria-label={`Страница ${item}`}
            onClick={() => onChange(item)}
          >
            {item}
          </button>
        ),
      )}
      <button
        type="button"
        className="pagination-btn pagination-nav"
        disabled={page >= pages}
        onClick={() => onChange(page + 1)}
        aria-label="Следующая страница"
      >
        <ChevronDown size={16} style={{ transform: "rotate(-90deg)" }} aria-hidden />
      </button>
    </nav>
  );
}
