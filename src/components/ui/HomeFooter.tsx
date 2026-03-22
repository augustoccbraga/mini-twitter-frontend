type FooterProps = {
  title?: string;
};

export function Footer({ title = "Mini Twitter" }: FooterProps) {
  function handleScrollToTop() {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  return (
    <footer className="app-footer">
      <div className="flex h-[56px] w-full items-center px-6 sm:px-10">
        <button
          type="button"
          onClick={handleScrollToTop}
          className="app-brand-text cursor-pointer bg-transparent p-0 text-[1rem] font-medium tracking-[-0.03em] sm:text-[1.2rem]"
        >
          {title}
        </button>
      </div>
    </footer>
  );
}