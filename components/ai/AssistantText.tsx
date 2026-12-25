import React from 'react';
import { useData } from '../../context/DataContext';
import { resolveAssistantLink, type LinkContext } from '../../utils/assistantLinks';
import { parseAnswer, type Block, type Inline } from '../../utils/assistantMarkdown';

interface AssistantTextProps {
  text: string;
  onNavigate: (path: string) => void;
}

const LINK_CLASS = 'rounded-sm font-medium text-brand-700 underline decoration-brand-500/40 underline-offset-2 transition-colors hover:decoration-brand-500 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-300';

const InlineText: React.FC<{ part: Inline; context: LinkContext; onNavigate: (path: string) => void }> = ({ part, context, onNavigate }) => {
  if (part.type !== 'link') return part.type === 'bold' ? <strong>{part.text}</strong> : <>{part.text}</>;
  const link = resolveAssistantLink(part.href, context);
  if (!link) return <>{part.text}</>;
  if (link.kind === 'external') return <a href={link.href} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>{part.text}</a>;
  return (
    <a
      href={link.path}
      className={LINK_CLASS}
      onClick={(e) => {
        // Ctrl/Cmd-click and friends keep opening a new tab, like any other link
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        onNavigate(link.path);
      }}
    >
      {part.text}
    </a>
  );
};

const BlockText: React.FC<{ block: Block; children: React.ReactNode }> = ({ block, children }) => {
  if (block.type === 'space') return <span className="block h-2" />;
  if (block.type === 'heading') return <span className="block pt-1 font-semibold text-slate-900 first:pt-0 dark:text-white">{children}</span>;
  if (block.type === 'item') {
    return (
      <span className="flex gap-2">
        <span className="shrink-0 text-brand-700 dark:text-brand-400">{block.marker}</span>
        <span className="min-w-0">{children}</span>
      </span>
    );
  }
  return <span className="block">{children}</span>;
};

/** An answer, with only the links resolveAssistantLink vouches for. */
export const AssistantText: React.FC<AssistantTextProps> = ({ text, onNavigate }) => {
  const { settings } = useData();
  const context: LinkContext = {
    origin: window.location.origin,
    trustedUrls: [settings.mapsUrl, settings.instagramUrl, settings.facebookPageId ? `https://www.facebook.com/${settings.facebookPageId}` : undefined],
    contactEmail: settings.contactEmail,
    contactPhone: settings.phone,
  };
  return (
    <span className="flex flex-col gap-0.5 wrap-anywhere">
      {parseAnswer(text).map((block, i) => (
        <BlockText key={i} block={block}>
          {block.content.map((part, j) => <InlineText key={j} part={part} context={context} onNavigate={onNavigate} />)}
        </BlockText>
      ))}
    </span>
  );
};
