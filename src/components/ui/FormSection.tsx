import { type ReactNode } from "react";
import {
  useForm,
  type RegisterOptions,
  type Resolver,
} from "react-hook-form";
import { Input, type InputProps } from "./Input";

type FormValues = Record<string, string>;

type FormField = Omit<InputProps, "name"> & {
  id: string;
  name: string;
};

type FormSectionProps = {
  title: string;
  description?: string;
  fields: FormField[];
  children?: ReactNode;
  className?: string;
  headerClassName?: string;
  titleClassName?: string;
  descriptionClassName?: string;
  fieldsClassName?: string;
  formId?: string;
  disabled?: boolean;
  resolver?: Resolver<FormValues>;
  onSubmit?: (data: FormValues) => void;
};

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function isFullNameField(field: FormField) {
  const fieldName = field.name.toLowerCase();
  const fieldLabel = field.label?.toLowerCase() ?? "";

  return (
    fieldName === "name" ||
    fieldLabel.includes("nome") ||
    field.autoComplete === "name"
  );
}

function getValidationRules(
  field: FormField,
): RegisterOptions<FormValues, string> {
  if (isFullNameField(field)) {
    return {
      required: "Informe seu nome completo",
      validate: (value: string) =>
        value.trim().split(/\s+/).filter(Boolean).length >= 2 ||
        "Digite nome e sobrenome",
    };
  }

  if (field.type === "email") {
    return {
      required: "Informe seu e-mail",
      pattern: {
        value: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i,
        message: "Digite um e-mail válido",
      },
    };
  }

  if (field.type === "password") {
    return {
      required: "Informe sua senha",
      minLength: {
        value: 8,
        message: "A senha deve ter pelo menos 8 caracteres",
      },
    };
  }

  if (field.required) {
    return {
      required: `${field.label ?? "Este campo"} é obrigatório`,
    };
  }

  return {};
}

export function FormSection({
  title,
  description,
  fields,
  children,
  className,
  headerClassName,
  titleClassName,
  descriptionClassName,
  fieldsClassName,
  formId,
  disabled = false,
  resolver,
  onSubmit,
}: FormSectionProps) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    mode: "onSubmit",
    reValidateMode: "onChange",
    resolver,
  });

  return (
    <form
      id={formId}
      onSubmit={handleSubmit(onSubmit ?? (() => {}))}
      noValidate
      aria-busy={disabled}
      className={className}
    >
      <div className={cn("mt-6 sm:mt-14", headerClassName)}>
        <h2
          className={cn(
            "text-[1.2rem] leading-tight tracking-[-0.03em] font-bold text-[var(--brand-text)] sm:text-[1.8rem]",
            titleClassName,
          )}
        >
          {title}
        </h2>

        {description ? (
          <p
            className={cn(
              "mt-3 text-[0.8rem] text-[var(--text-400)] sm:text-[1rem]",
              descriptionClassName,
            )}
          >
            {description}
          </p>
        ) : null}
      </div>

      <div
        className={cn(
          "mt-4 space-y-2 sm:mt-10 sm:space-y-6",
          fieldsClassName,
        )}
      >
        {fields.map(({ id, name, ...field }) => {
          const currentField: FormField = { id, name, ...field };
          const { ref, ...registeredField } = register(
            name,
            resolver ? undefined : getValidationRules(currentField),
          );

          const errorMessage = errors[name]?.message;

          return (
            <Input
              key={id}
              id={id}
              ref={ref}
              disabled={disabled || field.disabled}
              error={typeof errorMessage === "string" ? errorMessage : undefined}
              {...field}
              {...registeredField}
            />
          );
        })}
      </div>

      {children}
    </form>
  );
}