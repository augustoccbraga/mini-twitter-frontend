import { ArrowLeftStartOnRectangleIcon } from "@heroicons/react/24/outline";
import { Link } from "react-router";
import { SearchBar } from "./SearchBar";
import { ThemeToggle } from "./ThemeToggle";

type HeaderUser = {
  id: number;
  name: string;
  email: string;
};

type HomeHeaderProps = {
  search: string;
  onSearchChange: (value: string) => void;
  isAuthenticated: boolean;
  user: HeaderUser | null;
  onLogout: () => void;
  isLoggingOut: boolean;
};

export function HomeHeader({
  search,
  onSearchChange,
  isAuthenticated,
  user,
  onLogout,
  isLoggingOut,
}: HomeHeaderProps) {
  return (
    <header className="app-header sticky top-0 z-20 backdrop-blur-xl">
      <div className="mx-auto w-full gap-4 px-4 py-3 sm:px-6 grid grid-cols-[minmax(0,1fr)_auto] grid-rows-[auto_auto] md:items-center md:gap-4 md:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,720px)_minmax(0,1fr)] xl:grid-rows-1 xl:gap-4 xl:px-10 lg:py-[10px]">
        <div className="flex min-w-0 items-center justify-start md:col-start-1 md:row-start-1">
          <span className="app-brand-text shrink-0 text-[1rem] font-medium tracking-[-0.03em] sm:text-[1.05rem] lg:text-[1.2rem]">
            Mini Twitter
          </span>
        </div>

        <div className="flex min-w-0 items-center justify-center col-span-2 row-start-2 xl:col-span-1 xl:col-start-2 xl:row-start-1">
          <SearchBar value={search} onChange={onSearchChange} />
        </div>

        <div className="flex min-w-0 flex-wrap items-center justify-end gap-2 sm:flex-nowrap sm:gap-2 gap-3">
          <ThemeToggle />

          {isAuthenticated && user ? (
            <button
              type="button"
              onClick={onLogout}
              disabled={isLoggingOut}
              className="app-surface-muted flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--text-200)] transition hover:opacity-90 disabled:opacity-60 sm:h-9 sm:w-9 md:h-10 md:w-10 lg:h-11 lg:w-11"
              title={isLoggingOut ? "Saindo..." : "Sair"}
              aria-label={isLoggingOut ? "Saindo..." : "Sair"}
            >
              <ArrowLeftStartOnRectangleIcon className="h-4 w-4 sm:h-4 sm:w-4 md:h-5 md:w-5" />
            </button>
          ) : (
            <div className="flex flex-wrap items-center justify-end gap-2 sm:flex-nowrap sm:gap-2 md:gap-3">
              <Link
                to="/auth?mode=register"
                className="flex h-8 shrink-0 items-center justify-center whitespace-nowrap rounded-full border border-[var(--stroke-500)] bg-transparent px-3 text-xs font-semibold text-[var(--text-50)] transition hover:bg-[var(--surface-800)] sm:h-9 sm:px-4 sm:text-sm md:h-10 md:px-6 lg:h-11 lg:px-8"
              >
                Registrar-se
              </Link>

              <Link
                to="/auth?mode=login"
                className="app-button-primary flex h-8 shrink-0 items-center justify-center whitespace-nowrap rounded-full px-3 text-xs font-semibold sm:h-9 sm:px-4 sm:text-sm md:h-10 md:px-6 lg:h-11 lg:px-8"
              >
                Login
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
