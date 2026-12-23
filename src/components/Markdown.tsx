import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { safeUrl } from '../lib/url';

const plugins = [remarkGfm];

/**
 * Notes are untrusted. react-markdown never renders raw HTML, links keep only http, https and
 * mailto, and images become links, so opening a diagram loads nothing from another site.
 */
export function Markdown({ text }: { text: string }) {
  return (
    <div className="markdown">
      <ReactMarkdown
        remarkPlugins={plugins}
        urlTransform={(url) => safeUrl(url) ?? ''}
        components={{
          a: ({ href, children }) => <SafeLink url={href ?? ''}>{children}</SafeLink>,
          img: ({ src, alt }) => (
            <SafeLink url={typeof src === 'string' ? src : ''}>{alt || 'image'}</SafeLink>
          ),
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}

/** A link that opens in a new tab, or plain text when the URL is not allowed. */
export function SafeLink({ url, children }: { url: string; children: React.ReactNode }) {
  const href = safeUrl(url);
  if (!href) return <span>{children}</span>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-accent underline">
      {children}
    </a>
  );
}
