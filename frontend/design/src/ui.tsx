import React from 'react';
import { Link } from 'react-router-dom';
import { type LucideIcon, Check, ChevronDown, ChevronLeft, ChevronRight, CircleCheck, Loader2, OctagonAlert, RefreshCw, TriangleAlert, WifiOff } from 'lucide-react';
import { lastLiveAt, type DataSource } from './api';
import { useResidentDark } from './theme';

/* Shared building blocks for every SmartCity Accra screen (see the design canvas). */

type Children = { children?: React.ReactNode };
const cx = (...parts: Array<string | false | null | undefined>): string => parts.filter(Boolean).join(' ');

export type Tone = 'good' | 'watch' | 'act' | 'ai' | 'neutral';
const TONE: Record<Tone, string> = {
  good: 'bg-good-bg text-good',
  watch: 'bg-watch-bg text-watch',
  act: 'bg-act-bg text-act',
  ai: 'bg-brand-tint text-brand-dark',
  neutral: 'bg-raised text-muted',
};
export const toneText: Record<Tone, string> = {
  good: 'text-good',
  watch: 'text-watch',
  act: 'text-act',
  ai: 'text-brand-dark',
  neutral: 'text-muted',
};

/** The brand kit asks for status shown by word and shape as well as colour: a tick, a triangle, an octagon. */
const TONE_SHAPE: Partial<Record<Tone, LucideIcon>> = {
  good: CircleCheck,
  watch: TriangleAlert,
  act: OctagonAlert,
};

export function Chip({ tone = 'neutral', children }: { tone?: Tone } & Children): React.ReactElement {
  const Shape = TONE_SHAPE[tone];
  return (
    <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium', TONE[tone])}>
      {Shape ? <Shape className="h-3.5 w-3.5 shrink-0" aria-hidden /> : null}
      {children}
    </span>
  );
}

export interface BackTo {
  to: string;
  label: string;
}

/** A page for officials: wide, fluid, with a title row. */
export function Page({
  title,
  sub,
  back,
  actions,
  source,
  children,
}: {
  title: string;
  sub?: React.ReactNode;
  back?: BackTo;
  actions?: React.ReactNode;
  source?: DataSource;
} & Children): React.ReactElement {
  return (
    <div className="flex flex-col gap-6 font-sans text-ink">
      <header className="flex flex-wrap items-end gap-3">
        <div className="mr-auto flex min-w-0 flex-col gap-1">
          {back ? (
            <Link to={back.to} className="inline-flex min-h-6 items-center gap-1 self-start text-[13px] text-brand-dark hover:text-brand-dark">
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              {back.label}
            </Link>
          ) : null}
          <h1 className="text-[26px] font-semibold leading-tight">{title}</h1>
          {sub ? <p className="max-w-3xl text-sm text-muted">{sub}</p> : null}
        </div>
        {source ? <SourceBadge source={source} /> : null}
        {actions ? <div className="flex min-w-0 max-w-full flex-wrap gap-2.5">{actions}</div> : null}
      </header>
      {children}
    </div>
  );
}

const isHeading = (node: React.ReactNode): boolean =>
  React.isValidElement(node) && (node.type === 'h2' || node.type === 'h3' || node.type === H2);

/** Splits a page's sections for the desktop columns, keeping each heading with the section after it. */
function groupSections(children: React.ReactNode): React.ReactNode[][] {
  const groups: React.ReactNode[][] = [];
  let pending: React.ReactNode[] = [];
  for (const child of React.Children.toArray(children)) {
    pending.push(child);
    if (!isHeading(child)) {
      groups.push(pending);
      pending = [];
    }
  }
  if (pending.length) groups.push(pending);
  return groups;
}

/**
 * A citizen-app page. On phones it is one narrow column that reads like the phone designs; from
 * 1024 px it becomes a desktop pane like the officials' pages: title row on the left and the
 * sections flowing into two columns. `layout="narrow"` keeps a centred card on desktop too, for
 * step-by-step flows such as signing in or sending a report.
 */
export function CitizenPage({
  title,
  back,
  action,
  source,
  layout = 'wide',
  flow = 'columns',
  aside,
  children,
}: {
  title: string;
  back?: BackTo;
  action?: React.ReactNode;
  source?: DataSource;
  layout?: 'wide' | 'narrow';
  /** Wide pages on laptops: sections in two columns (default), or one full-width flow for a page that lays itself out. */
  flow?: 'columns' | 'single';
  /** Laptops only: a panel beside a narrow page, so a step-by-step flow does not float alone in an empty screen. */
  aside?: React.ReactNode;
} & Children): React.ReactElement {
  const wide = layout === 'wide';
  const page = (
    <div className={cx('mx-auto flex w-full max-w-[440px] flex-col gap-4 font-sans text-ink', wide ? 'lg:mx-0 lg:max-w-[1180px] lg:gap-6' : 'lg:max-w-[560px]', !!aside && !wide && 'lg:mx-0')}>
      <header className={cx('flex min-h-[44px] items-center justify-between gap-3', wide && 'lg:hidden')}>
        {back ? (
          <Link
            to={back.to}
            aria-label={back.label}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-raised text-ink hover:bg-line"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </Link>
        ) : (
          <span className="w-11" />
        )}
        <h1 className="text-center text-lg font-medium">{title}</h1>
        {action ?? <span className="w-11" />}
      </header>
      {wide ? (
        <header className="hidden flex-wrap items-end gap-3 lg:flex">
          <div className="mr-auto flex min-w-0 flex-col gap-1">
            {back ? (
              <Link to={back.to} className="inline-flex min-h-6 items-center gap-1 self-start text-[13px] text-brand-dark hover:text-brand-dark">
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                {back.label}
              </Link>
            ) : null}
            <h1 className="text-[26px] font-semibold leading-tight">{title}</h1>
          </div>
          {source ? <SourceBadge source={source} /> : null}
          {action}
        </header>
      ) : null}
      {source ? (
        <div className={cx('flex justify-center', wide && 'lg:hidden')}>
          <SourceBadge source={source} />
        </div>
      ) : null}
      {wide && flow === 'single' ? (
        <div className="flex flex-col gap-4 lg:gap-6">{children}</div>
      ) : wide ? (
        <div className="flex flex-col gap-4 lg:block lg:columns-2 lg:gap-6">
          {groupSections(children).map((group, i) => (
            // display: contents on phones keeps the single column exactly as designed
            <div key={i} className="contents lg:mb-4 lg:flex lg:break-inside-avoid lg:flex-col lg:gap-4">
              {group}
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-4">{children}</div>
      )}
    </div>
  );
  if (!aside || wide) return page;
  return (
    <div className="lg:mx-auto lg:grid lg:max-w-[1120px] lg:grid-cols-[minmax(0,560px)_minmax(0,1fr)] lg:items-start lg:gap-10">
      {page}
      <aside className="hidden lg:sticky lg:top-24 lg:mt-[60px] lg:flex lg:flex-col lg:gap-4">{aside}</aside>
    </div>
  );
}

/** A numbered "what happens next" list for the side panel of a step-by-step flow. */
export function Steps({ title, steps }: { title: string; steps: ReadonlyArray<{ title: string; sub: string }> }): React.ReactElement {
  return (
    <section className="flex flex-col gap-4 rounded-card border border-line p-6">
      <h2 className="text-base font-medium">{title}</h2>
      <ol className="flex flex-col gap-4">
        {steps.map((st, i) => (
          <li key={st.title} className="flex gap-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-tint text-[13px] font-medium text-brand-dark">{i + 1}</span>
            <span className="flex flex-col">
              <span className="text-sm font-medium">{st.title}</span>
              <span className="text-[13px] text-muted">{st.sub}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Card({ className, children, as: As = 'section' }: { className?: string; as?: 'section' | 'div' | 'article' | 'form' } & Children): React.ReactElement {
  return <As className={cx('flex flex-col gap-3 rounded-card border border-line p-5', className)}>{children}</As>;
}

export function H2({ children, className }: { className?: string } & Children): React.ReactElement {
  return <h2 className={cx('text-lg font-medium', className)}>{children}</h2>;
}

/** The dark card with the translucent blue circle, used for the one thing that matters most. */
export function Hero({ eyebrow, title, children, className }: { eyebrow?: React.ReactNode; title: React.ReactNode; className?: string } & Children): React.ReactElement {
  return (
    <section className={cx('relative overflow-hidden rounded-card border border-hero-line bg-hero p-6 text-white', className)}>
      <span aria-hidden="true" className="pointer-events-none absolute -right-16 -top-20 h-60 w-60 rounded-full bg-[rgba(0,102,255,0.3)]" />
      <div className="relative flex flex-col gap-2">
        {eyebrow ? <p className="text-[13px] text-hero-muted">{eyebrow}</p> : null}
        <p className="text-[22px] font-semibold leading-snug">{title}</p>
        {children}
      </div>
    </section>
  );
}

export function HeroText({ children }: Children): React.ReactElement {
  return <p className="max-w-3xl text-sm text-hero-text">{children}</p>;
}

export function Fig({ label, value, sub, tone, to }: { label: string; value: React.ReactNode; sub?: React.ReactNode; tone?: Tone; to?: string }): React.ReactElement {
  const inner = (
    <>
      <span className="text-[13px] text-muted">{label}</span>
      <span className={cx('text-[28px] font-semibold leading-tight', tone && toneText[tone])}>{value}</span>
      {sub ? <span className="text-xs text-muted">{sub}</span> : null}
    </>
  );
  const base = 'flex flex-col gap-1.5 rounded-card border p-[18px]';
  return to ? (
    <Link to={to} className={cx(base, 'border-brand-tint bg-brand-tint text-ink hover:border-brand-soft')}>
      {inner}
    </Link>
  ) : (
    <div className={cx(base, 'border-line')}>{inner}</div>
  );
}

export function Figs({ children, min = 220 }: { min?: number } & Children): React.ReactElement {
  return (
    <section className="grid gap-4" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(${min}px, 1fr))` }}>
      {children}
    </section>
  );
}

export function Grid({ children, min = 380 }: { min?: number } & Children): React.ReactElement {
  return (
    <div className="grid items-start gap-5" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(min(${min}px, 100%), 1fr))` }}>
      {children}
    </div>
  );
}

/** Table rules from the design: header styling on the head cells, row styling on each cell. */
/**
 * A data table. Laptops: a normal table. Phones (under 640 px): each row becomes a small card with
 * the column names beside the values, so nothing runs off the edge of the screen.
 */
export function Table({ head, widths, minWidth = 640, children, caption }: { head: string[]; widths?: number[]; minWidth?: number; caption?: string } & Children): React.ReactElement {
  const ref = React.useRef<HTMLTableSectionElement>(null);
  // Label every cell with its column name, for the phone card view.
  React.useLayoutEffect(() => {
    ref.current?.querySelectorAll('tr').forEach((tr) => {
      Array.from(tr.children).forEach((td, i) => {
        if (head[i]) (td as HTMLElement).dataset.label = head[i];
      });
    });
  });
  return (
    <div className="sm:overflow-x-auto">
      <table
        className="w-full border-separate border-spacing-0 overflow-clip text-left max-sm:block sm:min-w-[var(--table-min)] sm:rounded-[20px] sm:border sm:border-line"
        style={{ '--table-min': `${minWidth}px` } as React.CSSProperties}
      >
        {caption ? <caption className="sr-only">{caption}</caption> : null}
        <thead className="max-sm:sr-only">
          <tr>
            {head.map((h, i) => (
              <th
                key={h}
                scope="col"
                style={widths ? { width: `${widths[i]}%` } : undefined}
                className="border-b border-line bg-raised px-4 py-3 text-[13px] font-medium text-muted"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody
          ref={ref}
          className={cx(
            '[&_td]:align-top [&_td]:text-sm',
            'sm:[&_td]:border-b sm:[&_td]:border-line sm:[&_td]:px-4 sm:[&_td]:py-3 sm:[&_tr:last-child_td]:border-b-0',
            // phones: one card per row, "Column  value" lines
            'max-sm:flex max-sm:flex-col max-sm:gap-3',
            'max-sm:[&_tr]:flex max-sm:[&_tr]:flex-col max-sm:[&_tr]:gap-1.5 max-sm:[&_tr]:rounded-[18px] max-sm:[&_tr]:border max-sm:[&_tr]:border-line max-sm:[&_tr]:p-4',
            'max-sm:[&_td]:flex max-sm:[&_td]:items-start max-sm:[&_td]:justify-between max-sm:[&_td]:gap-3 max-sm:[&_td]:text-right',
            'max-sm:[&_td:first-child]:mb-1 max-sm:[&_td:first-child]:text-left max-sm:[&_td:first-child]:text-[15px] max-sm:[&_td:first-child]:font-medium',
            'max-sm:[&_td:not(:first-child)]:before:shrink-0 max-sm:[&_td:not(:first-child)]:before:text-left max-sm:[&_td:not(:first-child)]:before:text-[13px] max-sm:[&_td:not(:first-child)]:before:text-muted max-sm:[&_td:not(:first-child)]:before:content-[attr(data-label)]',
          )}
        >
          {children}
        </tbody>
      </table>
    </div>
  );
}

type ButtonVariant = 'primary' | 'secondary' | 'onDark' | 'ghostDark' | 'danger';
const BTN: Record<ButtonVariant, string> = {
  primary: 'bg-brand text-white hover:bg-brand-dark',
  secondary: 'bg-raised text-ink hover:bg-line',
  onDark: 'bg-hero-raised text-white hover:bg-[#4A4A66]',
  ghostDark: 'border border-[#4A4A66] bg-transparent text-white hover:bg-hero-raised',
  danger: 'bg-white text-act hover:bg-act-bg',
};
const btnBase = 'inline-flex h-11 items-center justify-center gap-2 rounded-btn px-[18px] text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:bg-line disabled:text-muted';

export function Button({ variant = 'primary', className, ...rest }: { variant?: ButtonVariant } & React.ButtonHTMLAttributes<HTMLButtonElement>): React.ReactElement {
  return <button type="button" className={cx(btnBase, BTN[variant], className)} {...rest} />;
}

export function ButtonLink({ to, variant = 'primary', className, children }: { to: string; variant?: ButtonVariant; className?: string } & Children): React.ReactElement {
  return (
    <Link to={to} className={cx(btnBase, BTN[variant], className)}>
      {children}
    </Link>
  );
}

export function Bar({ pct, color = '#0066FF', label }: { pct: number; color?: string; label?: string }): React.ReactElement {
  const clamped = Math.max(0, Math.min(100, pct));
  return (
    <div className="h-2 rounded bg-raised" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(clamped)} aria-label={label}>
      <span className="block h-2 rounded" style={{ width: `${clamped}%`, background: color }} />
    </div>
  );
}

/** A bullet row with a leading chip, as in the "why" lists. */
export function Item({ chip, tone = 'ai', children }: { chip: string; tone?: Tone } & Children): React.ReactElement {
  return (
    <div className="flex items-start gap-3 border-b border-line py-3 text-sm last:border-b-0">
      <Chip tone={tone}>{chip}</Chip>
      <span className="min-w-0">{children}</span>
    </div>
  );
}

/** A tappable row in the citizen app: icon circle, two lines, something on the right. */
export function Row({ icon: Icon, title, sub, right, to, rightClass }: { icon?: React.ComponentType<{ className?: string }>; title: React.ReactNode; sub?: React.ReactNode; right?: React.ReactNode; to?: string; rightClass?: string }): React.ReactElement {
  const inner = (
    <>
      {Icon ? (
        <span className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full bg-raised">
          <Icon className="h-[18px] w-[18px]" />
        </span>
      ) : null}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-base font-medium">{title}</span>
        {sub ? <span className="text-xs text-muted">{sub}</span> : null}
      </span>
      {right !== undefined ? <span className={cx('whitespace-nowrap text-[13px] font-medium', rightClass)}>{right}</span> : null}
      {to && right === undefined ? <ChevronRight className="h-[18px] w-[18px] text-muted" aria-hidden="true" /> : null}
    </>
  );
  return to ? (
    <Link to={to} className="flex items-center gap-3.5 rounded-btn text-ink hover:bg-raised/60">
      {inner}
    </Link>
  ) : (
    <div className="flex items-center gap-3.5">{inner}</div>
  );
}

export function Note({ children, className }: { className?: string } & Children): React.ReactElement {
  return <p className={cx('text-xs text-muted', className)}>{children}</p>;
}

export function Callout({ tone = 'watch', children }: { tone?: Tone } & Children): React.ReactElement {
  return <div className={cx('rounded-[20px] px-4 py-3.5 text-[13px] leading-5', TONE[tone])}>{children}</div>;
}

export function Segmented<T extends string>({ label, options, value, onChange, full }: { label: string; options: ReadonlyArray<{ value: T; label: string }>; value: T; onChange: (v: T) => void; full?: boolean }): React.ReactElement {
  return (
    <div role="tablist" aria-label={label} className={cx('flex max-w-full gap-1 overflow-x-auto rounded-btn bg-raised p-1', full && 'w-full')}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(o.value)}
            className={cx('h-9 shrink-0 whitespace-nowrap rounded-xl px-3 text-[13px] font-medium sm:px-4', full && 'flex-1', on ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink')}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export type DropdownOption<T extends string> = { value: T; label: string; hint?: string };

/* A designed dropdown in place of the browser's own select menu. Keyboard: arrows, Home, End, Enter, Escape. */
export function Dropdown<T extends string>({
  label,
  value,
  options,
  onChange,
  align = 'left',
  size = 'md',
  className,
  menuWidth,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<DropdownOption<T>>;
  onChange: (v: T) => void;
  align?: 'left' | 'right';
  size?: 'sm' | 'md';
  className?: string;
  menuWidth?: string;
}): React.ReactElement {
  const [open, setOpen] = React.useState(false);
  const [focus, setFocus] = React.useState(0);
  const root = React.useRef<HTMLDivElement>(null);
  const button = React.useRef<HTMLButtonElement>(null);
  const list = React.useRef<HTMLUListElement>(null);
  const id = React.useId();
  const selected = options.find((o) => o.value === value) ?? options[0];

  React.useEffect(() => {
    if (!open) return undefined;
    const close = (e: MouseEvent | TouchEvent): void => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('touchstart', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('touchstart', close);
    };
  }, [open]);

  React.useEffect(() => {
    if (open) list.current?.focus();
  }, [open]);

  const openMenu = (): void => {
    setFocus(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };
  const choose = (v: T): void => {
    onChange(v);
    setOpen(false);
    button.current?.focus();
  };
  const onListKey = (e: React.KeyboardEvent): void => {
    const last = options.length - 1;
    if (e.key === 'ArrowDown') setFocus((f) => Math.min(last, f + 1));
    else if (e.key === 'ArrowUp') setFocus((f) => Math.max(0, f - 1));
    else if (e.key === 'Home') setFocus(0);
    else if (e.key === 'End') setFocus(last);
    else if (e.key === 'Enter' || e.key === ' ') choose(options[focus].value);
    else if (e.key === 'Escape' || e.key === 'Tab') {
      setOpen(false);
      if (e.key === 'Escape') button.current?.focus();
      return;
    } else return;
    e.preventDefault();
  };

  return (
    <div ref={root} className={cx('relative', className)}>
      <button
        ref={button}
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            openMenu();
          }
        }}
        className={cx(
          'flex w-full items-center justify-between gap-2 rounded-btn border bg-raised text-left text-ink transition-colors hover:bg-white focus:outline-none',
          open ? 'border-brand bg-white' : 'border-line focus-visible:border-brand',
          size === 'sm' ? 'h-10 px-3 text-[13px] font-medium' : 'h-12 px-3.5 text-sm font-normal',
        )}
      >
        <span className="truncate">{selected?.label}</span>
        <ChevronDown aria-hidden="true" className={cx('h-4 w-4 shrink-0 text-muted transition-transform duration-200', open && 'rotate-180 text-brand-dark')} />
      </button>
      {open ? (
        <ul
          ref={list}
          id={id}
          role="listbox"
          tabIndex={-1}
          aria-label={label}
          aria-activedescendant={`${id}-${focus}`}
          onKeyDown={onListKey}
          className={cx(
            'absolute z-50 mt-2 flex max-h-[60vh] min-w-full flex-col gap-0.5 overflow-y-auto rounded-[20px] border border-line bg-white p-1.5 shadow-[0_12px_40px_rgba(30,30,45,0.12)] focus:outline-none',
            align === 'right' ? 'right-0' : 'left-0',
            menuWidth,
          )}
        >
          {options.map((o, i) => {
            const on = o.value === value;
            return (
              <li
                key={o.value}
                id={`${id}-${i}`}
                role="option"
                aria-selected={on}
                onMouseEnter={() => setFocus(i)}
                onClick={(e) => {
                  e.preventDefault(); // inside a <label>, stop the click reopening the menu
                  choose(o.value);
                }}
                className={cx(
                  'flex cursor-pointer items-center justify-between gap-3 rounded-[14px] px-3 py-2.5',
                  on ? 'bg-brand-tint text-brand-dark' : focus === i ? 'bg-raised text-ink' : 'text-ink',
                )}
              >
                <span className="min-w-0">
                  <span className={cx('block truncate text-sm', on && 'font-medium')}>{o.label}</span>
                  {o.hint ? <span className="mt-0.5 block truncate text-xs text-muted">{o.hint}</span> : null}
                </span>
                {on ? <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-brand-dark" /> : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; hint?: string } & Children): React.ReactElement {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium">
      {label}
      {children}
      {hint ? <span className="text-xs font-normal text-muted">{hint}</span> : null}
    </label>
  );
}

export const inputClass = 'h-12 rounded-btn border border-line bg-raised px-3.5 text-sm font-normal text-ink focus:border-brand focus:outline-none';
export const textareaClass = 'rounded-btn border border-line bg-raised px-3.5 py-3 text-sm font-normal text-ink focus:border-brand focus:outline-none';

/* ---------- states ---------- */

/** How long ago, in words a resident reads at a glance. */
export function agoText(ms: number): string {
  const min = Math.floor(ms / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  return h === 1 ? '1 hour ago' : `${h} hours ago`;
}

/** The brand kit asks for a freshness label on every reading: when the city API last answered. */
function LiveBadge(): React.ReactElement {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);
  const at = lastLiveAt();
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px] text-muted">
      <span className="h-2 w-2 rounded-full bg-good" aria-hidden="true" />
      Live from the city API{at ? `, updated ${agoText(now - at)}` : ''}
    </span>
  );
}

export function SourceBadge({ source }: { source: DataSource }): React.ReactElement | null {
  if (source === 'live') {
    return <LiveBadge />;
  }
  if (source === 'loading') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[13px] text-muted">
        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        Loading
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-watch-bg px-2.5 py-1 text-xs font-medium text-watch">
      <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
      Sample data, city API not reachable
    </span>
  );
}

export function LoadingBlock({ lines = 4 }: { lines?: number }): React.ReactElement {
  return (
    <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: lines }, (_, i) => (
        <span key={i} className="block h-3.5 animate-pulse rounded-full bg-raised" style={{ width: i === lines - 1 ? '60%' : '100%' }} />
      ))}
    </div>
  );
}

export function ErrorBlock({ title, message, onRetry }: { title: string; message?: string; onRetry?: () => void }): React.ReactElement {
  return (
    <div className="flex flex-col gap-2.5" role="alert">
      <span className="text-[15px] font-medium">{title}</span>
      {message ? <Note>{message}</Note> : null}
      {onRetry ? (
        <div>
          <Button onClick={onRetry}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Try again
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export function EmptyBlock({ title, sub }: { title: string; sub?: string }): React.ReactElement {
  return (
    <div className="flex flex-col items-center gap-2 py-5 text-center">
      <span className="text-base font-medium">{title}</span>
      {sub ? <Note>{sub}</Note> : null}
    </div>
  );
}

/** Small "x of y" style legend swatch. */
export function Swatch({ color, dashed, label }: { color: string; dashed?: boolean; label: string }): React.ReactElement {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted">
      <span className="inline-block w-4" style={dashed ? { borderTop: `3px dashed ${color}` } : { height: 3, background: color }} />
      {label}
    </span>
  );
}

export { cx };

/* ---------- role guard ---------- */

export const activeRole = (): string => window.localStorage.getItem('smartcity.activeRole') ?? 'AMA_ADMIN';

/** Menu permissions hide a link; this also stops someone opening the address directly. */
export function Allowed({ roles, children }: { roles: readonly string[] } & Children): React.ReactElement {
  if (roles.includes(activeRole())) {
    return <>{children}</>;
  }
  return (
    <div className="flex max-w-xl flex-col gap-2 rounded-card border border-line p-6 font-sans text-ink" role="alert">
      <span className="text-[15px] font-medium">This page is not open to your role</span>
      <Note>Ask an AMA administrator if you need it. Your role decides what you can see and approve.</Note>
    </div>
  );
}

/** Every remote's App renders inside this, which scopes the remote's Tailwind build (see tailwind.config.js). */
export function RemoteRoot({ children }: Children): React.ReactElement {
  // Residents can pick the brand kit's dark theme in Me; dark.css remaps the colour tokens under .sca-dark.
  const dark = useResidentDark();
  return (
    <div className="sca-mf font-sans text-ink">
      <div className={dark ? 'sca-dark' : undefined} data-theme={dark ? 'dark' : 'light'}>
        {children}
      </div>
    </div>
  );
}
