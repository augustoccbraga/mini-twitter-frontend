import {
  EyeIcon,
  EyeSlashIcon,
} from "@heroicons/react/24/outline";
import {
  forwardRef,
  useId,
  useState,
  type ComponentPropsWithoutRef,
  type ElementType,
} from "react";

type InputIcon = ElementType;

export type InputProps = Omit<ComponentPropsWithoutRef<"input">, "size"> & {
  label?: string;
  hint?: string;
  error?: string;
  icon?: InputIcon;
  iconPosition?: "left" | "right";
  togglePassword?: boolean;
  wrapperClassName?: string;
  inputClassName?: string;
  labelClassName?: string;
  hintClassName?: string;
};

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      id,
      label,
      hint,
      error,
      icon: Icon,
      iconPosition = "right",
      togglePassword = false,
      type = "text",
      className,
      wrapperClassName,
      inputClassName,
      labelClassName,
      hintClassName,
      disabled,
      ...rest
    },
    ref
  ) => {
    const generatedId = useId();
    const inputId = id ?? generatedId;

    const [showPassword, setShowPassword] = useState(false);

    const isPasswordField = type === "password";
    const canTogglePassword = isPasswordField && togglePassword;

    const resolvedType = canTogglePassword
      ? showPassword
        ? "text"
        : "password"
      : type;

    const showLeftIcon = Boolean(Icon) && iconPosition === "left";
    const showRightIcon = Boolean(Icon) && iconPosition === "right" && !canTogglePassword;

    return (
      <div className={cn("block", className)}>
        {label ? (
          <label
            htmlFor={inputId}
            className={cn(
              "mb-2 block text-sm font-medium text-[var(--text-200)]",
              labelClassName
            )}
          >
            {label}
          </label>
        ) : null}

        <div
          className={cn(
            "app-input-wrapper",
            disabled && "opacity-70",
            error && "border-red-400/70 shadow-none",
            wrapperClassName
          )}
        >
          {showLeftIcon && Icon ? (
            <Icon
              aria-hidden="true"
              className="app-input-icon"
            />
          ) : null}

          <input
            ref={ref}
            id={inputId}
            type={resolvedType}
            disabled={disabled}
            aria-invalid={Boolean(error)}
            className={cn(
              "app-input-field",
              inputClassName
            )}
            {...rest}
          />

          {showRightIcon && Icon ? (
            <Icon
              aria-hidden="true"
              className="app-input-icon"
            />
          ) : null}

          {canTogglePassword ? (
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              disabled={disabled}
              aria-label={showPassword ? "Ocultar senha" : "Exibir senha"}
              className="app-input-icon-button"
            >
              {showPassword ? (
                <EyeSlashIcon aria-hidden="true" className="app-input-icon" />
              ) : (
                <EyeIcon aria-hidden="true" className="app-input-icon" />
              )}
            </button>
          ) : null}
        </div>

        {error ? (
          <p
            className={cn(
              "mt-2 text-xs font-medium text-red-300",
              hintClassName
            )}
          >
            {error}
          </p>
        ) : hint ? (
          <p
            className={cn(
              "mt-2 text-xs text-[var(--text-500)]",
              hintClassName
            )}
          >
            {hint}
          </p>
        ) : null}
      </div>
    );
  }
);

Input.displayName = "Input";