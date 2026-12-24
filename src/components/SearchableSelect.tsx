import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  sublabel?: string;
}

interface SearchableSelectProps {
  value: string;
  options: SelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  onChange: (value: string, option?: SelectOption) => void;
  allowClear?: boolean;
  label?: string;
  id?: string;
}

export function SearchableSelect({
  value,
  options,
  placeholder = 'Seleccionar...',
  searchPlaceholder = 'Buscar...',
  emptyText = 'Sin coincidencias',
  onChange,
  allowClear = true,
  label,
  id,
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selected = options.find((o) => o.value === value);

  const filtered = query.trim()
    ? options.filter((o) => {
        const q = query.toLowerCase();
        return (
          o.label.toLowerCase().includes(q) ||
          (o.sublabel && o.sublabel.toLowerCase().includes(q))
        );
      })
    : options;

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 30);
    } else {
      setQuery('');
    }
  }, [open]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener('mousedown', handleOutside);
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  return (
    <div ref={containerRef} className="relative w-full">
      {label && (
        <label htmlFor={id} className="block text-xs font-medium text-[#5C6670] mb-1.5">
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        <button
          id={id}
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className="w-full min-h-[44px] px-3 py-2 text-left bg-white border border-[#D4D9DF] hover:border-[#006184]/60 focus-visible:outline-2 focus-visible:outline-[#006184] rounded-lg flex items-center justify-between gap-2 transition-colors cursor-pointer"
        >
          <span className={`truncate text-sm ${selected ? 'text-[#1B2126]' : 'text-[#87929D]'}`}>
            {selected ? selected.label : placeholder}
          </span>
          <div className="flex items-center gap-1 shrink-0">
            {allowClear && value && (
              <span
                role="button"
                tabIndex={0}
                aria-label="Limpiar selección"
                onClick={(e) => {
                  e.stopPropagation();
                  onChange('', undefined);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.stopPropagation();
                    onChange('', undefined);
                  }
                }}
                className="p-1 text-[#87929D] hover:text-[#1B2126]"
              >
                <X className="w-3.5 h-3.5" />
              </span>
            )}
            <ChevronDown className="w-4 h-4 text-[#5C6670]" />
          </div>
        </button>
      </div>

      {open && (
        <div className="absolute z-50 left-0 right-0 mt-1.5 bg-white border border-[#D4D9DF] rounded-xl shadow-lg overflow-hidden">
          <div className="p-2 border-b border-[#ECEFF2] flex items-center gap-2">
            <Search className="w-4 h-4 text-[#5C6670] shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full text-sm text-[#1B2126] placeholder:text-[#87929D] focus:outline-none py-1"
            />
          </div>
          <div className="max-h-60 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <p className="px-3 py-4 text-sm text-center text-[#5C6670]">{emptyText}</p>
            ) : (
              filtered.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      onChange(opt.value, opt);
                      setOpen(false);
                    }}
                    className={`w-full min-h-[42px] px-3 py-2 text-left flex flex-col justify-center transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#EDF5F8] text-[#004A66]'
                        : 'hover:bg-[#F5F6F7] text-[#1B2126]'
                    }`}
                  >
                    <span className="text-sm font-medium truncate">{opt.label}</span>
                    {opt.sublabel && (
                      <span className="text-xs text-[#5C6670] truncate">{opt.sublabel}</span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
