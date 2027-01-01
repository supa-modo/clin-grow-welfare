import React, { forwardRef, useId } from "react";
import clsx from "clsx";
import { twMerge } from "tailwind-merge";

/** Text-like types only. Dates have their own picker, see DateInput. */
type FloatingLabelInputType =
  | "text"
  | "email"
  | "password"
  | "tel"
  | "url"
  | "search"
  | "number";

export type FloatingLabelInputProps = Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "type"
> & {
  /** Sits inside the empty field, then moves up onto the border. */
  label: string;
  /**
   * Keeps the label on the border at all times, so the placeholder shows even
   * while the field is empty and not focused. Off by default.
   */
  alwaysFloat?: boolean;
  type?: FloatingLabelInputType;
  labelClassName?: string;
  error?: string;
  helperText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  onClickRightIcon?: () => void;
  rightIconAriaLabel?: string;
  wrapperClassName?: string;
};

/** White down to just past the border, so any field fill shows below it. */
const NOTCH =
  "bg-[linear-gradient(to_bottom,white_calc(50%+3px),transparent_0)]";

/**
 * Same field as Input, but the label doubles as the placeholder and moves up
 * onto the border. The label position comes from CSS alone, so it also follows
 * autofill and form resets. Place it on a white surface.
 */
const FloatingLabelInput = forwardRef<
  HTMLInputElement,
  FloatingLabelInputProps
>(
  (
    {
      label,
      alwaysFloat = false,
      type = "text",
      labelClassName,
      error,
      helperText,
      leftIcon,
      rightIcon,
      onClickRightIcon,
      rightIconAriaLabel = "Input action",
      wrapperClassName,
      className,
      // :placeholder-shown needs a placeholder to be present at all times.
      placeholder = " ",
      id,
      "aria-describedby": describedBy,
      ...props
    },
    ref,
  ) => {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const messageId = `${inputId}-message`;
    const message = error || helperText;

    return (
      <div className={clsx("w-full", wrapperClassName)}>
        <div className="relative">
          <input
            {...props}
            ref={ref}
            id={inputId}
            type={type}
            placeholder={placeholder}
            aria-invalid={error ? true : undefined}
            aria-describedby={
              clsx(describedBy, message && messageId) || undefined
            }
            className={twMerge(
              clsx(
                "peer w-full rounded-[0.6rem] border px-4 py-2 text-sm transition-all duration-300",
                "focus:border-primary-600 focus:outline-none focus:ring-1 focus:ring-primary-600",
                "placeholder:font-normal",
                // The placeholder shows only once the label has moved out of its way.
                alwaysFloat
                  ? "placeholder:text-gray-400"
                  : "placeholder:text-transparent focus:placeholder:text-gray-400",
                "disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-ink-500",
                leftIcon && "pl-11",
                rightIcon && "pr-11",
                error
                  ? "border-red-400 bg-red-50 text-red-900"
                  : "border-gray-400/70 bg-white text-ink-900",
                className,
              ),
            )}
          />

          {leftIcon ? (
            <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-ink-500">
              {leftIcon}
            </span>
          ) : null}

          <label
            htmlFor={inputId}
            className={clsx(
              "pointer-events-none absolute left-2.5 top-0 max-w-[calc(100%-1.25rem)] origin-left rounded -translate-y-1/2 scale-[0.86] truncate px-1 text-[0.8rem] lg:text-sm leading-5",
              NOTCH,
              "transition-all duration-150 ease-out motion-reduce:transition-none",
              // Resting inside the empty field. The focus and autofill rules lift it again.
              !alwaysFloat && [
                "peer-placeholder-shown:top-1/2 peer-placeholder-shown:scale-100 peer-placeholder-shown:bg-none",
                "peer-autofill:top-0 peer-autofill:scale-[0.86] peer-autofill:bg-[linear-gradient(to_bottom,white_calc(50%+3px),transparent_0)]",
                "peer-focus:top-0 peer-focus:scale-[0.86] peer-focus:bg-[linear-gradient(to_bottom,white_calc(50%+3px),transparent_0)]",
                leftIcon &&
                  "peer-placeholder-shown:left-10 peer-autofill:left-2.5 peer-focus:left-2.5",
                rightIcon &&
                  "peer-placeholder-shown:max-w-[calc(100%-5rem)] peer-focus:max-w-[calc(100%-1.25rem)]",
              ],
              error
                ? "text-red-600"
                : "text-ink-500 peer-focus:text-primary-700",
              labelClassName,
            )}
          >
            {label}
            {props.required ? (
              <span className="ml-1 text-red-600" aria-hidden="true">
                *
              </span>
            ) : null}
          </label>

          {rightIcon && onClickRightIcon ? (
            <button
              type="button"
              onClick={onClickRightIcon}
              disabled={props.disabled}
              aria-label={rightIconAriaLabel}
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-[0.6rem] text-ink-500 hover:text-ink-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-500"
            >
              {rightIcon}
            </button>
          ) : rightIcon ? (
            <span className="pointer-events-none absolute inset-y-0 right-0 flex w-11 items-center justify-center text-ink-500">
              {rightIcon}
            </span>
          ) : null}
        </div>

        {error ? (
          <p
            id={messageId}
            className="mt-1.5 pl-2 text-[0.8rem] lg:text-xs font-medium text-red-600"
          >
            {error}
          </p>
        ) : helperText ? (
          <p
            id={messageId}
            className="mt-1.5 text-[0.8rem] lg:text-sm text-ink-500"
          >
            {helperText}
          </p>
        ) : null}
      </div>
    );
  },
);

FloatingLabelInput.displayName = "FloatingLabelInput";

export default FloatingLabelInput;
