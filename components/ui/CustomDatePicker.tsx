"use client";

import React, { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { cn } from "@/lib/utils";

interface CustomDatePickerProps {
  value: string; // "YYYY-MM-DD" or ""
  onChange: (value: string) => void;
  mode?: "birthday" | "future" | "recent";
  label?: React.ReactNode;
  rightSlot?: React.ReactNode;
  allowClear?: boolean;
  className?: string;
}

const MONTHS = [
  { value: "01", label: "January" },
  { value: "02", label: "February" },
  { value: "03", label: "March" },
  { value: "04", label: "April" },
  { value: "05", label: "May" },
  { value: "06", label: "June" },
  { value: "07", label: "July" },
  { value: "08", label: "August" },
  { value: "09", label: "September" },
  { value: "10", label: "October" },
  { value: "11", label: "November" },
  { value: "12", label: "December" },
];

function getDaysInMonth(yearStr: string, monthStr: string): number {
  const m = Number(monthStr);
  if (!m) return 31;
  const y = Number(yearStr) || 2000; // Leap-year safe default when year not chosen yet
  return new Date(y, m, 0).getDate();
}

function parseParts(val: string): { year: string; month: string; day: string } {
  if (!val || !/^\d{4}-\d{2}-\d{2}$/.test(val)) {
    return { year: "", month: "", day: "" };
  }
  const [year, month, day] = val.split("-");
  return { year, month, day };
}

/**
 * Custom editorial Month / Day / Year selector that never renders blank on iOS Safari
 * and replaces native <input type="date"> across keep27.
 */
export function CustomDatePicker({
  value,
  onChange,
  mode = "birthday",
  label,
  rightSlot,
  allowClear = true,
  className,
}: CustomDatePickerProps) {
  const initial = parseParts(value);
  const [year, setYear] = useState(initial.year);
  const [month, setMonth] = useState(initial.month);
  const [day, setDay] = useState(initial.day);

  // Sync only when external value changes to a different concrete value
  useEffect(() => {
    const next = parseParts(value);
    if (value) {
      setYear(next.year);
      setMonth(next.month);
      setDay(next.day);
    }
  }, [value]);

  const yearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const years: Array<{ value: string; label: string }> = [];
    if (mode === "birthday") {
      for (let y = currentYear; y >= 1925; y--) {
        years.push({ value: String(y), label: String(y) });
      }
    } else if (mode === "future") {
      for (let y = currentYear; y <= currentYear + 10; y++) {
        years.push({ value: String(y), label: String(y) });
      }
    } else {
      for (let y = currentYear + 1; y >= currentYear - 5; y--) {
        years.push({ value: String(y), label: String(y) });
      }
    }
    return years;
  }, [mode]);

  const maxDays = getDaysInMonth(year, month);

  const dayOptions = useMemo(() => {
    return Array.from({ length: maxDays }, (_, i) => {
      const d = String(i + 1).padStart(2, "0");
      return { value: d, label: String(i + 1) };
    });
  }, [maxDays]);

  const commitIfComplete = (nextYear: string, nextMonth: string, nextDay: string) => {
    if (!nextYear || !nextMonth || !nextDay) return;
    const clampedMax = getDaysInMonth(nextYear, nextMonth);
    const safeDay = String(Math.min(Number(nextDay), clampedMax)).padStart(2, "0");
    if (safeDay !== nextDay) {
      setDay(safeDay);
    }
    onChange(`${nextYear}-${nextMonth}-${safeDay}`);
  };

  const handleMonthChange = (m: string) => {
    const clampedMax = getDaysInMonth(year, m);
    const safeDay = day ? String(Math.min(Number(day), clampedMax)).padStart(2, "0") : "";
    setMonth(m);
    if (safeDay !== day) setDay(safeDay);
    commitIfComplete(year, m, safeDay);
  };

  const handleDayChange = (d: string) => {
    setDay(d);
    commitIfComplete(year, month, d);
  };

  const handleYearChange = (y: string) => {
    const clampedMax = getDaysInMonth(y, month);
    const safeDay = day ? String(Math.min(Number(day), clampedMax)).padStart(2, "0") : "";
    setYear(y);
    if (safeDay !== day) setDay(safeDay);
    commitIfComplete(y, month, safeDay);
  };

  const handleClear = () => {
    setYear("");
    setMonth("");
    setDay("");
    onChange("");
  };

  const hasAny = Boolean(year || month || day);

  return (
    <div className={cn("w-full", className)}>
      {(label || rightSlot || (allowClear && hasAny)) && (
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <div className="text-[12px] font-medium text-neutral-500">{label}</div>
          <div className="flex items-center gap-2">
            {rightSlot}
            {allowClear && hasAny && (
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex cursor-pointer items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-medium text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-[#111111]"
              >
                <X className="h-3 w-3" strokeWidth={1.6} />
                Clear
              </button>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-12 gap-2">
        <div className="col-span-5">
          <CustomDropdown
            value={month}
            options={MONTHS}
            onChange={handleMonthChange}
            placeholder="Month"
            buttonClassName="h-10 bg-[#FAFAFA] hover:bg-white text-[13px] px-2.5"
          />
        </div>
        <div className="col-span-3">
          <CustomDropdown
            value={day}
            options={dayOptions}
            onChange={handleDayChange}
            placeholder="Day"
            buttonClassName="h-10 bg-[#FAFAFA] hover:bg-white text-[13px] tabular-nums px-2.5"
          />
        </div>
        <div className="col-span-4">
          <CustomDropdown
            value={year}
            options={yearOptions}
            onChange={handleYearChange}
            placeholder="Year"
            buttonClassName="h-10 bg-[#FAFAFA] hover:bg-white text-[13px] tabular-nums px-2.5"
          />
        </div>
      </div>
    </div>
  );
}
