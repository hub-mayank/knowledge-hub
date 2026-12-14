import Link from "next/link";
import type { DocumentLinkView } from "@/modules/knowledge/application/knowledge-link-service";
import { normalizeLinkKey } from "@/modules/knowledge/domain/link-resolution";
import { documentPath } from "./rendered-links";

// Editable Hub pages have no source path. Their indexed backlinks resolve by title.
export function RenameImpact({ previous, title, links }: {
  previous: string;
  title: string;
  links: DocumentLinkView | null;
}) {
  if (previous === title || !links || (!links.backlinkTotal && !links.index.stale)) return null;
  const { backlinks, backlinkTotal, workspaceId } = links;
  const sameKey = normalizeLinkKey(previous) === normalizeLinkKey(title);
  return (
    <aside aria-label="Rename impact" className="mb-3 break-words rounded-md border border-kh-border p-3 text-body-sm">
      <p role="status">
        {backlinkTotal > 0 && <>
          {backlinkTotal} {backlinkTotal === 1 ? "document links" : "documents link"} to “{previous}”.{" "}
          {sameKey
            ? "Links still match this spelling, but a duplicate title may take priority."
            : "After autosave, links using that title may break or open a different page."}{" "}
          The page URL stays the same.
        </>}
        {links.index.stale > 0 && " The link index is incomplete. Other pages may also be affected."}
      </p>
      {backlinks.length > 0 && <details className="mt-1">
        <summary className="kh-focus-ring cursor-pointer font-medium">Review incoming links</summary>
        <ul className="max-h-40 overflow-auto">
          {backlinks.map(page => <li key={page.documentId}>
            <Link prefetch={false} className="underline kh-focus-ring" href={documentPath(workspaceId, page.sourceId, page.documentId)}>
              {page.title}
            </Link> · {page.sourceName} {page.count > 1 && `×${page.count}`}
          </li>)}
        </ul>
        {backlinkTotal > backlinks.length && <p>and {backlinkTotal - backlinks.length} more</p>}
      </details>}
    </aside>
  );
}
