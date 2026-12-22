// The homepage is a separate document, so leaving /resume is a full page load.
export function navigate(href) {
  const url = new URL(href, window.location.origin);
  const samePage = url.pathname === window.location.pathname;
  if (!samePage) {
    window.location.assign(url);
    return;
  }
  if (url.hash) window.history.replaceState({}, "", url.hash);
  requestAnimationFrame(() => {
    const target = url.hash && document.querySelector(url.hash);
    if (target) target.scrollIntoView({ behavior: "smooth" });
    else window.scrollTo({ top: 0, behavior: "smooth" });
  });
}

export function usePath() {
  return window.location.pathname.replace(/\/+$/, "") || "/";
}

export function Link({ href, onClick, ...rest }) {
  const internal = href.startsWith("/");
  return (
    <a
      href={href}
      onClick={(e) => {
        onClick?.(e);
        if (!internal || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        navigate(href);
      }}
      {...rest}
    />
  );
}
