import React, { forwardRef } from "react";
import { clsx } from "clsx";

interface DateInputProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "type"
> {
  label?: string;
  labelClassName?: string;
  error?: string;
  helperText?: string;
  wrapperClassName?: string;
}

const DateInput = forwardRef<HTMLInputElement, DateInputProps>(
  (
    {
      label,
      labelClassName,
      error,
      helperText,
      className,
      wrapperClassName,
      ...props
    },
    ref,
  ) => {
    const generatedId = React.useId();
    const controlId = props.id ?? generatedId;
    return (
      <div className={clsx("w-full", wrapperClassName)}>
        {label && (
          <label
            htmlFor={controlId}
            className={clsx(
              "block text-[0.8125rem] lg:text-[0.875rem] font-medium text-ink-500 mb-1 pl-2",
              labelClassName,
            )}
          >
            {label}
            {props.required && <span className="text-red-500 ml-1">*</span>}
          </label>
        )}
        <div className="relative">
          <input
            ref={ref}
            type="date"
            placeholder="dd/mm/yyyy"
            className={clsx(
              "w-full pl-2 lg:pl-4 py-2 lg:py-2 rounded-[0.6rem] border transition-all duration-200 text-xs lg:text-sm",
              "focus:outline-none focus:ring-1",
              "disabled:bg-gray-100 disabled:cursor-not-allowed disabled:text-gray-500",
              "pr-6",
              error
                ? "border-red-500 focus:ring-red-500/30 bg-red-50 text-red-900 placeholder:text-red-300"
                : "border-gray-300 focus:border-primary-600 focus:ring-primary-600 bg-gray-50",
              className,
            )}
            {...props}
            id={controlId}
          />
        </div>
        {error && (
          <p className="mt-1.5 text-sm text-red-600 font-medium">{error}</p>
        )}
        {helperText && !error && (
          <p className="mt-1.5 text-sm text-gray-500">{helperText}</p>
        )}
      </div>
    );
  },
);

DateInput.displayName = "DateInput";

export default DateInput;
