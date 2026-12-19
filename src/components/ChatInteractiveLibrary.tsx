import React, { Suspense, lazy, memo, useMemo, useState } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  BarChart3,
  BookOpen,
  Check,
  CheckSquare,
  Copy,
  Layers,
  ListChecks,
  Search,
  Sparkles,
  Square,
  Vote,
} from 'lucide-react';
import type { ChatRichWidget } from '../types/transmission';

const LazyChatChartWidget = lazy(() => import('./ChatChartWidget'));
import {
  decodeMathToken,
  parseLatexTokens,
  preprocessMarkdownMath,
  renderLatexToPlainUnicode,
  type MathAstNode,
} from '../core/mathFormulaRenderer';

const ACCENT_GLYPH: Record<'hat' | 'tilde' | 'vec' | 'dot' | 'ddot', string> = {
  hat: '^',
  tilde: '˜',
  vec: '→',
  dot: '·',
  ddot: '··',
};

function renderMathNodes(nodes: MathAstNode[], keyPrefix: string): React.ReactNode[] {
  return nodes.map((node, idx) => {
    const key = `${keyPrefix}-${idx}`;
    switch (node.type) {
      case 'text':
        return node.italic ? (
          <span key={key} className="math-var">
            {node.value}
          </span>
        ) : (
          <React.Fragment key={key}>{node.value}</React.Fragment>
        );
      case 'bold':
        return (
          <strong key={key} className="font-semibold text-white">
            {renderMathNodes(node.children, key)}
          </strong>
        );
      case 'frac':
        return (
          <span
            key={key}
            className="inline-flex flex-col items-center align-middle mx-1 leading-[1.1] text-[0.86em]"
          >
            <span className="border-b border-cyan-300/65 px-1.5 pb-[2px]">
              {renderMathNodes(node.num, `${key}-n`)}
            </span>
            <span className="px-1.5 pt-[2px]">{renderMathNodes(node.den, `${key}-d`)}</span>
          </span>
        );
      case 'sqrt':
        return (
          <span key={key} className="inline-flex items-baseline mx-0.5">
            <span className="text-cyan-300 select-none mr-[1px]">√</span>
            <span className="border-t border-cyan-300/65 px-1 leading-tight">
              {renderMathNodes(node.body, `${key}-s`)}
            </span>
          </span>
        );
      case 'overline':
        return (
          <span key={key} className="inline-block border-t border-cyan-200/75 leading-tight px-[1px]">
            {renderMathNodes(node.body, `${key}-ol`)}
          </span>
        );
      case 'underline':
        return (
          <span key={key} className="inline-block border-b border-cyan-200/75 leading-tight px-[1px]">
            {renderMathNodes(node.body, `${key}-ul`)}
          </span>
        );
      case 'boxed':
        return (
          <span
            key={key}
            className="inline-flex items-baseline rounded border border-cyan-400/45 bg-cyan-500/10 px-1.5 py-[1px] mx-0.5"
          >
            {renderMathNodes(node.body, `${key}-bx`)}
          </span>
        );
      case 'accent':
        return (
          <span key={key} className="relative inline-flex flex-col items-center leading-none mx-[1px]">
            <span
              aria-hidden="true"
              className="text-[0.62em] leading-none text-cyan-300/90 -mb-[0.15em] select-none"
            >
              {ACCENT_GLYPH[node.kind]}
            </span>
            <span>{renderMathNodes(node.body, `${key}-ac`)}</span>
          </span>
        );
      case 'matrix': {
        const leftFence =
          node.fence === 'paren'
            ? '('
            : node.fence === 'bracket'
              ? '['
              : node.fence === 'pipe'
                ? '|'
                : node.fence === 'brace' || node.fence === 'cases'
                  ? '{'
                  : '';
        const rightFence =
          node.fence === 'paren'
            ? ')'
            : node.fence === 'bracket'
              ? ']'
              : node.fence === 'pipe'
                ? '|'
                : node.fence === 'brace'
                  ? '}'
                  : '';
        return (
          <span key={key} className="inline-flex items-center align-middle mx-1">
            {leftFence && (
              <span className="text-cyan-300/80 text-[1.45em] font-light leading-none mr-1 select-none">
                {leftFence}
              </span>
            )}
            <span className="inline-flex flex-col gap-0.5">
              {node.rows.map((row, rIdx) => (
                <span key={`${key}-r${rIdx}`} className="inline-flex items-baseline gap-3">
                  {row.map((cell, cIdx) => (
                    <span key={`${key}-r${rIdx}-c${cIdx}`} className="text-left">
                      {renderMathNodes(cell, `${key}-r${rIdx}-c${cIdx}`)}
                    </span>
                  ))}
                </span>
              ))}
            </span>
            {rightFence && (
              <span className="text-cyan-300/80 text-[1.45em] font-light leading-none ml-1 select-none">
                {rightFence}
              </span>
            )}
          </span>
        );
      }
      case 'sub':
        return (
          <span key={key} className="inline-flex items-baseline">
            {renderMathNodes([node.base], `${key}-b`)}
            <sub className="ml-[0.5px]">{renderMathNodes(node.sub, `${key}-sub`)}</sub>
          </span>
        );
      case 'sup':
        return (
          <span key={key} className="inline-flex items-baseline">
            {renderMathNodes([node.base], `${key}-b`)}
            <sup className="ml-[0.5px]">{renderMathNodes(node.sup, `${key}-sup`)}</sup>
          </span>
        );
      case 'subsup':
        return (
          <span key={key} className="inline-flex items-baseline">
            {renderMathNodes([node.base], `${key}-b`)}
            <span className="inline-flex flex-col leading-none text-[0.68em] text-cyan-300/90 ml-[1px] align-middle">
              <span>{renderMathNodes(node.sup, `${key}-sup`)}</span>
              <span>{renderMathNodes(node.sub, `${key}-sub`)}</span>
            </span>
          </span>
        );
    }
  });
}

export const MathFormulaView: React.FC<{
  latex: string;
  display?: boolean;
  className?: string;
}> = memo(({ latex, display = false, className = '' }) => {
  const nodes = useMemo(() => parseLatexTokens(latex), [latex]);
  const plainLabel = useMemo(() => renderLatexToPlainUnicode(latex), [latex]);

  if (display) {
    return (
      <span
        role="math"
        aria-label={plainLabel}
        className={`math-display block my-2.5 rounded-xl px-4 py-3 text-cyan-50 text-[15px] leading-relaxed overflow-x-auto text-center ${className}`}
      >
        <span className="inline-flex flex-wrap items-center justify-center gap-x-0.5 gap-y-1">
          {renderMathNodes(nodes, 'mb')}
        </span>
      </span>
    );
  }

  const allowWrap = plainLabel.length > 26;
  return (
    <span
      role="math"
      aria-label={plainLabel}
      className={`math-inline align-baseline ${
        allowWrap ? 'inline break-words' : 'inline-flex items-baseline whitespace-nowrap'
      } ${className}`}
    >
      {renderMathNodes(nodes, 'mi')}
    </span>
  );
});
MathFormulaView.displayName = 'MathFormulaView';

function extractPlainText(node: React.ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractPlainText).join('');
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractPlainText(node.props.children);
  }
  return '';
}

const REMARK_PLUGINS = [remarkGfm];

const CopyCodeButton: React.FC<{ code: string }> = memo(({ code }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1 text-zinc-300 hover:text-cyan-300 cursor-pointer transition-colors"
    >
      {copied ? (
        <>
          <Check className="w-3 h-3 text-emerald-400" />
          Skopiowano
        </>
      ) : (
        <>
          <Copy className="w-3 h-3" />
          Kopiuj
        </>
      )}
    </button>
  );
});
CopyCodeButton.displayName = 'CopyCodeButton';

const MARKDOWN_COMPONENTS: Components = {
  p: ({ children }) => {
    const plain = extractPlainText(children).trim();
    if (plain.startsWith('✓ [Auto-Sync') || plain.startsWith('[Auto-Sync')) {
      return (
        <p className="rounded-lg border border-emerald-500/20 bg-emerald-950/20 px-3 py-2 text-[12px] leading-relaxed font-mono text-emerald-200/90 tabular-nums">
          {children}
        </p>
      );
    }
    return <p className="leading-[1.72]">{children}</p>;
  },
  hr: () => (
    <hr className="my-3 border-0 h-px bg-gradient-to-r from-cyan-400/40 via-zinc-700/50 to-transparent" />
  ),
  a: ({ href, children }) => {
    const safeHref =
      typeof href === 'string' && /^https?:\/\//i.test(href.trim()) ? href.trim() : null;
    if (!safeHref) {
      return <span className="text-cyan-300 underline decoration-dotted">{children}</span>;
    }
    return (
      <a
        href={safeHref}
        target="_blank"
        rel="noopener noreferrer"
        className="text-cyan-300 underline decoration-cyan-400/50 underline-offset-2 hover:text-cyan-200 transition-colors"
      >
        {children}
      </a>
    );
  },
  strong: ({ children }) => <strong className="font-semibold text-white">{children}</strong>,
  em: ({ children }) => <em className="italic text-cyan-200/90">{children}</em>,
  ul: ({ children }) => (
    <ul className="space-y-1.5 pl-4 list-disc marker:text-cyan-400/80">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="space-y-1.5 pl-5 list-decimal marker:text-cyan-400/80">{children}</ol>
  ),
  li: ({ children }) => <li className="leading-[1.7]">{children}</li>,
  h1: ({ children }) => (
    <h3 className="font-display text-[16px] font-semibold text-white pt-1.5">{children}</h3>
  ),
  h2: ({ children }) => (
    <h4 className="font-display text-[14.5px] font-semibold text-cyan-100 pt-1">{children}</h4>
  ),
  h3: ({ children }) => (
    <h5 className="font-display text-[13.5px] font-semibold text-cyan-200/90 pt-0.5">{children}</h5>
  ),
  blockquote: ({ children }) => (
    <blockquote className="rounded-lg border border-cyan-400/25 bg-cyan-950/15 px-3.5 py-2 text-zinc-300">
      {children}
    </blockquote>
  ),
  table: ({ children }) => (
    <div className="overflow-x-auto rounded-lg border border-zinc-800/85 bg-[#0b0d11]">
      <table className="w-full text-xs font-mono tabular-nums border-collapse">{children}</table>
    </div>
  ),
  thead: ({ children }) => <thead className="bg-[#12151b] text-cyan-200">{children}</thead>,
  th: ({ children }) => (
    <th className="text-left px-3 py-2 border-b border-zinc-800 font-semibold">{children}</th>
  ),
  td: ({ children }) => (
    <td className="px-3 py-2 border-b border-zinc-800/50 text-zinc-200">{children}</td>
  ),
  code: ({ className, children, ...props }) => {
    const raw = String(children ?? '').replace(/\n$/, '');
    const mathToken = !className ? decodeMathToken(raw) : null;
    if (mathToken) {
      return <MathFormulaView latex={mathToken.latex} display={mathToken.display} />;
    }
    const isBlock = Boolean(className) || raw.includes('\n');
    if (!isBlock) {
      return (
        <code
          className="rounded px-1.5 py-0.5 text-[12px] font-mono bg-[#0b0d11] border border-zinc-700/65 text-cyan-200 break-words [overflow-wrap:anywhere]"
          {...props}
        >
          {children}
        </code>
      );
    }
    const lang = className?.replace(/^language-/, '') || 'code';
    return (
      <div className="rounded-lg border border-zinc-800/85 bg-[#0b0d11] overflow-hidden my-2">
        <div className="flex items-center justify-between px-3 py-1.5 border-b border-zinc-800/80 bg-[#12151b] text-[11px] font-mono text-zinc-400">
          <span>{lang}</span>
          <CopyCodeButton code={raw} />
        </div>
        <pre className="p-3 text-[12px] font-mono text-zinc-200 overflow-x-auto whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
          <code>{raw}</code>
        </pre>
      </div>
    );
  },
};

export const RichMarkdownRenderer: React.FC<{ content: string }> = memo(({ content }) => {
  const processedContent = useMemo(() => preprocessMarkdownMath(content), [content]);

  return (
    <div className="space-y-2.5 text-[14px] leading-[1.72] text-zinc-100 break-words [overflow-wrap:anywhere] min-w-0 max-w-full">
      <ReactMarkdown remarkPlugins={REMARK_PLUGINS} components={MARKDOWN_COMPONENTS}>
        {processedContent}
      </ReactMarkdown>
    </div>
  );
});

export const RechartsInteractiveWidget: React.FC<{
  widget: Extract<ChatRichWidget, { kind: 'chart' }>;
}> = memo(({ widget }) => (
  <Suspense
    fallback={
      <div className="border border-slate-800 bg-[#070a11] p-3.5 text-xs font-mono text-slate-400">
        Ładowanie wykresu...
      </div>
    }
  >
    <LazyChatChartWidget widget={widget} />
  </Suspense>
));

export const InteractiveTabsWidget: React.FC<{
  widget: Extract<ChatRichWidget, { kind: 'interactive-tabs' }>;
}> = memo(({ widget }) => {
  const [activeTabId, setActiveTabId] = useState(widget.tabs[0]?.id ?? '');
  const activeTab = widget.tabs.find((t) => t.id === activeTabId) ?? widget.tabs[0];

  return (
    <div
      data-testid="chat-interactive-tabs"
      className="rounded-xl border border-cyan-500/25 bg-[#070b13] p-4 space-y-3"
    >
      <div className="space-y-0.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-cyan-200">
          <Layers className="w-3.5 h-3.5 text-cyan-400" />
          <span>{widget.title}</span>
        </div>
        {widget.subtitle && <div className="text-[11px] font-mono text-slate-400">{widget.subtitle}</div>}
      </div>

      <div role="tablist" aria-label={widget.title} className="flex flex-wrap gap-1.5 border-b border-slate-800 pb-2">
        {widget.tabs.map((tab) => {
          const isSelected = tab.id === activeTab?.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveTabId(tab.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono border cursor-pointer transition-colors ${
                isSelected
                  ? 'border-cyan-400 bg-cyan-500/15 text-cyan-100'
                  : 'border-slate-800 bg-[#0b101b] text-slate-400 hover:border-slate-700 hover:text-slate-200'
              }`}
            >
              <span>{tab.label}</span>
              {tab.badge && (
                <span className="text-[10px] px-1 py-0.2 bg-slate-900 border border-slate-700 text-cyan-300">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {activeTab && (
        <div role="tabpanel" className="space-y-2.5 text-xs text-slate-200">
          <RichMarkdownRenderer content={activeTab.body} />
          {activeTab.highlights && activeTab.highlights.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
              {activeTab.highlights.map((h, i) => (
                <div
                  key={`${activeTab.id}-h-${i}`}
                  className="border border-slate-800 bg-[#0b111e] px-2.5 py-1.5 font-mono text-[11px] text-emerald-200 flex items-start gap-1.5"
                >
                  <Sparkles className="w-3 h-3 text-cyan-400 shrink-0 mt-0.5" />
                  <span>{h}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
});

export const InteractivePollWidget: React.FC<{
  widget: Extract<ChatRichWidget, { kind: 'interactive-poll' }>;
}> = memo(({ widget }) => {
  const [votesById, setVotesById] = useState<Record<string, number>>(() =>
    Object.fromEntries(widget.options.map((o) => [o.id, o.votes]))
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const totalVotes = Object.values(votesById).reduce((acc, n) => acc + n, 0);

  const handleVote = (optionId: string) => {
    setVotesById((prev) => {
      const next = { ...prev };
      if (selectedId && next[selectedId] > 0) {
        next[selectedId] -= 1;
      }
      next[optionId] = (next[optionId] ?? 0) + 1;
      return next;
    });
    setSelectedId(optionId);
  };

  return (
    <div
      data-testid="chat-interactive-poll"
      className="rounded-xl border border-violet-500/25 bg-[#090914] p-4 space-y-2.5"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-violet-200">
            <Vote className="w-3.5 h-3.5 text-violet-400" />
            <span>{widget.question}</span>
          </div>
          {widget.title && <div className="text-[11px] font-mono text-slate-400">{widget.title}</div>}
        </div>
        <span className="text-[11px] font-mono text-slate-400 tabular-nums shrink-0">
          {totalVotes} głosów
        </span>
      </div>

      <div className="space-y-1.5">
        {widget.options.map((opt) => {
          const count = votesById[opt.id] ?? 0;
          const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
          const isPicked = selectedId === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleVote(opt.id)}
              className={`w-full text-left border px-3 py-2 transition-colors cursor-pointer ${
                isPicked
                  ? 'border-violet-400 bg-violet-500/15'
                  : 'border-slate-800 bg-[#0d101c] hover:border-violet-500/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className={isPicked ? 'text-white font-semibold' : 'text-slate-200'}>
                  {opt.label}
                </span>
                <span className="font-mono text-[11px] text-violet-300 tabular-nums shrink-0">
                  {pct}% ({count})
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${isPicked ? 'bg-violet-400' : 'bg-cyan-500/70'}`}
                  style={{ width: `${Math.max(2, pct)}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
});

export const InteractiveChecklistWidget: React.FC<{
  widget: Extract<ChatRichWidget, { kind: 'interactive-checklist' }>;
}> = memo(({ widget }) => {
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(widget.items.map((item) => [item.id, item.checked]))
  );

  const completedCount = Object.values(checkedMap).filter(Boolean).length;
  const pct = widget.items.length > 0 ? Math.round((completedCount / widget.items.length) * 100) : 0;

  return (
    <div
      data-testid="chat-interactive-checklist"
      className="rounded-xl border border-emerald-500/25 bg-[#070e0c] p-4 space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-200">
            <ListChecks className="w-3.5 h-3.5 text-emerald-400" />
            <span>{widget.title}</span>
          </div>
          {widget.subtitle && <div className="text-[11px] font-mono text-slate-400">{widget.subtitle}</div>}
        </div>
        <span className="text-[11px] font-mono text-emerald-300 tabular-nums">
          {completedCount}/{widget.items.length} ({pct}%)
        </span>
      </div>

      <div className="w-full h-1.5 bg-slate-800 overflow-hidden">
        <div className="h-full bg-emerald-400 transition-all duration-300" style={{ width: `${pct}%` }} />
      </div>

      <div className="space-y-1.5">
        {widget.items.map((item) => {
          const isChecked = Boolean(checkedMap[item.id]);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setCheckedMap((prev) => ({ ...prev, [item.id]: !prev[item.id] }))}
              className={`w-full text-left flex items-start gap-2.5 px-2.5 py-2 border cursor-pointer transition-colors ${
                isChecked
                  ? 'border-emerald-500/40 bg-emerald-950/25'
                  : 'border-slate-800 bg-[#0b1218] hover:border-slate-700'
              }`}
            >
              {isChecked ? (
                <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <Square className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0 flex-1">
                <div className={`text-xs ${isChecked ? 'text-emerald-100' : 'text-slate-200'}`}>
                  {item.label}
                </div>
                {item.detail && (
                  <div className="text-[11px] font-mono text-slate-400 mt-0.5">{item.detail}</div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
});

const CATEGORY_LABELS: Record<string, string> = {
  all: 'Wszystkie',
  catalog: 'Katalog',
  geography: 'Geografia',
  mathematics: 'Matematyka',
  astronomy: 'Astronomia',
  engineering: 'Inżynieria',
  philosophy: 'Filozofia',
};

export const ArchiveReaderWidget: React.FC<{
  widget: Extract<ChatRichWidget, { kind: 'archive-reader' }>;
}> = memo(({ widget }) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>('all');
  const [selectedId, setSelectedId] = useState<string>(widget.documents[0]?.id ?? '');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const categories = useMemo(() => {
    const uniq = Array.from(new Set(widget.documents.map((d) => d.category)));
    return ['all', ...uniq];
  }, [widget.documents]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return widget.documents.filter((d) => {
      if (category !== 'all' && d.category !== category) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.author.toLowerCase().includes(q) ||
        d.summary.toLowerCase().includes(q) ||
        d.catalogCode.toLowerCase().includes(q)
      );
    });
  }, [widget.documents, search, category]);

  const activeDoc = filtered.find((d) => d.id === selectedId) ?? filtered[0] ?? null;

  const handleCopyDoc = (doc: NonNullable<typeof activeDoc>) => {
    const txt = `[${doc.catalogCode}] ${doc.title} — ${doc.author} (${doc.era})\nStatus: ${doc.historicalStatus}\n${doc.summary}\nFragment: ${doc.excerpt}`;
    navigator.clipboard?.writeText(txt).catch(() => {});
    setCopiedId(doc.id);
    window.setTimeout(() => setCopiedId((prev) => (prev === doc.id ? null : prev)), 1600);
  };

  return (
    <div
      data-testid="chat-archive-reader"
      className="rounded-xl border border-amber-500/30 bg-[#0d0b08] p-4 space-y-3"
    >
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-amber-500/20 pb-2.5">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-200">
            <BookOpen className="w-4 h-4 text-amber-400" />
            <span>{widget.title}</span>
          </div>
          <div className="text-[11px] font-mono text-amber-300/80 mt-0.5">{widget.subtitle}</div>
        </div>
        <span className="px-2 py-0.5 border border-amber-500/40 bg-amber-500/10 text-[10px] font-mono text-amber-200">
          {filtered.length}/{widget.documents.length} dzieł
        </span>
      </div>

      <div className="border border-amber-500/25 bg-amber-950/20 px-2.5 py-1.5 text-[11px] font-mono text-amber-100/90">
        {widget.provenanceNotice}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Szukaj autora, dzieła lub sygnatury (np. Euklides, Pinakes)..."
            aria-label="Szukaj w archiwum Biblioteki Aleksandryjskiej"
            className="w-full pl-8 pr-2.5 py-1.5 text-xs font-mono bg-[#07090f] border border-slate-700 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
          />
        </div>
        <div className="flex flex-wrap gap-1">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-2 py-1 text-[11px] font-mono border cursor-pointer ${
                category === cat
                  ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                  : 'border-slate-800 bg-[#090c12] text-slate-400 hover:text-slate-200'
              }`}
            >
              {CATEGORY_LABELS[cat] ?? cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-5 space-y-1 max-h-56 overflow-y-auto pr-1">
          {filtered.map((doc) => {
            const selected = activeDoc?.id === doc.id;
            return (
              <button
                key={doc.id}
                type="button"
                onClick={() => setSelectedId(doc.id)}
                className={`w-full text-left px-2.5 py-2 border transition-colors cursor-pointer ${
                  selected
                    ? 'border-amber-400/70 bg-amber-500/15'
                    : 'border-slate-800 bg-[#080a10] hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                  <span className="text-amber-300 font-semibold">{doc.catalogCode}</span>
                  <span className="text-slate-400">{doc.era}</span>
                </div>
                <div className="text-xs font-medium text-slate-100 mt-0.5 line-clamp-1">{doc.title}</div>
                <div className="text-[11px] text-slate-400 truncate">{doc.author}</div>
              </button>
            );
          })}
          {filtered.length === 0 && (
            <div className="text-xs font-mono text-slate-500 p-3 border border-slate-800">
              Brak zwojów pasujących do filtra.
            </div>
          )}
        </div>

        <div className="md:col-span-7 border border-slate-800 bg-[#07090f] p-3 space-y-2">
          {activeDoc ? (
            <>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[10px] font-mono text-amber-300 uppercase">
                    {activeDoc.catalogCode} · {activeDoc.era} · {activeDoc.historicalStatus}
                  </div>
                  <div className="text-sm font-semibold text-white mt-0.5">{activeDoc.title}</div>
                  <div className="text-xs text-slate-300">{activeDoc.author}</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyDoc(activeDoc)}
                  className="inline-flex items-center gap-1 px-2 py-1 border border-slate-700 text-[11px] font-mono text-slate-200 hover:border-amber-400 cursor-pointer shrink-0"
                >
                  {copiedId === activeDoc.id ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" />
                      Skopiowano
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      Kopiuj
                    </>
                  )}
                </button>
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">{activeDoc.summary}</p>
              <div className="rounded-lg border border-amber-400/25 bg-amber-950/20 px-3 py-2 text-xs font-mono text-amber-100/95 leading-relaxed">
                „{activeDoc.excerpt}”
              </div>
            </>
          ) : (
            <div className="text-xs font-mono text-slate-500">Wybierz zwój z katalogu po lewej.</div>
          )}
        </div>
      </div>
    </div>
  );
});

export const INTERACTIVE_LIBRARY_SUMMON_ITEMS = [
  { kind: 'chart' as const, label: 'Wykres Recharts', icon: BarChart3 },
  { kind: 'tabs' as const, label: 'Zakładki Algorytmów', icon: Layers },
  { kind: 'poll' as const, label: 'Ankieta Operacyjna', icon: Vote },
  { kind: 'checklist' as const, label: 'Lista AEGIS-2', icon: ListChecks },
  { kind: 'alexandria' as const, label: 'Czytnik Aleksandrii', icon: BookOpen },
];
