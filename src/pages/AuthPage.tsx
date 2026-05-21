import { useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router";
import { useMutation } from "@tanstack/react-query";
import axios from "axios";
import { zodResolver } from "@hookform/resolvers/zod";
import { EnvelopeIcon, UserIcon } from "@heroicons/react/24/outline";
import { z } from "zod";
import type { Resolver } from "react-hook-form";
import { FormSection } from "../components/ui/FormSection";
import { ThemeToggle } from "../components/ui/ThemeToggle";
import { api } from "../lib/axios";
import { useAuthStore } from "../stores/auth-store";

const loginFields = [
  {
    id: "login-email",
    label: "E-mail",
    type: "email",
    placeholder: "Insira o seu e-mail",
    icon: EnvelopeIcon,
    name: "email",
    autoComplete: "email",
  },
  {
    id: "login-password",
    label: "Senha",
    type: "password",
    placeholder: "Insira a sua senha",
    name: "password",
    autoComplete: "current-password",
    togglePassword: true,
  },
];

const registerFields = [
  {
    id: "register-name",
    label: "Nome",
    type: "text",
    placeholder: "Insira o seu nome",
    icon: UserIcon,
    name: "name",
    autoComplete: "name",
  },
  {
    id: "register-email",
    label: "E-mail",
    type: "email",
    placeholder: "Insira o seu e-mail",
    icon: EnvelopeIcon,
    name: "email",
    autoComplete: "email",
  },
  {
    id: "register-password",
    label: "Senha",
    type: "password",
    placeholder: "Insira a sua senha",
    name: "password",
    autoComplete: "new-password",
    togglePassword: true,
  },
];

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Informe seu e-mail")
    .email("Digite um e-mail válido"),
  password: z.string().superRefine((value, ctx) => {
    if (!value) {
      ctx.addIssue({
        code: "custom",
        message: "Informe sua senha",
      });
      return;
    }

    if (value.length < 8) {
      ctx.addIssue({
        code: "custom",
        message: "A senha deve ter pelo menos 8 caracteres",
      });
    }
  }),
});

const registerSchema = z.object({
  name: z.string().superRefine((value, ctx) => {
    const trimmedValue = value.trim();

    if (!trimmedValue) {
      ctx.addIssue({
        code: "custom",
        message: "Informe seu nome completo",
      });
      return;
    }

    if (trimmedValue.split(/\s+/).filter(Boolean).length < 2) {
      ctx.addIssue({
        code: "custom",
        message: "Digite nome e sobrenome",
      });
    }
  }),
  email: z
    .string()
    .trim()
    .min(1, "Informe seu e-mail")
    .email("Digite um e-mail válido"),
  password: z.string().superRefine((value, ctx) => {
    if (!value) {
      ctx.addIssue({
        code: "custom",
        message: "Informe sua senha",
      });
      return;
    }

    if (value.length < 8) {
      ctx.addIssue({
        code: "custom",
        message: "A senha deve ter pelo menos 8 caracteres",
      });
    }
  }),
});

type AuthTab = "login" | "register";

type AuthUser = {
  id: number;
  name: string;
  email: string;
};

type LoginPayload = {
  email: string;
  password: string;
};

type RegisterPayload = {
  name: string;
  email: string;
  password: string;
};

type LoginResponse = {
  token: string;
  user: AuthUser;
};

type RegisterResponse = {
  id: number;
  name: string;
  email: string;
};

type ApiErrorResponse = {
  error?: string;
  message?: string;
  details?: Array<{
    field?: string;
    message?: string;
  }>;
};

type FeedbackState = {
  type: "error" | "success";
  text: string;
  tab: AuthTab;
} | null;

function getApiErrorMessage(error: unknown, fallback: string) {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    const responseData = error.response?.data;

    if (responseData?.details?.length) {
      return responseData.details
        .map((detail) => detail.message)
        .filter(Boolean)
        .join(" ");
    }

    return responseData?.message ?? responseData?.error ?? fallback;
  }

  if (error instanceof Error) {
    return error.message;
  }

  return fallback;
}

function getAuthTab(mode: string | null): AuthTab {
  return mode === "register" ? "register" : "login";
}

function getAuthReasonMessage(reason: string | null) {
  switch (reason) {
    case "like":
      return "Faça login ou crie sua conta para curtir posts.";
    case "create-post":
      return "Faça login ou crie sua conta para publicar um post.";
    default:
      return null;
  }
}

export function AuthPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const setAuth = useAuthStore((state) => state.setAuth);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const activeTab = getAuthTab(searchParams.get("mode"));
  const authReasonMessage = getAuthReasonMessage(searchParams.get("reason"));

  const isLogin = activeTab === "login";
  const formId = isLogin ? "login-form" : "register-form";

  const formContent = useMemo(
    () =>
      isLogin
        ? {
            title: "Olá, de novo!",
            description: "Por favor, insira os seus dados para fazer login.",
            fields: loginFields,
          }
        : {
            title: "Olá, vamos começar!",
            description:
              "Por favor, insira os dados solicitados para fazer cadastro.",
            fields: registerFields,
          },
    [isLogin],
  );

  const formResolver = useMemo(
    () =>
      ((isLogin
        ? zodResolver(loginSchema)
        : zodResolver(registerSchema)) as unknown) as Resolver<
        Record<string, string>
      >,
    [isLogin],
  );

  useEffect(() => {
    if (searchParams.get("mode")) {
      return;
    }

    const nextSearchParams = new URLSearchParams(searchParams);
    nextSearchParams.set("mode", "login");
    setSearchParams(nextSearchParams, { replace: true });
  }, [searchParams, setSearchParams]);

  function handleTabChange(nextTab: AuthTab) {
    const nextSearchParams = new URLSearchParams(searchParams);
    nextSearchParams.set("mode", nextTab);
    setSearchParams(nextSearchParams, { replace: true });
  }

  const loginMutation = useMutation({
    mutationFn: async (payload: LoginPayload) => {
      const response = await api.post<LoginResponse>("/auth/login", payload);
      return response.data;
    },
    onSuccess: (data) => {
      setAuth(data);
      navigate("/", { replace: true });
    },
    onError: (error) => {
      setFeedback({
        type: "error",
        tab: activeTab,
        text: getApiErrorMessage(error, "Não foi possível fazer login."),
      });
    },
  });

  const registerMutation = useMutation({
    mutationFn: async (payload: RegisterPayload) => {
      await api.post<RegisterResponse>("/auth/register", payload);
      const loginResponse = await api.post<LoginResponse>("/auth/login", {
        email: payload.email,
        password: payload.password,
      });
      return loginResponse.data;
    },
    onSuccess: (data) => {
      setAuth(data);
      setFeedback({
        type: "success",
        tab: activeTab,
        text: "Conta criada com sucesso. Redirecionando...",
      });
      navigate("/", { replace: true });
    },
    onError: (error) => {
      setFeedback({
        type: "error",
        tab: activeTab,
        text: getApiErrorMessage(
          error,
          "Não foi possível concluir o cadastro.",
        ),
      });
    },
  });

  function handleAuthSubmit(data: Record<string, string>) {
    setFeedback(null);

    if (isLogin) {
      loginMutation.mutate({
        email: data.email.trim(),
        password: data.password,
      });
      return;
    }

    registerMutation.mutate({
      name: data.name.trim(),
      email: data.email.trim(),
      password: data.password,
    });
  }

  const isSubmitting = loginMutation.isPending || registerMutation.isPending;
  const resolvedFeedback =
    feedback?.tab === activeTab
      ? feedback
      : authReasonMessage
      ? {
          type: "error" as const,
          tab: activeTab,
          text: authReasonMessage,
        }
      : null;

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return (
    <main className="app-shell relative flex min-h-screen px-3 py-2 text-[var(--text-50)] sm:px-6 sm:py-10">
      <div className="absolute right-3 top-3 z-10 sm:right-6 sm:top-6">
        <ThemeToggle />
      </div>

      <div className="mx-auto flex w-full max-w-[520px] flex-1 items-stretch justify-center">
        <section className="flex w-full flex-col">
          <div>
            <header className="text-center">
              <h1 className="app-brand-text pt-4 text-[1.5rem] font-bold leading-none tracking-[-0.03em] sm:text-[2.25rem]">
                Mini Twitter
              </h1>
            </header>

            <div className="relative mt-12 grid grid-cols-2 border-b border-[var(--stroke-500)] text-base font-semibold">
              <button
                type="button"
                onClick={() => handleTabChange("login")}
                className={`relative pb-4 transition-colors duration-300 ${
                  isLogin
                    ? "app-tab-active text-[var(--brand-text)]"
                    : "text-[var(--text-500)]"
                }`}
              >
                Login
              </button>

              <button
                type="button"
                onClick={() => handleTabChange("register")}
                className={`relative pb-4 transition-colors duration-300 ${
                  !isLogin
                    ? "app-tab-active text-[var(--brand-text)]"
                    : "text-[var(--text-500)]"
                }`}
              >
                Cadastrar
              </button>
            </div>

            <div
              key={activeTab}
              className="transition-all duration-300 ease-in-out motion-safe:animate-[fadeSlide_0.3s_ease]"
            >
              <FormSection
                formId={formId}
                title={formContent.title}
                description={formContent.description}
                fields={formContent.fields}
                disabled={isSubmitting}
                resolver={formResolver}
                onSubmit={handleAuthSubmit}
              />
            </div>

            {resolvedFeedback ? (
              <div
                className={`mt-6 rounded-2xl border px-4 py-3 text-sm leading-6 ${
                  resolvedFeedback.type === "error"
                    ? "border-red-400/20 bg-red-500/10 text-[var(--text-500)]"
                    : "border-emerald-400/20 bg-emerald-500/10 text-emerald-100"
                }`}
              >
                {resolvedFeedback.text}
              </div>
            ) : null}

            <button
              type="submit"
              form={formId}
              disabled={isSubmitting}
              className="app-button-primary mt-8 h-14 w-full rounded-full text-base font-semibold disabled:opacity-70"
            >
              {isSubmitting
                ? isLogin
                  ? "Entrando..."
                  : "Criando conta..."
                : "Continuar"}
            </button>
          </div>

          <p className="mt-8 text-center text-xs leading-6 text-[var(--text-500)]">
            Ao clicar em continuar, você concorda com nossos{" "}
            <u>Termos de Serviço</u> e <u>Política de Privacidade</u>.
          </p>
        </section>
      </div>
    </main>
  );
}
