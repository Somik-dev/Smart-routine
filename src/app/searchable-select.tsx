"use client";

import { Children, Fragment, forwardRef, isValidElement, useEffect, useId, useMemo, useRef, useState, type ChangeEvent, type InputHTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { ChevronDown, Search } from "lucide-react";

type Option = { value: string; label: string; disabled: boolean };
type OptionProps = { value?: string | number; disabled?: boolean; children?: ReactNode };
type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "value" | "defaultValue" | "type" | "size"> & {
  value?: string | number;
  defaultValue?: string | number;
  placeholder?: string;
  onChange?: (event: ChangeEvent<HTMLSelectElement>) => void;
  children?: ReactNode;
};

function labelText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(labelText).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return labelText(node.props.children);
  return "";
}

function readOptions(children: ReactNode): Option[] {
  const options: Option[] = [];
  Children.forEach(children, (child) => {
    if (!isValidElement<OptionProps>(child)) return;
    if (child.type === Fragment || child.type === "optgroup") {
      options.push(...readOptions(child.props.children));
      return;
    }
    if (child.type !== "option") return;
    const label = labelText(child.props.children).trim();
    options.push({ value: String(child.props.value ?? label), label, disabled: !!child.props.disabled });
  });
  return options;
}

const SearchableSelect = forwardRef<HTMLInputElement, Props>(function SearchableSelect({ name, value, defaultValue, onChange, onFocus, onKeyDown, onInvalid, children, required, disabled, className, id, title, placeholder, ...ariaProps }, forwardedRef) {
  const options = useMemo(() => readOptions(children), [children]);
  const controlled = value !== undefined;
  const initialValue = String(value ?? defaultValue ?? options[0]?.value ?? "");
  const [internalValue, setInternalValue] = useState(initialValue);
  const selectedValue = controlled ? String(value ?? "") : internalValue;
  const selected = options.find((option) => option.value === selectedValue);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const generatedId = useId();
  const listId = `searchable-options-${generatedId}`;
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const setInputRef = (element: HTMLInputElement | null) => {
    inputRef.current = element;
    if (typeof forwardedRef === "function") forwardedRef(element);
    else if (forwardedRef) forwardedRef.current = element;
  };
  const filtered = options.filter((option) => `${option.label} ${option.value}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const displayValue = open ? query : selected?.label ?? selectedValue;

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [open]);

  useEffect(() => {
    const form = inputRef.current?.form;
    if (!form) return;
    const reset = () => {
      if (!controlled) setInternalValue(String(defaultValue ?? options[0]?.value ?? ""));
      setQuery("");
      setOpen(false);
    };
    form.addEventListener("reset", reset);
    return () => form.removeEventListener("reset", reset);
  }, [controlled, defaultValue, options]);

  function choose(option: Option) {
    if (option.disabled) return;
    if (!controlled) setInternalValue(option.value);
    setQuery("");
    setOpen(false);
    inputRef.current?.setCustomValidity("");
    const target = { value: option.value } as HTMLSelectElement;
    onChange?.({ target, currentTarget: target } as ChangeEvent<HTMLSelectElement>);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => Math.min(index + 1, Math.max(0, filtered.length - 1)));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => Math.max(0, index - 1));
    } else if (event.key === "Enter" && open && filtered.length) {
      event.preventDefault();
      choose(filtered[Math.min(activeIndex, filtered.length - 1)]);
    } else if (event.key === "Escape") {
      setOpen(false);
      setQuery("");
    }
  }

  return <div className="searchable-select" ref={rootRef}>
    {name && <input type="hidden" name={name} value={selectedValue} disabled={disabled}/>}
    <div className="searchable-select-control">
      <Search className="searchable-select-search-icon" size={15} aria-hidden="true"/>
      <input
        ref={setInputRef}
        id={id}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && filtered.length ? `${listId}-option-${activeIndex}` : undefined}
        className={`searchable-select-input ${className ?? ""}`.trim()}
        title={title}
        placeholder={open ? "লিখে খুঁজুন…" : placeholder}
        value={displayValue}
        disabled={disabled}
        required={required && !selectedValue}
        {...ariaProps}
        onFocus={(event) => { setQuery(""); setOpen(true); setActiveIndex(0); onFocus?.(event); }}
        onChange={(event) => { setQuery(event.target.value); setOpen(true); setActiveIndex(0); if (!selectedValue) event.currentTarget.setCustomValidity(event.target.value ? "তালিকা থেকে একটি অপশন বাছুন" : ""); }}
        onKeyDown={(event) => { handleKeyDown(event); onKeyDown?.(event); }}
        onInvalid={(event) => { if (!selectedValue) event.currentTarget.setCustomValidity("তালিকা থেকে একটি অপশন বাছুন"); onInvalid?.(event); }}
      />
      <ChevronDown className="searchable-select-chevron" size={15} aria-hidden="true"/>
    </div>
    {open && !disabled && <div className="searchable-select-menu" id={listId} role="listbox">
      {filtered.length ? filtered.map((option, index) => <button
        type="button"
        role="option"
        id={`${listId}-option-${index}`}
        aria-selected={option.value === selectedValue}
        className={`searchable-select-option ${index === activeIndex ? "active" : ""}`}
        key={`${option.value}-${index}`}
        disabled={option.disabled}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => choose(option)}
      >{option.label}</button>) : <span className="searchable-select-empty">কোনো মিল পাওয়া যায়নি</span>}
    </div>}
  </div>;
});

SearchableSelect.displayName = "SearchableSelect";
export default SearchableSelect;
