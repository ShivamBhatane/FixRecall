import type { Fix } from '@fixrecall/shared';

import { ExternalLinkIcon, InboxIcon } from '../../../components/Icons';
import { formatSavedDate, getExcerpt, getSourceDomain } from '../../../lib/domain';

interface FixListProps {
  fixes: Fix[];
  loading: boolean;
}

function EmptyState() {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 px-4 py-7 text-center">
      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-indigo-50 text-indigo-500">
        <InboxIcon className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-slate-800">No fixes saved yet</h3>
      <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-slate-500">
        Highlight text on any page, right-click it, and choose “Save to FixRecall”. Or fill in the
        form above anytime.
      </p>
    </div>
  );
}

function FixCard({ fix }: { fix: Fix }) {
  const domain = fix.sourceDomain || getSourceDomain(fix.sourceUrl);

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm transition hover:border-indigo-200 hover:shadow-md">
      <h3 className="text-sm font-semibold leading-snug text-slate-900">{fix.title}</h3>

      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500">
        {fix.sourceUrl ? (
          <a
            href={fix.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:text-indigo-700 hover:underline"
          >
            {domain || 'Source'}
            <ExternalLinkIcon className="h-3 w-3" />
          </a>
        ) : (
          <span>Manual entry</span>
        )}
        <span aria-hidden="true">·</span>
        <time dateTime={fix.createdAt}>{formatSavedDate(fix.createdAt)}</time>
      </div>

      {fix.errorText ? (
        <div className="mt-3 rounded-lg bg-rose-50/70 px-2.5 py-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-rose-500">Error</p>
          <p
            className="mt-0.5 whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-700"
            title={fix.errorText}
          >
            {getExcerpt(fix.errorText, 220)}
          </p>
        </div>
      ) : null}

      {fix.solutionText ? (
        <div className="mt-2 rounded-lg bg-emerald-50/70 px-2.5 py-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-600">Fix</p>
          <p
            className="mt-0.5 whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-700"
            title={fix.solutionText}
          >
            {getExcerpt(fix.solutionText, 260)}
          </p>
        </div>
      ) : null}

      {fix.note ? (
        <p className="mt-2 text-xs leading-relaxed text-slate-600">
          <span className="font-semibold text-slate-700">Note:</span> {fix.note}
        </p>
      ) : null}

      {fix.tags.length > 0 ? (
        <ul className="mt-2.5 flex flex-wrap gap-1.5" aria-label="Tags">
          {fix.tags.map((tag) => (
            <li
              key={tag}
              className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-700"
            >
              #{tag}
            </li>
          ))}
        </ul>
      ) : null}
    </article>
  );
}

export function FixList({ fixes, loading }: FixListProps) {
  return (
    <section aria-labelledby="saved-fixes-heading" className="space-y-3">
      <div className="flex items-end justify-between gap-2 px-0.5">
        <div>
          <h2 id="saved-fixes-heading" className="text-sm font-semibold text-slate-900">
            Saved fixes
          </h2>
          <p className="text-xs text-slate-500">Stored on this device for now.</p>
        </div>
        <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
          {fixes.length}
        </span>
      </div>

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-5 text-center text-xs text-slate-500">
          Loading saved fixes…
        </div>
      ) : fixes.length === 0 ? (
        <EmptyState />
      ) : (
        <ul className="space-y-2.5">
          {fixes.map((fix) => (
            <li key={fix.id}>
              <FixCard fix={fix} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
