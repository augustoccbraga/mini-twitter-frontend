import axios from "axios";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
} from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, type SubmitHandler } from "react-hook-form";
import { PhotoIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { z } from "zod";
import { api } from "../../lib/axios";

type CreatePostComposerProps = {
  isAuthenticated: boolean;
  onAuthRequired?: () => void;
};

const createPostSchema = z
  .object({
    title: z.string(),
    content: z.string(),
  })
  .superRefine(({ title, content }, ctx) => {
    const trimmedTitle = title.trim();
    const trimmedContent = content.trim();

    if (!trimmedContent) {
      ctx.addIssue({
        code: "custom",
        path: ["content"],
        message: "Escreva algo para publicar.",
      });
    }

    if (trimmedTitle || trimmedContent) {
      if (!trimmedTitle) {
        ctx.addIssue({
          code: "custom",
          path: ["title"],
          message: "O título é obrigatório.",
        });
        return;
      }

      if (trimmedTitle.length < 3) {
        ctx.addIssue({
          code: "custom",
          path: ["title"],
          message: "O título precisa ter pelo menos 3 caracteres.",
        });
      }
    }
  });

type CreatePostFormData = z.infer<typeof createPostSchema>;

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
} | null;

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
const MIN_TEXTAREA_HEIGHT = 64;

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

function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
        return;
      }

      reject(new Error("Não foi possível ler a imagem selecionada."));
    };

    reader.onerror = () => {
      reject(new Error("Não foi possível ler a imagem selecionada."));
    };

    reader.readAsDataURL(file);
  });
}

export function CreatePostComposer({
  isAuthenticated,
  onAuthRequired,
}: CreatePostComposerProps) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const [image, setImage] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<CreatePostFormData>({
    defaultValues: {
      title: "",
      content: "",
    },
    mode: "onSubmit",
    reValidateMode: "onChange",
    resolver: zodResolver(createPostSchema),
  });

  const title = watch("title", "");
  const content = watch("content", "");

  const shouldShowTitleField =
    content.trim().length > 0 || title.trim().length > 0;

  function resizeTextarea() {
    const element = textareaRef.current;

    if (!element) {
      return;
    }

    element.style.height = "0px";
    element.style.height = `${Math.max(
      element.scrollHeight,
      MIN_TEXTAREA_HEIGHT,
    )}px`;
  }

  useEffect(() => {
    resizeTextarea();
  }, [content]);

  const createPostMutation = useMutation({
    mutationFn: async (payload: {
      title: string;
      content: string;
      image?: string;
    }) => {
      const response = await api.post("/posts", payload);
      return response.data;
    },
    onSuccess: async () => {
      reset();
      setImage(null);
      setFeedback({
        type: "success",
        text: "Post publicado com sucesso.",
      });

      await queryClient.invalidateQueries({
        queryKey: ["posts-feed"],
      });

      requestAnimationFrame(() => {
        resizeTextarea();
      });
    },
    onError: (error) => {
      setFeedback({
        type: "error",
        text: getApiErrorMessage(error, "Não foi possível publicar o post."),
      });
    },
  });

  async function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    setFeedback(null);

    if (!file.type.startsWith("image/")) {
      setFeedback({
        type: "error",
        text: "Selecione um arquivo de imagem válido.",
      });
      event.target.value = "";
      return;
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setFeedback({
        type: "error",
        text: "A imagem deve ter no máximo 5MB.",
      });
      event.target.value = "";
      return;
    }

    try {
      const dataUrl = await readFileAsDataUrl(file);
      setImage(dataUrl);
    } catch (error) {
      setFeedback({
        type: "error",
        text: getApiErrorMessage(
          error,
          "Não foi possível carregar a imagem selecionada.",
        ),
      });
    } finally {
      event.target.value = "";
    }
  }

  function handleRemoveImage() {
    setImage(null);
    setFeedback(null);
  }

  const onSubmit: SubmitHandler<CreatePostFormData> = (data) => {
    setFeedback(null);

    const trimmedTitle = data.title.trim();
    const trimmedContent = data.content.trim();

    if (!isAuthenticated) {
      onAuthRequired?.();
      return;
    }

    createPostMutation.mutate({
      title: trimmedTitle,
      content: trimmedContent,
      image: image ?? undefined,
    });
  };

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      void handleSubmit(onSubmit)();
    }
  }

  const titleRegister = register("title", {
    onChange: () => {
      if (feedback) {
        setFeedback(null);
      }
    },
  });

  const contentRegister = register("content", {
    onChange: () => {
      if (feedback) {
        setFeedback(null);
      }
    },
  });

  return (
    <section className="app-surface overflow-hidden rounded-2xl p-4">
      <form onSubmit={handleSubmit(onSubmit)}>
        <div className="pt-2">
          {shouldShowTitleField ? (
            <div className="mb-3">
              <input
                {...titleRegister}
                type="text"
                placeholder="Adicione um título"
                className="w-full border-0 bg-transparent p-0 text-[1.2rem] font-semibold text-[var(--post-title)] outline-none placeholder:text-[var(--text-500)]"
              />
            </div>
          ) : null}

          <textarea
            {...contentRegister}
            ref={(element) => {
              contentRegister.ref(element);
              textareaRef.current = element;
            }}
            onKeyDown={handleKeyDown}
            onInput={resizeTextarea}
            rows={1}
            placeholder="E aí, o que está rolando?"
            className="app-textarea w-full resize-none overflow-hidden border-0 px-2 text-[1.05rem] leading-7 placeholder:text-[var(--text-500)]"
          />

          {image ? (
            <div className="relative mt-3 overflow-hidden rounded-2xl border border-[rgba(var(--stroke-rgb),0.7)]">
              <img
                src={image}
                alt="Pré-visualização da imagem do post"
                className="max-h-[320px] w-full object-cover"
              />

              <button
                type="button"
                onClick={handleRemoveImage}
                className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-full border border-[rgba(var(--stroke-rgb),0.7)] bg-[rgba(var(--app-bg-rgb),0.8)] text-[var(--text-50)] transition hover:bg-[rgba(var(--app-bg-rgb),0.95)]"
                aria-label="Remover imagem"
              >
                <XMarkIcon className="h-5 w-5" />
              </button>
            </div>
          ) : null}
        </div>

        {errors.title?.message ? (
          <p className="mt-3 text-sm text-red-300">{errors.title.message}</p>
        ) : null}

        {errors.content?.message ? (
          <p className="mt-3 text-sm text-red-300">{errors.content.message}</p>
        ) : null}

        {feedback ? (
          <div
            className={`mt-4 rounded-2xl border px-4 py-3 text-sm leading-6 ${
              feedback.type === "error"
                ? "border-red-400/20 bg-red-500/10 text-red-100"
                : "border-emerald-400/20 bg-emerald-500/10 text-[var(--text-50)]"
            }`}
          >
            {feedback.text}
          </div>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--stroke-500)] pt-4">
          <div className="flex items-center gap-2">
            <PhotoIcon
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="h-8 w-8 cursor-pointer text-[var(--brand)] transition hover:text-[var(--brand-strong)]"
              aria-label="Adicionar imagem"
              title="Adicionar imagem"
            />

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageChange}
              className="hidden"
            />
          </div>

          <button
            type="submit"
            disabled={createPostMutation.isPending}
            className="app-button-primary inline-flex h-11 items-center justify-center rounded-full px-6 text-sm font-semibold disabled:opacity-70"
          >
            {createPostMutation.isPending ? "Publicando..." : "Postar"}
          </button>
        </div>
      </form>
    </section>
  );
}