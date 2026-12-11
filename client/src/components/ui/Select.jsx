import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

/**
 * Custom dropdown (replaces the native <select> list, whose highlight colour
 * can't be styled). Usage:
 *   <Select value={id} onChange={(id) => ...} options={[{ value, label }]} />
 * tone="dark" is for use on the gradient PageHeader banner.
 */
export function Select({
  value,
  onChange,
  options = [],
  placeholder = 'Select...',
  ariaLabel,
  tone = 'light',
  className = '',
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const ref = useRef(null);
  const selectedIndex = options.findIndex((o) => o.value === value);
  const selected = options[selectedIndex];

  useEffect(() => {
    const onDoc = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const toggle = () => {
    setActive(selectedIndex);
    setOpen((v) => !v);
  };
  const choose = (v) => {
    onChange(v);
    setOpen(false);
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      setOpen(false);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        toggle();
        return;
      }
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((i) => (i + step + options.length) % options.length);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (open && active >= 0 && options[active]) choose(options[active].value);
      else toggle();
    }
  };

  const triggerTone =
    tone === 'dark'
      ? 'border-white/30 bg-white/15 text-white hover:bg-white/25'
      : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300';

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={toggle}
        onKeyDown={onKeyDown}
        className={`flex w-full min-w-48 items-center justify-between gap-3 rounded-xl border px-3.5 py-2 text-sm font-medium shadow-sm backdrop-blur transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 ${triggerTone}`}
      >
        <span className="truncate">{selected ? selected.label : placeholder}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open ? (
        <ul
          role="listbox"
          className="animate-pop-in absolute right-0 z-50 mt-2 max-h-64 min-w-full origin-top overflow-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xl shadow-slate-900/10"
        >
          {options.map((o, i) => {
            const isSel = o.value === value;
            return (
              <li
                key={o.value}
                role="option"
                aria-selected={isSel}
                onMouseEnter={() => setActive(i)}
                onClick={() => choose(o.value)}
                className={`flex cursor-pointer items-center justify-between gap-3 whitespace-nowrap rounded-lg px-3 py-2 text-sm transition-colors ${
                  isSel ? 'font-semibold text-slate-900' : 'text-slate-600'
                } ${active === i ? 'bg-slate-100' : ''}`}
              >
                <span>{o.label}</span>
                {isSel ? <Check className="h-4 w-4 text-emerald-600" /> : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
