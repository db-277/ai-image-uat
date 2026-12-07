import { Children, isValidElement, useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, ChevronDown } from 'lucide-react';

interface SelectFieldProps {
  value?: string;
  onChange?: (e: { target: { value: string } }) => void;
  children: ReactNode;
  className?: string;
  wrapperClassName?: string;
  disabled?: boolean;
}

interface ParsedOption {
  value: string;
  label: string;
}

/**
 * Clean custom light-studio dropdown that reads <option> children
 * without native <select> browser/OS rendering quirks.
 */
export function SelectField({
  value,
  onChange,
  children,
  className = '',
  wrapperClassName = '',
  disabled = false,
}: SelectFieldProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const extractText = (node: ReactNode): string => {
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (Array.isArray(node)) return node.map(extractText).join('');
    return '';
  };

  const options: ParsedOption[] = [];
  Children.forEach(children, (child) => {
    if (isValidElement<{ value?: string | number; children?: ReactNode }>(child) && child.type === 'option') {
      const textLabel = extractText(child.props.children);
      const optVal = child.props.value !== undefined ? String(child.props.value) : textLabel;
      const optLabel = textLabel || optVal;
      options.push({ value: optVal, label: optLabel });
    }
  });

  const selectedOption = options.find((o) => o.value === value) || options[0];

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  return (
    <div ref={containerRef} className={`relative w-full ${wrapperClassName}`}>
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`flex h-10 w-full items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 text-left text-[13px] text-zinc-900 outline-none transition-colors hover:border-zinc-300 focus:border-zinc-900 focus:bg-white disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
      >
        <span className="truncate">{selectedOption?.label ?? ''}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-zinc-400 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 right-0 z-40 mt-1.5 max-h-64 overflow-y-auto rounded-xl border border-zinc-200 bg-white p-1.5 shadow-lg"
        >
          {options.map((opt) => {
            const isSelected = opt.value === selectedOption?.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange?.({ target: { value: opt.value } });
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-[13px] transition-colors ${
                  isSelected
                    ? 'bg-zinc-100 font-medium text-zinc-900'
                    : 'text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900'
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-zinc-900" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
