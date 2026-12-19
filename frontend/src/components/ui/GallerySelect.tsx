'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface GallerySelectOption {
  value: string;
  label: string;
  group?: string;
}

interface GallerySelectProps {
  value: string;
  onChange: (value: string) => void;
  options: GallerySelectOption[];
  placeholder?: string;
  required?: boolean;
  ariaLabel?: string;
  disabled?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  triggerClassName?: string;
  menuClassName?: string;
}

export function GallerySelect({
  value,
  onChange,
  options,
  placeholder = 'Select an option',
  required = false,
  ariaLabel,
  disabled = false,
  size = 'lg',
  className,
  triggerClassName,
  menuClassName,
}: GallerySelectProps) {
  const [open, setOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const [focusedIdx, setFocusedIdx] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  const selectedOption = options.find((opt) => opt.value === value);
  const selectedIndex = options.findIndex((opt) => opt.value === value);

  useEffect(() => {
    if (!open) return;

    const handleOutside = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const toggleOpen = () => {
    if (disabled) return;
    if (!open && rootRef.current) {
      const rect = rootRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      setOpenUpward(spaceBelow < 240 && rect.top > spaceBelow);
      setFocusedIdx(selectedIndex >= 0 ? selectedIndex : 0);
    }
    setOpen((prev) => !prev);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!open) {
        toggleOpen();
      } else {
        setFocusedIdx((idx) => (idx + 1) % Math.max(1, options.length));
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) {
        toggleOpen();
      } else {
        setFocusedIdx((idx) => (idx - 1 + options.length) % Math.max(1, options.length));
      }
    } else if (event.key === 'Enter' || event.key === ' ') {
      if (open && focusedIdx >= 0 && options[focusedIdx]) {
        event.preventDefault();
        onChange(options[focusedIdx].value);
        setOpen(false);
      }
    }
  };

  const heightClasses: Record<NonNullable<GallerySelectProps['size']>, string> = {
    sm: 'h-9 px-2.5 text-xs',
    md: 'h-10 px-2.5 text-xs',
    lg: 'h-11 px-3 text-xs sm:text-sm',
  };

  const hasGroups = options.some((opt) => Boolean(opt.group));
  const groupedSections: Array<{ group?: string; items: GallerySelectOption[] }> = [];
  if (hasGroups) {
    for (const opt of options) {
      const last = groupedSections[groupedSections.length - 1];
      if (!last || last.group !== opt.group) {
        groupedSections.push({ group: opt.group, items: [opt] });
      } else {
        last.items.push(opt);
      }
    }
  } else {
    groupedSections.push({ items: options });
  }

  return (
    <div ref={rootRef} className={cn('relative w-full', className)}>
      {required && (
        <input
          type="text"
          tabIndex={-1}
          aria-hidden="true"
          required
          value={value}
          onChange={() => undefined}
          className="pointer-events-none sr-only"
        />
      )}

      <button
        type="button"
        disabled={disabled}
        role="combobox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        onClick={toggleOpen}
        onKeyDown={handleKeyDown}
        className={cn(
          'flex w-full items-center justify-between gap-2 rounded-[3px] border bg-white text-left font-medium transition-colors focus-visible:outline-none focus-visible:border-brown focus-visible:ring-1 focus-visible:ring-brown/20 disabled:cursor-not-allowed disabled:opacity-60',
          open ? 'border-brown ring-1 ring-brown/15' : 'border-border hover:border-brown/45',
          selectedOption ? 'text-brown' : 'text-brown-soft',
          heightClasses[size],
          triggerClassName
        )}
      >
        <span className="min-w-0 flex-1 truncate">
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={cn(
            'h-4 w-4 shrink-0 text-brown-muted transition-transform duration-200',
            open && 'rotate-180 text-brown'
          )}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            id={listboxId}
            role="listbox"
            initial={{ opacity: 0, y: openUpward ? 4 : -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: openUpward ? 4 : -4 }}
            transition={{ duration: 0.14 }}
            className={cn(
              'absolute left-0 right-0 z-50 max-h-64 overflow-y-auto rounded-[4px] border border-border bg-[#FBF9F4] py-1 shadow-elevated',
              openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5',
              menuClassName
            )}
          >
            {options.length === 0 ? (
              <div className="px-3 py-2.5 text-xs text-brown-muted">No options available</div>
            ) : (
              groupedSections.map((section, sIdx) => (
                <div key={`${section.group || 'default'}-${sIdx}`}>
                  {section.group && (
                    <div className="sticky top-0 bg-ivory/95 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-brown-muted backdrop-blur-xs">
                      {section.group}
                    </div>
                  )}
                  {section.items.map((opt) => {
                    const isSelected = opt.value === value;
                    const optionIdx = options.indexOf(opt);
                    const isFocused = optionIdx === focusedIdx;
                    return (
                      <button
                        key={opt.value || '__empty__'}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onMouseEnter={() => setFocusedIdx(optionIdx)}
                        onClick={() => {
                          onChange(opt.value);
                          setOpen(false);
                        }}
                        className={cn(
                          'flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-xs transition-colors sm:py-2 sm:text-[13px]',
                          isSelected
                            ? 'bg-brown font-medium text-ivory'
                            : isFocused
                            ? 'bg-champagne/70 text-brown'
                            : 'text-brown hover:bg-champagne/55'
                        )}
                      >
                        <span className="min-w-0 flex-1 truncate">{opt.label}</span>
                        {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-ivory" />}
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
