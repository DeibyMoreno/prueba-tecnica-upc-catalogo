"use client";

import { useId, type InputHTMLAttributes } from "react";

export interface TextFieldProps
  extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
}

export function TextField({
  label,
  error,
  hint,
  id,
  className = "",
  ...props
}: TextFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const descriptionId = `${fieldId}-description`;
  const description = error ?? hint;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={fieldId} className="text-sm font-medium text-ink">
        {label}
      </label>
      <input
        id={fieldId}
        aria-invalid={error ? true : undefined}
        aria-describedby={description ? descriptionId : undefined}
        className={`min-h-10 w-full rounded-md border bg-surface px-3 py-2 text-sm text-ink placeholder:text-slate focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-steel disabled:cursor-not-allowed disabled:bg-paper disabled:text-slate ${error ? "border-danger" : "border-mist"} ${className}`}
        {...props}
      />
      {description ? (
        <p
          id={descriptionId}
          className={`text-xs ${error ? "text-danger" : "text-slate"}`}
        >
          {description}
        </p>
      ) : null}
    </div>
  );
}
