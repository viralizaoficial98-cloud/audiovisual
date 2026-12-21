"use client";

import { useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";
import { Select } from "@/components/ui/Select";

type Base = { label: string; error?: string; hint?: ReactNode; className?: string; optional?: boolean };

function Wrap({ id, label, error, hint, className, optional, children }: Base & { id: string; children: ReactNode }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="field-label">
        {label}
        {optional && <span className="field-optional ml-1 font-normal tracking-normal normal-case">(opcional)</span>}
      </label>
      {children}
      {error ? (
        <p id={`${id}-err`} className="field-error mt-1.5 text-xs" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="field-hint mt-1.5 text-xs">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function TextField({ label, error, hint, className, optional, ...props }: Base & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <Wrap id={id} label={label} error={error} hint={hint} className={className} optional={optional}>
      <input id={id} className="field" aria-invalid={!!error} aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined} {...props} />
    </Wrap>
  );
}

export function SelectField({
  label,
  error,
  hint,
  className,
  optional,
  options,
  placeholder,
  optionLabels,
  name,
  value,
  onChange,
  disabled,
}: Base & {
  name: string;
  options: string[];
  placeholder?: string;
  optionLabels?: Record<string, string>;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const labelId = `${id}-label`;
  return (
    <div className={className}>
      <span id={labelId} className="field-label">
        {label}
        {optional && <span className="field-optional ml-1 font-normal tracking-normal normal-case">(opcional)</span>}
      </span>
      <Select
        id={id}
        name={name}
        labelledBy={labelId}
        options={options.map((o) => ({ value: o, label: optionLabels?.[o] ?? o }))}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        invalid={!!error}
        disabled={disabled}
        describedBy={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
      />
      {error ? (
        <p id={`${id}-err`} className="field-error mt-1.5 text-xs" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="field-hint mt-1.5 text-xs">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function TextArea({ label, error, hint, className, optional, ...props }: Base & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <Wrap id={id} label={label} error={error} hint={hint} className={className} optional={optional}>
      <textarea id={id} className="field min-h-28 resize-y" aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined} {...props} />
    </Wrap>
  );
}
