import { MagnifyingGlassIcon } from "@heroicons/react/24/outline";

type SearchBarProps = {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
};

export function SearchBar({
  value,
  onChange,
  placeholder = "Buscar por post...",
}: SearchBarProps) {
  return (
    <label className="flex h-10 w-full max-w-[708px] items-center gap-3 rounded-md border border-[rgba(var(--stroke-rgb),0.95)] bg-[rgba(var(--surface-rgb))] px-4 text-[var(--text-50)] transition focus-within:border-[rgba(var(--accent-rgb),0.78)] focus-within:shadow-[0_0_0_3px_rgba(var(--accent-rgb),0.12)]">
      <MagnifyingGlassIcon className="h-5 w-5 shrink-0 text-[var(--text-500)]" />

      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label="Buscar posts"
        className="h-full w-full border-0 bg-transparent text-sm text-[var(--text-50)] outline-none placeholder:text-[var(--text-500)]"
      />
    </label>
  );
}