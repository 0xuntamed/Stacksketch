import { Component, type ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { safeUrl } from '../lib/url';

const remarkPlugins = [remarkGfm];
const rehypePlugins = [() => refuseDeepNesting];

/** Real notes stay far below this. Around 1000 levels, the browser tab itself crashes. */
const MAX_DEPTH = 100;

type Tree = { children?: unknown[] };

/** Throws before anything is drawn, so PlainTextOnError takes over. */
function refuseDeepNesting(root: Tree) {
  let level: Tree[] = [root];
  for (let depth = 0; level.length > 0; depth++) {
    if (depth > MAX_DEPTH) throw new Error('The notes are nested too deeply.');
    level = level.flatMap((item) => (item.children ?? []) as Tree[]);
  }
}

/**
 * Notes are untrusted. react-markdown never renders raw HTML, links keep only http, https and
 * mailto, and images become links, so opening a diagram loads nothing from another site.
 */
export function Markdown({ text }: { text: string }) {
  return (
    <div className="markdown">
      <PlainTextOnError key={text} text={text}>
        <ReactMarkdown
          remarkPlugins={remarkPlugins}
          rehypePlugins={rehypePlugins}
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
      </PlainTextOnError>
    </div>
  );
}

/** Some notes cannot be rendered, such as thousands of nested quotes. They must not stop the app. */
class PlainTextOnError extends Component<{ text: string; children: ReactNode }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <>
        <p className="text-ink-soft">
          These notes are too complex to format. This is the plain text:
        </p>
        <p className="wrap-anywhere whitespace-pre-wrap">{this.props.text}</p>
      </>
    );
  }
}

/** A link that opens in a new tab, or plain text when the URL is not allowed. */
export function SafeLink({ url, children }: { url: string; children: ReactNode }) {
  const href = safeUrl(url);
  if (!href) return <span>{children}</span>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-accent underline">
      {children}
    </a>
  );
}
