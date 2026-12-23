import { timeAgo } from '../lib/format.js';
import { translateUrl } from '../lib/intel.js';

/** A few stories with their source, in the stock details and inside a group. */
export default function NewsList({ items }) {
  return (
    <ul className="divide-y divide-hair border-y border-hair">
      {items.map((n) => (
        <li key={n.id} className="py-2.5">
          <a href={n.url} target="_blank" rel="noreferrer" lang={n.lang === 'zh' ? 'zh-Hant' : 'en'} className="underline-offset-4 hover:underline">{n.title}</a>
          <span className="mt-0.5 flex gap-3 text-sm text-mute">
            {timeAgo(n.time)}，{n.source}
            {n.lang !== 'zh' && <a href={translateUrl(n.title)} target="_blank" rel="noreferrer" className="text-ink underline decoration-edge underline-offset-4 hover:decoration-ink">翻成中文</a>}
          </span>
        </li>
      ))}
    </ul>
  );
}
