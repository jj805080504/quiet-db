import Link from "next/link";

export function StatusBanner({
  kind,
  title,
  body,
  retryHref,
  showHomeLink,
}: {
  kind: "empty" | "slow" | "error" | "stale";
  title: string;
  body: string;
  retryHref?: string;
  showHomeLink?: boolean;
}) {
  const cls =
    kind === "error"
      ? "status-banner status-banner-danger"
      : kind === "slow" || kind === "stale"
        ? "status-banner status-banner-warn"
        : "status-banner";

  return (
    <section className={cls} role={kind === "error" ? "alert" : "status"} aria-live="polite">
      <h2 className="status-banner-title">{title}</h2>
      <p className="status-banner-body">{body}</p>
      {(retryHref || showHomeLink) && (
        <div className="status-banner-actions">
          {retryHref && (
            <Link href={retryHref} className="btn-secondary">
              다시 불러오기
            </Link>
          )}
          {showHomeLink && (
            <Link href="/" className="btn-secondary">
              기본 소음계로 돌아가기
            </Link>
          )}
        </div>
      )}
    </section>
  );
}
