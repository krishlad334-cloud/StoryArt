'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Clock, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface GalleryDatePickerProps {
  value: string;
  onChange: (value: string) => void;
  mode?: 'date' | 'datetime';
  placeholder?: string;
  ariaLabel?: string;
  required?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  highlightRangeStart?: string;
  highlightRangeEnd?: string;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULL_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toYmd(year: number, month: number, day: number): string {
  return `${year}-${pad2(month + 1)}-${pad2(day)}`;
}

function parseValue(value: string, mode: 'date' | 'datetime') {
  if (!value) return null;
  const [datePart, timePart] = value.split('T');
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart || '');
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;

  let hour = 12;
  let minute = 0;
  if (mode === 'datetime' && timePart) {
    const tMatch = /^(\d{2}):(\d{2})/.exec(timePart);
    if (tMatch) {
      hour = Math.min(23, Math.max(0, Number(tMatch[1])));
      minute = Math.min(59, Math.max(0, Number(tMatch[2])));
    }
  }
  return { year, month, day, hour, minute, ymd: toYmd(year, month, day) };
}

function formatTriggerDisplay(value: string, mode: 'date' | 'datetime'): string {
  const parsed = parseValue(value, mode);
  if (!parsed) return '';
  const base = `${pad2(parsed.day)} ${MONTHS[parsed.month]} ${parsed.year}`;
  if (mode === 'datetime') {
    const suffix = parsed.hour >= 12 ? 'PM' : 'AM';
    const hour12 = parsed.hour % 12 || 12;
    return `${base} · ${pad2(hour12)}:${pad2(parsed.minute)} ${suffix}`;
  }
  return base;
}

export function GalleryDatePicker({
  value,
  onChange,
  mode = 'date',
  placeholder = 'Select date',
  ariaLabel,
  required = false,
  size = 'md',
  className,
  highlightRangeStart,
  highlightRangeEnd,
}: GalleryDatePickerProps) {
  const parsed = useMemo(() => parseValue(value, mode), [value, mode]);
  const today = useMemo(() => new Date(), []);
  const todayYmd = toYmd(today.getFullYear(), today.getMonth(), today.getDate());

  const [open, setOpen] = useState(false);
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const [viewYear, setViewYear] = useState(() => parsed?.year ?? today.getFullYear());
  const [viewMonth, setViewMonth] = useState(() => parsed?.month ?? today.getMonth());
  const [alignRight, setAlignRight] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const dialogId = useId();

  useEffect(() => {
    if (parsed) {
      setViewYear(parsed.year);
      setViewMonth(parsed.month);
    }
  }, [parsed]);

  useEffect(() => {
    if (!open) return;

    const handleOutside = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
        setMonthPickerOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        setMonthPickerOpen(false);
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
    if (!open && rootRef.current) {
      const rect = rootRef.current.getBoundingClientRect();
      const spaceRight = window.innerWidth - rect.left;
      const spaceBelow = window.innerHeight - rect.bottom;
      setAlignRight(spaceRight < 320 && rect.right > 310);
      setOpenUpward(spaceBelow < 350 && rect.top > spaceBelow);
      if (parsed) {
        setViewYear(parsed.year);
        setViewMonth(parsed.month);
      }
      setMonthPickerOpen(false);
    }
    setOpen((prev) => !prev);
  };

  const calendarCells = useMemo(() => {
    const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();

    const cells: Array<{
      year: number;
      month: number;
      day: number;
      inMonth: boolean;
      ymd: string;
    }> = [];

    for (let i = firstDayOfWeek - 1; i >= 0; i -= 1) {
      const d = prevMonthDays - i;
      const prevDate = new Date(viewYear, viewMonth - 1, d);
      cells.push({
        year: prevDate.getFullYear(),
        month: prevDate.getMonth(),
        day: d,
        inMonth: false,
        ymd: toYmd(prevDate.getFullYear(), prevDate.getMonth(), d),
      });
    }

    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push({
        year: viewYear,
        month: viewMonth,
        day: d,
        inMonth: true,
        ymd: toYmd(viewYear, viewMonth, d),
      });
    }

    let nextDay = 1;
    while (cells.length < 42) {
      const nextDate = new Date(viewYear, viewMonth + 1, nextDay);
      cells.push({
        year: nextDate.getFullYear(),
        month: nextDate.getMonth(),
        day: nextDay,
        inMonth: false,
        ymd: toYmd(nextDate.getFullYear(), nextDate.getMonth(), nextDay),
      });
      nextDay += 1;
    }

    return cells;
  }, [viewYear, viewMonth]);

  const emitDate = (ymd: string, hour = parsed?.hour ?? 12, minute = parsed?.minute ?? 0) => {
    if (mode === 'datetime') {
      onChange(`${ymd}T${pad2(hour)}:${pad2(minute)}`);
    } else {
      onChange(ymd);
    }
  };

  const handleSelectDay = (cell: { year: number; month: number; day: number; ymd: string }) => {
    setViewYear(cell.year);
    setViewMonth(cell.month);
    emitDate(cell.ymd);
    if (mode === 'date') {
      setOpen(false);
    }
  };

  const stepMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const handleToday = () => {
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    emitDate(todayYmd, today.getHours(), today.getMinutes());
    if (mode === 'date') {
      setOpen(false);
    }
  };

  const sizeClasses: Record<NonNullable<GalleryDatePickerProps['size']>, string> = {
    sm: 'h-9 px-2.5 text-xs',
    md: 'h-10 px-3 text-xs',
    lg: 'h-11 px-3 text-xs sm:text-sm',
  };

  const formattedLabel = formatTriggerDisplay(value, mode);
  const currentHour = parsed?.hour ?? 12;
  const currentMinute = parsed?.minute ?? 0;

  const CalendarPanel = (
    <div
      id={dialogId}
      role="dialog"
      aria-label={ariaLabel || 'Calendar picker'}
      className="w-full max-w-[324px] rounded-[4px] border border-border bg-[#FBF9F4] p-3.5 text-xs shadow-elevated sm:w-[308px]"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Calendar Header */}
      <div className="flex items-center justify-between gap-2 border-b border-border/70 pb-2.5">
        <button
          type="button"
          onClick={() => stepMonth(-1)}
          aria-label="Previous month"
          className="flex h-8 w-8 items-center justify-center rounded-[3px] border border-border/80 bg-white text-brown transition-colors hover:bg-champagne/60"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => setMonthPickerOpen((v) => !v)}
          className="rounded-[3px] px-2.5 py-1 font-serif text-base font-semibold text-brown transition-colors hover:bg-champagne/60"
        >
          {FULL_MONTHS[viewMonth]} {viewYear}
        </button>

        <button
          type="button"
          onClick={() => stepMonth(1)}
          aria-label="Next month"
          className="flex h-8 w-8 items-center justify-center rounded-[3px] border border-border/80 bg-white text-brown transition-colors hover:bg-champagne/60"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {monthPickerOpen ? (
        <div className="py-2.5 space-y-2.5">
          <div className="flex items-center justify-between rounded-[3px] border border-border bg-white px-2.5 py-1.5">
            <button
              type="button"
              onClick={() => setViewYear((y) => y - 1)}
              aria-label="Previous year"
              className="rounded-[2px] p-1 text-brown hover:bg-champagne/60"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="font-semibold text-brown">{viewYear}</span>
            <button
              type="button"
              onClick={() => setViewYear((y) => y + 1)}
              aria-label="Next year"
              className="rounded-[2px] p-1 text-brown hover:bg-champagne/60"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {MONTHS.map((m, idx) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setViewMonth(idx);
                  setMonthPickerOpen(false);
                }}
                className={cn(
                  'rounded-[3px] border py-2 text-xs font-medium transition-colors',
                  idx === viewMonth
                    ? 'border-brown bg-brown text-ivory'
                    : 'border-border/70 bg-white text-brown hover:bg-champagne/60'
                )}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <>
          {/* Weekday Headers */}
          <div className="mt-2.5 grid grid-cols-7 gap-1 text-center text-[10px] font-semibold uppercase tracking-wider text-brown-muted">
            {WEEKDAYS.map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          {/* Days Grid */}
          <div className="mt-1 grid grid-cols-7 gap-1">
            {calendarCells.map((cell) => {
              const isSelected = parsed?.ymd === cell.ymd;
              const isToday = todayYmd === cell.ymd;
              const inSelectedRange =
                Boolean(highlightRangeStart && highlightRangeEnd) &&
                highlightRangeStart! <= highlightRangeEnd! &&
                cell.ymd >= highlightRangeStart! &&
                cell.ymd <= highlightRangeEnd!;

              return (
                <button
                  key={cell.ymd}
                  type="button"
                  onClick={() => handleSelectDay(cell)}
                  className={cn(
                    'flex h-9 w-full items-center justify-center rounded-[3px] text-xs tabular-nums transition-colors',
                    isSelected
                      ? 'bg-brown font-semibold text-ivory shadow-xs'
                      : inSelectedRange
                      ? 'bg-champagne/80 font-medium text-brown hover:bg-champagne'
                      : cell.inMonth
                      ? 'text-brown hover:bg-champagne/55'
                      : 'text-brown-soft/50 hover:bg-champagne/35',
                    isToday && !isSelected && 'ring-1 ring-inset ring-terracotta font-semibold'
                  )}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>
        </>
      )}

      {/* Time Picker (for datetime auctions) */}
      {mode === 'datetime' && (
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/70 pt-2.5">
          <span className="flex items-center gap-1 text-[11px] font-medium text-brown-muted">
            <Clock className="h-3.5 w-3.5 text-terracotta" />
            Time
          </span>
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min={0}
              max={23}
              aria-label="Hour"
              value={pad2(currentHour)}
              onChange={(e) => {
                const h = Math.min(23, Math.max(0, Number(e.target.value) || 0));
                emitDate(parsed?.ymd || todayYmd, h, currentMinute);
              }}
              className="h-8 w-12 rounded-[3px] border border-border bg-white text-center text-xs font-semibold tabular-nums text-brown focus:border-brown focus:outline-none"
            />
            <span className="font-bold text-brown-muted">:</span>
            <input
              type="number"
              min={0}
              max={59}
              aria-label="Minute"
              value={pad2(currentMinute)}
              onChange={(e) => {
                const m = Math.min(59, Math.max(0, Number(e.target.value) || 0));
                emitDate(parsed?.ymd || todayYmd, currentHour, m);
              }}
              className="h-8 w-12 rounded-[3px] border border-border bg-white text-center text-xs font-semibold tabular-nums text-brown focus:border-brown focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* Footer Quick Actions */}
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/70 pt-2.5">
        {!required ? (
          <button
            type="button"
            onClick={() => {
              onChange('');
              setOpen(false);
            }}
            className="inline-flex h-8 items-center gap-1 rounded-[3px] px-2.5 text-[11px] font-medium text-brown-muted hover:bg-champagne/50 hover:text-brown"
          >
            <X className="h-3 w-3" /> Clear
          </button>
        ) : (
          <span />
        )}

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleToday}
            className="h-8 rounded-[3px] border border-border bg-white px-3 text-[11px] font-semibold text-brown hover:bg-champagne/50"
          >
            Today
          </button>
          {mode === 'datetime' && (
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="h-8 rounded-[3px] bg-brown px-3 text-[11px] font-semibold text-ivory hover:bg-brown-deep"
            >
              Done
            </button>
          )}
        </div>
      </div>
    </div>
  );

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
        aria-label={ariaLabel || placeholder}
        aria-expanded={open}
        aria-controls={dialogId}
        onClick={toggleOpen}
        className={cn(
          'flex w-full items-center justify-between gap-2 rounded-[3px] border bg-white text-left font-medium transition-colors focus-visible:outline-none focus-visible:border-brown focus-visible:ring-1 focus-visible:ring-brown/20',
          open ? 'border-brown ring-1 ring-brown/15' : 'border-border hover:border-brown/45',
          formattedLabel ? 'text-brown' : 'text-brown-soft',
          sizeClasses[size]
        )}
      >
        <span className="min-w-0 flex-1 truncate tabular-nums">
          {formattedLabel || placeholder}
        </span>
        <CalendarIcon className="h-4 w-4 shrink-0 text-brown-muted" />
      </button>

      <AnimatePresence>
        {open && (
          <>
            {/* Mobile Centered App Sheet Calendar (prevents right/left viewport clipping on 320px-639px) */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.14 }}
              onClick={() => setOpen(false)}
              className="fixed inset-0 z-[85] flex items-center justify-center bg-brown/40 p-3 backdrop-blur-xs sm:hidden"
            >
              {CalendarPanel}
            </motion.div>

            {/* Tablet & Desktop Anchored Popover */}
            <motion.div
              initial={{ opacity: 0, y: openUpward ? 4 : -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: openUpward ? 4 : -4 }}
              transition={{ duration: 0.14 }}
              className={cn(
                'hidden sm:block sm:absolute sm:z-50',
                alignRight ? 'sm:right-0' : 'sm:left-0',
                openUpward ? 'sm:bottom-full sm:mb-1.5' : 'sm:top-full sm:mt-1.5'
              )}
            >
              {CalendarPanel}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

