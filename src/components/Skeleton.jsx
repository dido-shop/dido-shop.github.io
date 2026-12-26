export function Skeleton({ className = '' }) {
  return <span className={`skeleton ${className}`.trim()} aria-hidden="true" />
}

export function ProductGridSkeleton({ count = 4 }) {
  return (
    <div className="product-grid" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <article className="product-card skeleton-card" key={index}>
          <Skeleton className="skeleton-media" />
          <div className="product-body">
            <Skeleton className="skeleton-line" />
            <Skeleton className="skeleton-line short" />
            <Skeleton className="skeleton-line price" />
          </div>
        </article>
      ))}
    </div>
  )
}

export function ShopPageSkeleton({ title = true }) {
  return (
    <main className="page">
      {title && (
        <section className="page-hero">
          <div className="wrap">
            <Skeleton className="skeleton-line short" />
            <Skeleton className="skeleton-title" />
            <Skeleton className="skeleton-line" />
          </div>
        </section>
      )}
      <section className="section">
        <div className="wrap">
          <ProductGridSkeleton />
        </div>
      </section>
    </main>
  )
}

export function AdminListSkeleton({ rows = 5 }) {
  return (
    <div className="admin-skeleton" aria-hidden="true">
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton className="skeleton-row" key={index} />
      ))}
    </div>
  )
}
