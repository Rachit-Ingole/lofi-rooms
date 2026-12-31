import type { ReactNode } from "react";

export function Icon({ children, fill, label }: { children: ReactNode; fill?: boolean; label?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={fill ? "icon solid" : "icon"} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}>
      {label && <title>{label}</title>}
      {children}
    </svg>
  );
}

interface DockButtonProps {
  label: string;
  children: ReactNode;
  /** Shown beside the icon, such as the time left. */
  text?: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  /** The id of the panel this opens. */
  popover?: string;
  on?: boolean;
  pressed?: boolean;
  badge?: number;
  /** What the badge means, for screen readers. */
  badgeText?: string;
}

export function DockButton({ label, children, text, onClick, disabled, popover, on, pressed, badge, badgeText }: DockButtonProps) {
  return (
    <button className={text ? "app wide" : "app"} data-on={on || undefined} onClick={onClick} disabled={disabled} popoverTarget={popover} aria-pressed={pressed} aria-label={badge ? `${label}, ${badgeText}` : label}>
      <Icon>{children}</Icon>
      {text && <em>{text}</em>}
      {badge ? <b aria-hidden="true">{badge}</b> : null}
      <span aria-hidden="true">{label}</span>
    </button>
  );
}
