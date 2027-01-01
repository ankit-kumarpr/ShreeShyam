import Breadcrumbs from "./Breadcrumbs";

export default function PageHeader({ title, count, subtitle, crumbs, action }) {
  return (
    <div className="mb-6 sm:mb-8">
      <Breadcrumbs items={crumbs || [{ label: title }]} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[32px] sm:leading-tight">
            {title}
            {count !== undefined && <span className="ml-2 text-lg font-semibold text-muted-strong sm:text-xl">({count})</span>}
          </h1>
          {subtitle && <p className="mt-1.5 text-sm text-muted-strong sm:text-base">{subtitle}</p>}
        </div>
        {action}
      </div>
    </div>
  );
}
