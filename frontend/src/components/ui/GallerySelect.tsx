'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown, Search, X } from 'lucide-react';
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
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyMessage?: string;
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
  searchable = false,
  searchPlaceholder = 'Search...',
  emptyMessage = 'No options available',
  size = 'lg',
  className,
  triggerClassName,
  menuClassName,
}: GallerySelectProps) {
  const [open, setOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const [focusedIdx, setFocusedIdx] = useState(-1);
  const [searchQuery, setSearchQuery] = useState('');
  const [showAllOptions, setShowAllOptions] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();

  const INITIAL_RENDER_CAP = 120;

  const filteredOptions = useMemo(() => {
    if (!searchable || !searchQuery.trim()) return options;
    const query = searchQuery.trim().toLowerCase();
    const startsWith: GallerySelectOption[] = [];
    const contains: GallerySelectOption[] = [];
    for (const opt of options) {
      const labelLower = opt.label.toLowerCase();
      if (labelLower.startsWith(query)) {
        startsWith.push(opt);
      } else if (labelLower.includes(query)) {
        contains.push(opt);
      }
    }
    return [...startsWith, ...contains];
  }, [options, searchable, searchQuery]);

  const hasHiddenOverflow =
    !showAllOptions && !searchQuery.trim() && filteredOptions.length > 150;

  const visibleOptions = useMemo(() => {
    if (!hasHiddenOverflow) return filteredOptions;
    const sliced = filteredOptions.slice(0, INITIAL_RENDER_CAP);
    if (value && !sliced.some((opt) => opt.value === value)) {
      const selected = filteredOptions.find((opt) => opt.value === value);
      if (selected) return [selected, ...sliced.slice(0, INITIAL_RENDER_CAP - 1)];
    }
    return sliced;
  }, [filteredOptions, hasHiddenOverflow, value]);

  const optionIndexByValue = useMemo(() => {
    const map = new Map<string, number>();
    visibleOptions.forEach((opt, idx) => map.set(opt.value, idx));
    return map;
  }, [visibleOptions]);

  const selectedOption = options.find((opt) => opt.value === value);
  const selectedFilteredIndex = visibleOptions.findIndex((opt) => opt.value === value);

  const closeMenu = () => {
    setOpen(false);
    setSearchQuery('');
    setShowAllOptions(false);
    setFocusedIdx(-1);
  };

  useEffect(() => {
    if (!open) return;

    const handleOutside = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        closeMenu();
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeMenu();
      }
    };

    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  useEffect(() => {
    if (open && searchable) {
      const frame = requestAnimationFrame(() => {
        searchInputRef.current?.focus({ preventScroll: true });
      });
      return () => cancelAnimationFrame(frame);
    }
    return undefined;
  }, [open, searchable]);

  const toggleOpen = () => {
    if (disabled) return;
    if (!open && rootRef.current) {
      const rect = rootRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      setOpenUpward(spaceBelow < 260 && rect.top > spaceBelow);
      setSearchQuery('');
      setFocusedIdx(selectedFilteredIndex >= 0 ? selectedFilteredIndex : 0);
      setOpen(true);
    } else {
      closeMenu();
    }
  };

  const handleOptionNavKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement | HTMLInputElement>
  ) => {
    if (disabled) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!open) {
        toggleOpen();
      } else if (visibleOptions.length > 0) {
        setFocusedIdx((idx) => (idx + 1) % visibleOptions.length);
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) {
        toggleOpen();
      } else if (visibleOptions.length > 0) {
        setFocusedIdx((idx) => (idx - 1 + visibleOptions.length) % visibleOptions.length);
      }
    } else if (event.key === 'Enter' && open) {
      const targetOption = visibleOptions[focusedIdx >= 0 ? focusedIdx : 0];
      if (targetOption) {
        event.preventDefault();
        onChange(targetOption.value);
        closeMenu();
      }
    } else if (event.key === ' ' && event.currentTarget.tagName === 'BUTTON') {
      if (open && focusedIdx >= 0 && visibleOptions[focusedIdx]) {
        event.preventDefault();
        onChange(visibleOptions[focusedIdx].value);
        closeMenu();
      }
    }
  };

  const heightClasses: Record<NonNullable<GallerySelectProps['size']>, string> = {
    sm: 'h-9 px-2.5 text-xs',
    md: 'h-10 px-2.5 text-xs',
    lg: 'h-11 px-3 text-xs sm:text-sm',
  };

  const hasGroups = visibleOptions.some((opt) => Boolean(opt.group));
  const groupedSections: Array<{ group?: string; items: GallerySelectOption[] }> = [];
  if (hasGroups) {
    for (const opt of visibleOptions) {
      const last = groupedSections[groupedSections.length - 1];
      if (!last || last.group !== opt.group) {
        groupedSections.push({ group: opt.group, items: [opt] });
      } else {
        last.items.push(opt);
      }
    }
  } else {
    groupedSections.push({ items: visibleOptions });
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
        onKeyDown={handleOptionNavKeyDown}
        className={cn(
          'flex w-full items-center justify-between gap-2 rounded-[3px] border bg-white text-left font-medium transition-colors focus-visible:outline-none focus-visible:border-brown focus-visible:ring-1 focus-visible:ring-brown/20 disabled:cursor-not-allowed disabled:bg-ivory/70 disabled:opacity-65',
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
            {searchable && (
              <div className="sticky top-0 z-10 border-b border-border bg-[#FBF9F4] p-2">
                <div className="relative flex items-center">
                  <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-brown-muted" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setFocusedIdx(0);
                    }}
                    onKeyDown={handleOptionNavKeyDown}
                    placeholder={searchPlaceholder}
                    aria-label={searchPlaceholder}
                    className="h-9 w-full rounded-[3px] border border-border bg-white pl-8 pr-7 text-base text-brown placeholder:text-brown-soft focus:border-brown focus:outline-none sm:h-8 sm:text-xs"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setFocusedIdx(0);
                        searchInputRef.current?.focus({ preventScroll: true });
                      }}
                      aria-label="Clear search"
                      className="absolute right-2 rounded-full p-0.5 text-brown-muted hover:text-brown"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )}

            {filteredOptions.length === 0 ? (
              <div className="px-3 py-2.5 text-xs text-brown-muted">
                {searchQuery.trim() ? `No match for "${searchQuery.trim()}"` : emptyMessage}
              </div>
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
                    const optionIdx = optionIndexByValue.get(opt.value) ?? -1;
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
                          closeMenu();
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

            {hasHiddenOverflow && (
              <div className="border-t border-border bg-ivory/70 px-3 py-2 text-center">
                <button
                  type="button"
                  onClick={() => setShowAllOptions(true)}
                  className="text-[11px] font-semibold text-terracotta underline underline-offset-2 hover:text-brown"
                >
                  Showing {visibleOptions.length} of {filteredOptions.length} · Search above or
                  Show all
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
