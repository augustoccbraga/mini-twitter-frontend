import axios from "axios";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import {
  type InfiniteData,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { Footer } from "../components/ui/HomeFooter";
import { PostCard, type PostCardData } from "../components/ui/PostCard";
import { CreatePostComposer } from "../components/ui/CreatePostComposer";
import { api } from "../lib/axios";
import { useAuthStore } from "../stores/auth-store";
import { HomeHeader } from "../components/ui/HomeHeader";

type PostsResponse = {
  posts: PostCardData[];
  total: number;
  page: number;
  limit: number;
};

type LikeResponse = {
  liked: boolean;
};

type UpdatePostPayload = {
  title: string;
  content: string;
  image?: string;
};

type PostActionFeedback = {
  type: "error" | "success";
  text: string;
};

type ApiErrorResponse = {
  error?: string;
  message?: string;
};

function getApiErrorMessage(error: unknown, fallback: string) {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    return (
      error.response?.data?.message ?? error.response?.data?.error ?? fallback
    );
  }

  if (error instanceof Error) {
    return error.message;
  }

  return fallback;
}

export function HomePage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [likedPostIdsByKey, setLikedPostIdsByKey] = useState<
    Record<string, number[]>
  >({});
  const [likingPostId, setLikingPostId] = useState<number | null>(null);
  const [updatingPostId, setUpdatingPostId] = useState<number | null>(null);
  const [deletingPostId, setDeletingPostId] = useState<number | null>(null);
  const [postFeedbackMap, setPostFeedbackMap] = useState<
    Record<number, PostActionFeedback | undefined>
  >({});

  const queryClient = useQueryClient();
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  const token = useAuthStore((state) => state.token);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const user = useAuthStore((state) => state.user);
  const clearAuth = useAuthStore((state) => state.clearAuth);

  const likedPostsStorageKey = useMemo(() => {
    if (!user) return null;
    return `mini-twitter-liked-posts:${user.id}`;
  }, [user]);

  const likedPostIds = useMemo(() => {
    if (!likedPostsStorageKey) {
      return [];
    }

    if (likedPostIdsByKey[likedPostsStorageKey]) {
      return likedPostIdsByKey[likedPostsStorageKey];
    }

    const savedLikedPosts = localStorage.getItem(likedPostsStorageKey);
    return savedLikedPosts ? (JSON.parse(savedLikedPosts) as number[]) : [];
  }, [likedPostIdsByKey, likedPostsStorageKey]);

  function persistLikedPosts(nextLikedPostIds: number[]) {
    if (likedPostsStorageKey) {
      localStorage.setItem(
        likedPostsStorageKey,
        JSON.stringify(nextLikedPostIds),
      );

      setLikedPostIdsByKey((current) => ({
        ...current,
        [likedPostsStorageKey]: nextLikedPostIds,
      }));
    }
  }

  function setPostFeedback(
    postId: number,
    feedback: PostActionFeedback | null,
  ) {
    setPostFeedbackMap((current) => {
      const next = { ...current };

      if (feedback) {
        next[postId] = feedback;
      } else {
        delete next[postId];
      }

      return next;
    });
  }

  function redirectToAuth(reason?: "like" | "create-post") {
    const searchParams = new URLSearchParams({
      mode: "login",
    });

    if (reason) {
      searchParams.set("reason", reason);
    }

    navigate(`/auth?${searchParams.toString()}`);
  }

  const {
    data,
    isPending,
    isError,
    error,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery<PostsResponse>({
    queryKey: ["posts-feed"],
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const response = await api.get<PostsResponse>(`/posts?page=${pageParam}`);
      return response.data;
    },
    getNextPageParam: (lastPage, allPages) => {
      const totalLoaded = allPages.reduce(
        (total, currentPage) => total + currentPage.posts.length,
        0,
      );

      if (!lastPage.posts.length || totalLoaded >= lastPage.total) {
        return undefined;
      }

      return lastPage.page + 1;
    },
  });

  const likeMutation = useMutation({
    mutationFn: async (postId: number) => {
      const response = await api.post<LikeResponse>(`/posts/${postId}/like`);
      return { ...response.data, postId };
    },
    onMutate: async (postId: number) => {
      setLikingPostId(postId);

      await queryClient.cancelQueries({ queryKey: ["posts-feed"] });

      const previousPostsFeed = queryClient.getQueryData<
        InfiniteData<PostsResponse, number>
      >(["posts-feed"]);

      const wasLiked = likedPostIds.includes(postId);

      const nextLikedPostIds = wasLiked
        ? likedPostIds.filter((id) => id !== postId)
        : [...likedPostIds, postId];

      persistLikedPosts(nextLikedPostIds);

      queryClient.setQueryData<InfiniteData<PostsResponse, number>>(
        ["posts-feed"],
        (oldData) => {
          if (!oldData) return oldData;

          return {
            ...oldData,
            pages: oldData.pages.map((page) => ({
              ...page,
              posts: page.posts.map((post) =>
                post.id === postId
                  ? {
                      ...post,
                      likesCount: wasLiked
                        ? Math.max(0, post.likesCount - 1)
                        : post.likesCount + 1,
                    }
                  : post,
              ),
            })),
          };
        },
      );

      return {
        previousPostsFeed,
        previousLikedPostIds: likedPostIds,
      };
    },
    onError: (_error, _postId, context) => {
      if (context?.previousPostsFeed) {
        queryClient.setQueryData(["posts-feed"], context.previousPostsFeed);
      }

      if (context?.previousLikedPostIds) {
        persistLikedPosts(context.previousLikedPostIds);
      }
    },
    onSuccess: (data, postId) => {
      const correctedLikedPostIds = data.liked
        ? Array.from(
            new Set([...likedPostIds.filter((id) => id !== postId), postId]),
          )
        : likedPostIds.filter((id) => id !== postId);

      persistLikedPosts(correctedLikedPostIds);
    },
    onSettled: () => {
      setLikingPostId(null);
      queryClient.invalidateQueries({ queryKey: ["posts-feed"] });
    },
  });

  const updatePostMutation = useMutation({
    mutationFn: async ({
      postId,
      payload,
    }: {
      postId: number;
      payload: UpdatePostPayload;
    }) => {
      await api.put(`/posts/${postId}`, payload);
      return { postId, payload };
    },
    onMutate: async ({ postId }) => {
      setUpdatingPostId(postId);
      setPostFeedback(postId, null);
    },
    onSuccess: ({ postId, payload }) => {
      queryClient.setQueryData<InfiniteData<PostsResponse, number>>(
        ["posts-feed"],
        (oldData) => {
          if (!oldData) return oldData;

          return {
            ...oldData,
            pages: oldData.pages.map((page) => ({
              ...page,
              posts: page.posts.map((post) =>
                post.id === postId
                  ? {
                      ...post,
                      title: payload.title,
                      content: payload.content,
                      image: payload.image ?? null,
                    }
                  : post,
              ),
            })),
          };
        },
      );

      setPostFeedback(postId, {
        type: "success",
        text: "Post atualizado com sucesso.",
      });
    },
    onError: (error, { postId }) => {
      setPostFeedback(postId, {
        type: "error",
        text: getApiErrorMessage(error, "Não foi possível atualizar o post."),
      });
    },
    onSettled: () => {
      setUpdatingPostId(null);
      queryClient.invalidateQueries({ queryKey: ["posts-feed"] });
    },
  });

  const deletePostMutation = useMutation({
    mutationFn: async (postId: number) => {
      await api.delete(`/posts/${postId}`);
      return postId;
    },
    onMutate: async (postId: number) => {
      setDeletingPostId(postId);
      setPostFeedback(postId, null);

      await queryClient.cancelQueries({ queryKey: ["posts-feed"] });

      const previousPostsFeed = queryClient.getQueryData<
        InfiniteData<PostsResponse, number>
      >(["posts-feed"]);

      queryClient.setQueryData<InfiniteData<PostsResponse, number>>(
        ["posts-feed"],
        (oldData) => {
          if (!oldData) return oldData;

          return {
            ...oldData,
            pages: oldData.pages.map((page) => ({
              ...page,
              total: Math.max(0, page.total - 1),
              posts: page.posts.filter((post) => post.id !== postId),
            })),
          };
        },
      );

      return { previousPostsFeed, postId };
    },
    onError: (error, postId, context) => {
      if (context?.previousPostsFeed) {
        queryClient.setQueryData(["posts-feed"], context.previousPostsFeed);
      }

      setPostFeedback(postId, {
        type: "error",
        text: getApiErrorMessage(error, "Não foi possível excluir o post."),
      });
    },
    onSettled: () => {
      setDeletingPostId(null);
      queryClient.invalidateQueries({ queryKey: ["posts-feed"] });
    },
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      if (!token) {
        return null;
      }

      const response = await api.post("/auth/logout");
      return response.data;
    },
    onSuccess: async () => {
      clearAuth();
      useAuthStore.persist.clearStorage();
      localStorage.removeItem("mini-twitter-auth");
      setLikedPostIdsByKey({});

      await queryClient.invalidateQueries({ queryKey: ["posts-feed"] });
    },
  });

  const posts = useMemo(
    () => data?.pages.flatMap((currentPage) => currentPage.posts) ?? [],
    [data],
  );

  const filteredPosts = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    if (!normalizedSearch) {
      return posts;
    }

    return posts.filter((post) => {
      const searchableContent = [post.authorName, post.title, post.content]
        .join(" ")
        .toLowerCase();

      return searchableContent.includes(normalizedSearch);
    });
  }, [posts, search]);

  useEffect(() => {
    const target = loadMoreRef.current;

    if (!target || !hasNextPage) {
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      {
        rootMargin: "240px 0px",
      },
    );

    observer.observe(target);

    return () => {
      observer.disconnect();
    };
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  function handleLike(postId: number) {
    if (!isAuthenticated) {
      redirectToAuth("like");
      return;
    }

    if (likingPostId === postId) {
      return;
    }

    likeMutation.mutate(postId);
  }

  function handleUpdatePost(postId: number, payload: UpdatePostPayload) {
    updatePostMutation.mutate({ postId, payload });
  }

  function handleDeletePost(postId: number) {
    deletePostMutation.mutate(postId);
  }

  function handleLogout() {
    logoutMutation.mutate();
  }

  return (
    <main className="app-shell flex min-h-screen flex-col text-[var(--text-50)]">
      <HomeHeader
        search={search}
        onSearchChange={setSearch}
        isAuthenticated={isAuthenticated}
        user={user}
        onLogout={handleLogout}
        isLoggingOut={logoutMutation.isPending}
      />

      <div className="mx-auto flex w-full max-w-[760px] flex-1 flex-col px-4 py-8 sm:px-6 sm:py-10">
        <CreatePostComposer
          isAuthenticated={isAuthenticated}
          onAuthRequired={() => redirectToAuth("create-post")}
        />

        <div className="mt-6 space-y-6">
          {isPending ? (
            <div className="app-surface rounded-3xl p-6 text-[var(--text-200)]">
              Carregando posts...
            </div>
          ) : null}

          {isError ? (
            <div className="rounded-3xl border border-red-400/20 bg-red-500/10 p-6 text-red-100">
              Erro ao carregar os posts:{" "}
              {error instanceof Error ? error.message : "erro desconhecido"}
            </div>
          ) : null}

          {!isPending && !isError ? (
            filteredPosts.length ? (
              filteredPosts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  onLike={handleLike}
                  canLike={isAuthenticated}
                  isLiking={likingPostId === post.id}
                  isLiked={isAuthenticated && likedPostIds.includes(post.id)}
                  currentUserId={user?.id ?? null}
                  onUpdate={handleUpdatePost}
                  onDelete={handleDeletePost}
                  isUpdating={updatingPostId === post.id}
                  isDeleting={deletingPostId === post.id}
                  actionFeedback={postFeedbackMap[post.id] ?? null}
                />
              ))
            ) : (
              <div className="app-surface rounded-3xl p-6 text-[var(--text-400)]">
                Nenhum post encontrado.
              </div>
            )
          ) : null}
        </div>

        <div
          ref={loadMoreRef}
          className="flex min-h-16 items-center justify-center py-6"
        >
          {isFetchingNextPage ? (
            <span className="text-sm text-[var(--text-400)]">
              Carregando mais posts...
            </span>
          ) : null}
        </div>
      </div>

      <Footer />
    </main>
  );
}
