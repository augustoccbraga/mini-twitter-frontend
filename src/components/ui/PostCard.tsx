import { useEffect, useRef, useState, type ChangeEvent } from "react";
import {
  CheckIcon,
  HeartIcon as HeartOutlineIcon,
  PencilIcon,
  PhotoIcon,
  TrashIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import { HeartIcon as HeartSolidIcon } from "@heroicons/react/24/solid";

export type PostCardData = {
  id: number;
  title: string;
  content: string;
  image: string | null;
  authorId: number;
  createdAt: string;
  authorName: string;
  likesCount: number;
  authorHandle?: string;
};

type PostActionFeedback = {
  type: "error" | "success";
  text: string;
} | null;

type PostUpdatePayload = {
  title: string;
  content: string;
  image?: string;
};

type PostCardProps = {
  post: PostCardData;
  onLike: (postId: number) => void;
  canLike: boolean;
  isLiking?: boolean;
  isLiked?: boolean;
  currentUserId?: number | null;
  onUpdate?: (postId: number, payload: PostUpdatePayload) => void;
  onDelete?: (postId: number) => void;
  isUpdating?: boolean;
  isDeleting?: boolean;
  actionFeedback?: PostActionFeedback;
};

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

function getAuthorHandle(authorName: string) {
  const normalized = authorName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");

  return `@${normalized}`;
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

export function PostCard({
  post,
  onLike,
  canLike,
  isLiking = false,
  isLiked = false,
  currentUserId = null,
  onUpdate,
  onDelete,
  isUpdating = false,
  isDeleting = false,
  actionFeedback = null,
}: PostCardProps) {
  const [isAnimating, setIsAnimating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(post.title);
  const [draftContent, setDraftContent] = useState(post.content);
  const [draftImage, setDraftImage] = useState<string | null>(post.image);
  const [localError, setLocalError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previousIsUpdatingRef = useRef(isUpdating);

  const isOwnPost = currentUserId === post.authorId;

  useEffect(() => {
    if (!isEditing) {
      setDraftTitle(post.title);
      setDraftContent(post.content);
      setDraftImage(post.image);
      setLocalError(null);
    }
  }, [post.title, post.content, post.image, isEditing]);

  useEffect(() => {
    if (
      previousIsUpdatingRef.current &&
      !isUpdating &&
      actionFeedback?.type === "success"
    ) {
      setIsEditing(false);
      setLocalError(null);
    }

    previousIsUpdatingRef.current = isUpdating;
  }, [isUpdating, actionFeedback]);

  function handleLikeClick() {
    if (isLiking) return;

    if (!canLike) {
      onLike(post.id);
      return;
    }

    setIsAnimating(true);
    window.setTimeout(() => setIsAnimating(false), 180);

    onLike(post.id);
  }

  function handleStartEdit() {
    if (isUpdating || isDeleting) return;

    setDraftTitle(post.title);
    setDraftContent(post.content);
    setDraftImage(post.image);
    setLocalError(null);
    setIsEditing(true);
  }

  function handleCancelEdit() {
    if (isUpdating) return;

    setDraftTitle(post.title);
    setDraftContent(post.content);
    setDraftImage(post.image);
    setLocalError(null);
    setIsEditing(false);
  }

  function handleSaveEdit() {
    if (isUpdating) return;

    const trimmedTitle = draftTitle.trim();
    const trimmedContent = draftContent.trim();

    if (!trimmedTitle) {
      setLocalError("O título é obrigatório.");
      return;
    }

    if (trimmedTitle.length < 3) {
      setLocalError("O título precisa ter pelo menos 3 caracteres.");
      return;
    }

    if (!trimmedContent) {
      setLocalError("A descrição é obrigatória.");
      return;
    }

    setLocalError(null);

    onUpdate?.(post.id, {
      title: trimmedTitle,
      content: trimmedContent,
      image: draftImage ?? undefined,
    });
  }

  async function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    if (!file.type.startsWith("image/")) {
      setLocalError("Selecione um arquivo de imagem válido.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setLocalError("A imagem deve ter no máximo 5MB.");
      event.target.value = "";
      return;
    }

    try {
      const dataUrl = await readFileAsDataUrl(file);
      setDraftImage(dataUrl);
      setLocalError(null);
    } catch {
      setLocalError("Não foi possível carregar a imagem selecionada.");
    } finally {
      event.target.value = "";
    }
  }

  function handleRemoveImage() {
    if (isUpdating) return;
    setDraftImage(null);
  }

  function handleDelete() {
    if (isDeleting || isUpdating) return;
    onDelete?.(post.id);
  }

  return (
    <article className="app-surface rounded-2xl p-3 sm:p-4">
      <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--text-500)]">
        <span className="text-[1rem] font-semibold text-[var(--post-title)]">
          {post.authorName}
        </span>

        <span>{post.authorHandle ?? getAuthorHandle(post.authorName)}</span>

        <span>·</span>

        <span>{new Date(post.createdAt).toLocaleDateString("pt-BR")}</span>
      </div>

      {isEditing ? (
        <div className="mt-5">
          <input
            type="text"
            value={draftTitle}
            onChange={(event) => {
              setDraftTitle(event.target.value);
              if (localError) setLocalError(null);
            }}
            disabled={isUpdating}
            placeholder="Título do post"
            className="w-full rounded-xl border border-[var(--stroke-500)] bg-transparent px-4 py-3 text-[1rem] font-semibold text-[var(--post-title)] outline-none transition focus:border-[var(--brand)] sm:text-[1.2rem]"
          />

          <textarea
            value={draftContent}
            onChange={(event) => {
              setDraftContent(event.target.value);
              if (localError) setLocalError(null);
            }}
            disabled={isUpdating}
            placeholder="Descrição do post"
            rows={5}
            className="mt-3 w-full resize-none rounded-xl border border-[var(--stroke-500)] bg-transparent px-4 py-3 text-[0.95rem] leading-7 text-[var(--text-400)] outline-none transition focus:border-[var(--brand)] sm:text-[1rem]"
          />

          {draftImage ? (
            <div className="relative mt-4 overflow-hidden rounded-xl">
              <img
                src={draftImage}
                alt={draftTitle || post.title}
                className="max-h-[28rem] w-full object-cover"
              />

              <XMarkIcon
                onClick={handleRemoveImage}
                className={`absolute right-3 top-3 h-8 w-8 rounded-full bg-[rgba(0,0,0,0.45)] p-1 text-white transition ${
                  isUpdating
                    ? "cursor-not-allowed opacity-60"
                    : "cursor-pointer hover:bg-[rgba(0,0,0,0.65)]"
                }`}
                aria-label="Remover imagem"
                title="Remover imagem"
              />
            </div>
          ) : null}

          <div className="mt-4 flex items-center gap-3">
            <PhotoIcon
              onClick={() => {
                if (!isUpdating) {
                  fileInputRef.current?.click();
                }
              }}
              className={`h-8 w-8 text-[var(--brand)] transition ${
                isUpdating
                  ? "cursor-not-allowed opacity-60"
                  : "cursor-pointer hover:text-[var(--brand-strong)]"
              }`}
              aria-label="Alterar imagem"
              title="Alterar imagem"
            />

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageChange}
              className="hidden"
            />
          </div>
        </div>
      ) : (
        <>
          <h2 className="mt-5 text-[1rem] font-semibold leading-tight tracking-[-0.03em] text-[var(--post-title)] sm:text-[1.2rem]">
            {post.title}
          </h2>

          <p className="mt-2 whitespace-pre-wrap text-[0.8rem] leading-8 text-[var(--text-400)] sm:text-[1rem]">
            {post.content}
          </p>

          {post.image ? (
            <div className="mt-5 overflow-hidden rounded-xl">
              <img
                src={post.image}
                alt={post.title}
                className="max-h-[28rem] w-full object-cover"
              />
            </div>
          ) : null}
        </>
      )}

      {localError ? (
        <p className="mt-4 text-sm text-red-300">{localError}</p>
      ) : null}

      {!localError && actionFeedback ? (
        <div
          className={`mt-4 rounded-2xl border px-4 py-3 text-sm leading-6 ${
            actionFeedback.type === "error"
              ? "border-red-400/20 bg-red-500/10 text-red-100"
              : "border-emerald-400/20 bg-emerald-500/10 text-emerald-100"
          }`}
        >
          {actionFeedback.text}
        </div>
      ) : null}

      <div className="mt-2 flex items-center justify-between sm:mt-4">
        <button
          type="button"
          onClick={handleLikeClick}
          disabled={isLiking}
          aria-label={
            canLike
              ? isLiked
                ? "Descurtir post"
                : "Curtir post"
              : "Faça login para curtir"
          }
          aria-pressed={isLiked}
          title={
            canLike
              ? isLiked
                ? "Descurtir post"
                : "Curtir post"
              : "Faça login para curtir"
          }
          className={`inline-flex items-center gap-2 rounded-full border border-transparent transition-all duration-200 disabled:opacity-60 ${
            isLiked
              ? "text-red-500"
              : "text-[var(--text-400)] hover:text-red-500"
          }`}
        >
          <span
            className={`relative inline-flex h-6 w-6 items-center justify-center transition-transform duration-200 ${
              isAnimating ? "scale-90" : "scale-100"
            }`}
          >
            <HeartOutlineIcon
              className={`absolute h-6 w-6 transition-all duration-200 sm:h-8 sm:w-8 ${
                isLiked ? "scale-75 opacity-0" : "scale-100 opacity-100"
              }`}
            />

            <HeartSolidIcon
              className={`absolute h-7 w-7 transition-all duration-200 ${
                isLiked ? "scale-100 opacity-100" : "scale-75 opacity-0"
              }`}
            />
          </span>
        </button>

        {isOwnPost ? (
          <div className="flex items-center gap-3">
            {isEditing ? (
              <>
                <CheckIcon
                  onClick={handleSaveEdit}
                  className={`h-8 w-8 text-[var(--brand)] transition ${
                    isUpdating
                      ? "cursor-not-allowed opacity-60"
                      : "cursor-pointer hover:text-[var(--brand-strong)]"
                  }`}
                  aria-label="Salvar edição"
                  title="Salvar edição"
                />

                <XMarkIcon
                  onClick={handleCancelEdit}
                  className={`h-8 w-8 text-[var(--brand)] transition ${
                    isUpdating
                      ? "cursor-not-allowed opacity-60"
                      : "cursor-pointer hover:text-[var(--brand-strong)]"
                  }`}
                  aria-label="Cancelar edição"
                  title="Cancelar edição"
                />
              </>
            ) : (
              <>
                <PencilIcon
                  onClick={handleStartEdit}
                  className={`h-6 w-6 sm:h-7 sm:w-7 text-[var(--brand)] transition ${
                    isDeleting
                      ? "cursor-not-allowed opacity-60"
                      : "cursor-pointer hover:text-[var(--brand-strong)]"
                  }`}
                  aria-label="Editar post"
                  title="Editar post"
                />

                <TrashIcon
                  onClick={handleDelete}
                  className={`h-6 w-6 sm:h-7 sm:w-7 text-[var(--brand)] transition ${
                    isDeleting || isUpdating
                      ? "cursor-not-allowed opacity-60"
                      : "cursor-pointer hover:text-[var(--brand-strong)]"
                  }`}
                  aria-label="Excluir post"
                  title="Excluir post"
                />
              </>
            )}
          </div>
        ) : null}
      </div>
    </article>
  );
}
