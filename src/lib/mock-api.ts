import { useAuthStore } from "../stores/auth-store";

type MockUser = {
  id: number;
  name: string;
  email: string;
  password: string;
};

type MockPost = {
  id: number;
  title: string;
  content: string;
  image: string | null;
  authorId: number;
  createdAt: string;
  authorName: string;
  likesCount: number;
};

type MockDb = {
  users: MockUser[];
  posts: MockPost[];
};

type LoginPayload = {
  email: string;
  password: string;
};

type RegisterPayload = LoginPayload & {
  name: string;
};

type PostPayload = {
  title: string;
  content: string;
  image?: string;
};

type MockResponse<T> = {
  data: T;
};

const MOCK_DB_STORAGE_KEY = "mini-twitter-mock-db";
const PAGE_LIMIT = 10;

function wait() {
  return new Promise((resolve) => window.setTimeout(resolve, 220));
}

function createMockError(message: string, status = 400) {
  return {
    response: {
      status,
      data: { message },
    },
    message,
  };
}

async function loadSeedDb() {
  const response = await fetch("/mock-db.json");

  if (!response.ok) {
    throw new Error("Nao foi possivel carregar o banco de dados local.");
  }

  return (await response.json()) as MockDb;
}

async function readDb() {
  const savedDb = localStorage.getItem(MOCK_DB_STORAGE_KEY);

  if (savedDb) {
    return JSON.parse(savedDb) as MockDb;
  }

  const seedDb = await loadSeedDb();
  localStorage.setItem(MOCK_DB_STORAGE_KEY, JSON.stringify(seedDb));
  return seedDb;
}

function writeDb(db: MockDb) {
  localStorage.setItem(MOCK_DB_STORAGE_KEY, JSON.stringify(db));
}

function getCurrentUser(db: MockDb) {
  const authUser = useAuthStore.getState().user;

  if (!authUser) {
    throw createMockError("Faca login para continuar.", 401);
  }

  const user = db.users.find((candidate) => candidate.id === authUser.id);

  if (!user) {
    throw createMockError("Sessao expirada. Faca login novamente.", 401);
  }

  return user;
}

function parsePath(url: string) {
  return new URL(url, window.location.origin);
}

function toPublicUser(user: MockUser) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
  };
}

function sortPosts(posts: MockPost[]) {
  return [...posts].sort(
    (first, second) =>
      new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime(),
  );
}

async function mockGet<T>(url: string): Promise<MockResponse<T>> {
  await wait();

  const db = await readDb();
  const request = parsePath(url);

  if (request.pathname === "/posts") {
    const page = Number(request.searchParams.get("page") ?? "1");
    const start = (page - 1) * PAGE_LIMIT;
    const posts = sortPosts(db.posts);

    return {
      data: {
        posts: posts.slice(start, start + PAGE_LIMIT),
        total: posts.length,
        page,
        limit: PAGE_LIMIT,
      } as T,
    };
  }

  throw createMockError("Rota local nao encontrada.", 404);
}

async function mockPost<T>(
  url: string,
  payload?: unknown,
): Promise<MockResponse<T>> {
  await wait();

  const db = await readDb();
  const request = parsePath(url);

  if (request.pathname === "/auth/login") {
    const loginPayload = payload as LoginPayload;
    const user = db.users.find(
      (candidate) =>
        candidate.email.toLowerCase() === loginPayload.email.toLowerCase() &&
        candidate.password === loginPayload.password,
    );

    if (!user) {
      throw createMockError("E-mail ou senha invalidos.", 401);
    }

    return {
      data: {
        token: `mock-token-${user.id}`,
        user: toPublicUser(user),
      } as T,
    };
  }

  if (request.pathname === "/auth/register") {
    const registerPayload = payload as RegisterPayload;
    const emailExists = db.users.some(
      (candidate) =>
        candidate.email.toLowerCase() === registerPayload.email.toLowerCase(),
    );

    if (emailExists) {
      throw createMockError("Este e-mail ja esta cadastrado.", 409);
    }

    const nextUser: MockUser = {
      id: Math.max(0, ...db.users.map((user) => user.id)) + 1,
      name: registerPayload.name,
      email: registerPayload.email,
      password: registerPayload.password,
    };

    db.users.push(nextUser);
    writeDb(db);

    return { data: toPublicUser(nextUser) as T };
  }

  if (request.pathname === "/auth/logout") {
    return { data: null as T };
  }

  if (request.pathname === "/posts") {
    const currentUser = getCurrentUser(db);
    const postPayload = payload as PostPayload;
    const nextPost: MockPost = {
      id: Math.max(0, ...db.posts.map((post) => post.id)) + 1,
      title: postPayload.title,
      content: postPayload.content,
      image: postPayload.image ?? null,
      authorId: currentUser.id,
      createdAt: new Date().toISOString(),
      authorName: currentUser.name,
      likesCount: 0,
    };

    db.posts.push(nextPost);
    writeDb(db);

    return { data: nextPost as T };
  }

  const likeMatch = request.pathname.match(/^\/posts\/(\d+)\/like$/);

  if (likeMatch) {
    getCurrentUser(db);

    const postId = Number(likeMatch[1]);
    const post = db.posts.find((candidate) => candidate.id === postId);

    if (!post) {
      throw createMockError("Post nao encontrado.", 404);
    }

    return { data: { liked: true } as T };
  }

  throw createMockError("Rota local nao encontrada.", 404);
}

async function mockPut<T>(
  url: string,
  payload?: unknown,
): Promise<MockResponse<T>> {
  await wait();

  const db = await readDb();
  const currentUser = getCurrentUser(db);
  const request = parsePath(url);
  const postMatch = request.pathname.match(/^\/posts\/(\d+)$/);

  if (!postMatch) {
    throw createMockError("Rota local nao encontrada.", 404);
  }

  const postId = Number(postMatch[1]);
  const post = db.posts.find((candidate) => candidate.id === postId);

  if (!post) {
    throw createMockError("Post nao encontrado.", 404);
  }

  if (post.authorId !== currentUser.id) {
    throw createMockError("Voce so pode editar seus proprios posts.", 403);
  }

  const postPayload = payload as PostPayload | undefined;
  post.title = postPayload?.title ?? post.title;
  post.content = postPayload?.content ?? post.content;
  post.image = postPayload?.image ?? null;
  writeDb(db);

  return { data: post as T };
}

async function mockDelete<T>(url: string): Promise<MockResponse<T>> {
  await wait();

  const db = await readDb();
  const currentUser = getCurrentUser(db);
  const request = parsePath(url);
  const postMatch = request.pathname.match(/^\/posts\/(\d+)$/);

  if (!postMatch) {
    throw createMockError("Rota local nao encontrada.", 404);
  }

  const postId = Number(postMatch[1]);
  const post = db.posts.find((candidate) => candidate.id === postId);

  if (!post) {
    throw createMockError("Post nao encontrado.", 404);
  }

  if (post.authorId !== currentUser.id) {
    throw createMockError("Voce so pode excluir seus proprios posts.", 403);
  }

  db.posts = db.posts.filter((candidate) => candidate.id !== postId);
  writeDb(db);

  return { data: null as T };
}

export const mockApi = {
  get: mockGet,
  post: mockPost,
  put: mockPut,
  delete: mockDelete,
};
