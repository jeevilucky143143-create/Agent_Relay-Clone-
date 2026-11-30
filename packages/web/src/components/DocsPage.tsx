import React, { useEffect, useMemo, useState } from 'react';
import { CopyLucideIcon } from './OfficialSvgs';
import { SiteHeader } from './SiteHeader';
import { SiteFooter } from './SiteFooter';

interface DocsPageProps {
  slug: string;
  onNavigate: (path: string) => void;
}

interface DocNavItem {
  slug: string;
  label: string;
  mdFile: string;
  icon: 'rocket' | 'book' | 'sessions' | 'send' | 'network' | 'flows' | 'server';
}

interface DocNavGroup {
  title: string;
  items: DocNavItem[];
}

const DOC_GROUPS: DocNavGroup[] = [
  {
    title: 'Start',
    items: [
      { slug: 'getting-started', label: 'Getting started', mdFile: 'getting-started.md', icon: 'rocket' },
      { slug: 'quickstart', label: 'Desktop app (upgrade)', mdFile: 'quickstart.md', icon: 'rocket' },
      { slug: 'headless-server', label: 'Headless Mac or Linux', mdFile: 'headless-server.md', icon: 'book' },
      { slug: 'claude-connector', label: 'Claude connector', mdFile: 'claude-connector.md', icon: 'book' },
    ],
  },
  {
    title: 'Sessions',
    items: [{ slug: 'sessions', label: 'Sessions', mdFile: 'sessions.md', icon: 'sessions' }],
  },
  {
    title: 'Forward deployed agents',
    items: [
      { slug: 'forward-deployed-agents', label: 'Public address', mdFile: 'forward-deployed-agents.md', icon: 'send' },
      { slug: 'relay-connect', label: 'Relay Connect', mdFile: 'relay-connect.md', icon: 'network' },
    ],
  },
  {
    title: 'Hosted agents',
    items: [{ slug: 'replicas', label: 'Replicas', mdFile: 'replicas.md', icon: 'book' }],
  },
  {
    title: 'Flows',
    items: [{ slug: 'flows', label: 'Flows', mdFile: 'flows.md', icon: 'flows' }],
  },
  {
    title: 'Self-hosting',
    items: [
      { slug: 'self-hosting', label: 'Guides', mdFile: 'self-hosting.md', icon: 'server' },
      { slug: 'self-hosting/agents', label: 'For coding agents', mdFile: 'self-hosting-agents.md', icon: 'server' },
    ],
  },
];

const EXTRA_DOCS: Record<string, { label: string; mdFile: string }> = {
  introduction: { label: 'Overview & troubleshooting', mdFile: 'introduction.md' },
  agents: { label: 'For agents', mdFile: 'agents.md' },
  'relaycast-api': { label: 'Relaycast API', mdFile: 'relaycast-api.md' },
  'agent-relay-mcp': { label: 'Agent Relay MCP', mdFile: 'agent-relay-mcp.md' },
};

const ALL_ITEMS = [
  ...DOC_GROUPS.flatMap((g) => g.items.map((it) => ({ slug: it.slug, label: it.label, mdFile: it.mdFile }))),
  ...Object.entries(EXTRA_DOCS).map(([s, info]) => ({ slug: s, label: info.label, mdFile: info.mdFile })),
];

const NavGroupIcon: React.FC<{ icon: DocNavItem['icon'] }> = ({ icon }) => {
  if (icon === 'rocket') {
    return (
      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-rocket docs_navIcon__CGxIR" aria-hidden="true">
        <path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" />
        <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09" />
        <path d="M9 12a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.4 22.4 0 0 1-4 2z" />
        <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 .05 5 .05" />
      </svg>
    );
  }
  if (icon === 'sessions') {
    return (
      <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 16 16" className="docs_navIcon__CGxIR" aria-hidden="true" height="1em" width="1em">
        <path d="M2 1a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h9.586a2 2 0 0 1 1.414.586l2 2V2a1 1 0 0 0-1-1zm12-1a2 2 0 0 1 2 2v12.793a.5.5 0 0 1-.854.353l-2.853-2.853a1 1 0 0 0-.707-.293H2a2 2 0 0 1-2-2V2a2 2 0 0 1 2-2z" />
        <path d="M3 3.5a.5.5 0 0 1 .5-.5h9a.5.5 0 0 1 0 1h-9a.5.5 0 0 1-.5-.5M3 6a.5.5 0 0 1 .5-.5h9a.5.5 0 0 1 0 1h-9A.5.5 0 0 1 3 6m0 2.5a.5.5 0 0 1 .5-.5h5a.5.5 0 0 1 0 1h-5a.5.5 0 0 1-.5-.5" />
      </svg>
    );
  }
  if (icon === 'send') {
    return (
      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-send docs_navIcon__CGxIR" aria-hidden="true">
        <path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z" />
        <path d="m21.854 2.147-10.94 10.939" />
      </svg>
    );
  }
  if (icon === 'network') {
    return (
      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-network docs_navIcon__CGxIR" aria-hidden="true">
        <rect x="16" y="16" width="6" height="6" rx="1" />
        <rect x="2" y="16" width="6" height="6" rx="1" />
        <rect x="9" y="2" width="6" height="6" rx="1" />
        <path d="M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3" />
        <path d="M12 12V8" />
      </svg>
    );
  }
  if (icon === 'flows') {
    return (
      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-workflow docs_navIcon__CGxIR" aria-hidden="true">
        <rect width="8" height="8" x="3" y="3" rx="2" />
        <path d="M7 11v4a2 2 0 0 0 2 2h4" />
        <rect width="8" height="8" x="13" y="13" rx="2" />
      </svg>
    );
  }
  if (icon === 'server') {
    return (
      <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 256 256" className="docs_navIcon__CGxIR" aria-hidden="true" height="1em" width="1em">
        <path d="M216,152v48a8,8,0,0,1-8,8H48a8,8,0,0,1-8-8V152a8,8,0,0,1,8-8H208A8,8,0,0,1,216,152ZM208,48H48a8,8,0,0,0-8,8v48a8,8,0,0,0,8,8H208a8,8,0,0,0,8-8V56A8,8,0,0,0,208,48Z" opacity="0.2" />
        <path d="M208,136H48a16,16,0,0,0-16,16v48a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V152A16,16,0,0,0,208,136Zm0,64H48V152H208v48Zm0-160H48A16,16,0,0,0,32,56v48a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V56A16,16,0,0,0,208,40Zm0,64H48V56H208v48ZM192,80a12,12,0,1,1-12-12A12,12,0,0,1,192,80Zm0,96a12,12,0,1,1-12-12A12,12,0,0,1,192,176Z" />
      </svg>
    );
  }
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-book-open docs_navIcon__CGxIR" aria-hidden="true">
      <path d="M12 7v14" />
      <path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />
    </svg>
  );
};

function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

function renderInline(text: string, onNavigate: (p: string) => void): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let k = 0;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    const tok = match[0];
    if (tok.startsWith('**')) {
      parts.push(<strong key={k++}>{tok.slice(2, -2)}</strong>);
    } else if (tok.startsWith('`')) {
      parts.push(<code key={k++}>{tok.slice(1, -1)}</code>);
    } else {
      const m = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(tok);
      if (m) {
        const label = m[1];
        const href = m[2];
        const isInternal = href.startsWith('/');
        parts.push(
          <a
            key={k++}
            href={href}
            target={isInternal ? undefined : '_blank'}
            rel={isInternal ? undefined : 'noopener noreferrer'}
            onClick={
              isInternal
                ? (e) => {
                    e.preventDefault();
                    onNavigate(href);
                  }
                : undefined
            }
          >
            {label}
          </a>
        );
      }
    }
    last = regex.lastIndex;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

interface ParsedMarkdown {
  title: string;
  description: string;
  headings: Array<{ id: string; text: string }>;
  blocks: Array<
    | { type: 'h2' | 'h3'; id: string; text: string }
    | { type: 'p'; text: string }
    | { type: 'code'; lang: string; code: string }
    | { type: 'ul'; items: string[] }
    | { type: 'table'; headers: string[]; rows: string[][] }
  >;
}

function parseDocMarkdown(raw: string): ParsedMarkdown {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  let title = 'Documentation';
  let description = '';
  const headings: Array<{ id: string; text: string }> = [];
  const blocks: ParsedMarkdown['blocks'] = [];

  let i = 0;
  // Skip Rendered page metadata line if present
  while (i < lines.length && lines[i].trim() === '') i++;
  if (i < lines.length && lines[i].startsWith('# ')) {
    title = lines[i].slice(2).trim();
    i++;
  }
  while (i < lines.length && lines[i].trim() === '') i++;
  // Next non-empty paragraph (unless Rendered page or heading) is description
  if (i < lines.length && !lines[i].startsWith('#') && !lines[i].startsWith('```') && !lines[i].startsWith('Rendered page:')) {
    const descLines: string[] = [];
    while (i < lines.length && lines[i].trim() !== '' && !lines[i].startsWith('#')) {
      descLines.push(lines[i].trim());
      i++;
    }
    description = descLines.join(' ');
  }

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    if (
      !trimmed ||
      trimmed.startsWith('Rendered page:') ||
      trimmed.startsWith('Markdown endpoint:') ||
      trimmed === '---'
    ) {
      i++;
      continue;
    }
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim() || 'bash';
      i++;
      const codeLines: string[] = [];
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++;
      blocks.push({ type: 'code', lang, code: codeLines.join('\n') });
      continue;
    }
    if (trimmed.startsWith('## ')) {
      const text = trimmed.slice(3).trim();
      const id = slugifyHeading(text);
      headings.push({ id, text });
      blocks.push({ type: 'h2', id, text });
      i++;
      continue;
    }
    if (trimmed.startsWith('### ')) {
      const text = trimmed.slice(4).trim();
      const id = slugifyHeading(text);
      blocks.push({ type: 'h3', id, text });
      i++;
      continue;
    }
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      const items: string[] = [];
      while (i < lines.length && (lines[i].trim().startsWith('- ') || lines[i].trim().startsWith('* '))) {
        items.push(lines[i].trim().slice(2));
        i++;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }
    if (trimmed.startsWith('|') && i + 1 < lines.length && lines[i + 1].trim().startsWith('|')) {
      const headers = trimmed
        .split('|')
        .slice(1, -1)
        .map((s) => s.trim());
      i += 2; // skip separator row
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(
          lines[i]
            .trim()
            .split('|')
            .slice(1, -1)
            .map((s) => s.trim())
        );
        i++;
      }
      blocks.push({ type: 'table', headers, rows });
      continue;
    }
    const pLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].trim().startsWith('#') &&
      !lines[i].trim().startsWith('```') &&
      !lines[i].trim().startsWith('- ') &&
      !lines[i].trim().startsWith('|')
    ) {
      pLines.push(lines[i].trim());
      i++;
    }
    if (pLines.length > 0) {
      blocks.push({ type: 'p', text: pLines.join(' ') });
    } else {
      i++;
    }
  }

  return { title, description, headings, blocks };
}

export const DocsPage: React.FC<DocsPageProps> = ({ slug, onNavigate }) => {
  const activeSlug = slug || 'getting-started';
  const entry = ALL_ITEMS.find((x) => x.slug === activeSlug) || ALL_ITEMS[0];

  const [rawMd, setRawMd] = useState('');
  const [activeToc, setActiveToc] = useState('');
  const [copiedPage, setCopiedPage] = useState(false);
  const [copiedBlockIdx, setCopiedBlockIdx] = useState<number | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [version, setVersion] = useState('v8');

  useEffect(() => {
    let cancelled = false;
    fetch(`/docs-md/${entry.mdFile}`)
      .then((r) => (r.ok ? r.text() : `# ${entry.label}\n\nDocumentation file loading...`))
      .then((txt) => {
        if (!cancelled) setRawMd(txt);
      })
      .catch(() => {
        if (!cancelled) setRawMd(`# ${entry.label}`);
      });
    return () => {
      cancelled = true;
    };
  }, [entry.mdFile, entry.label]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const parsed = useMemo(() => parseDocMarkdown(rawMd), [rawMd]);

  useEffect(() => {
    if (parsed.headings.length > 0) {
      setActiveToc(parsed.headings[0].id);
    }
  }, [parsed.headings]);

  const filteredSearch = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return ALL_ITEMS;
    return ALL_ITEMS.filter(
      (it) => it.label.toLowerCase().includes(q) || it.slug.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const handleCopyMarkdown = () => {
    navigator.clipboard?.writeText(rawMd);
    setCopiedPage(true);
    setTimeout(() => setCopiedPage(false), 1600);
  };

  return (
    <div className="docs_docsPage__Jtrn_">
      <SiteHeader variant="docs" onNavigate={onNavigate} onOpenSearch={() => setSearchOpen(true)} />

      <div className="docs_docsBody__A9iF3">
        <div className="docs_sidebarCol__EIJhY">
          <nav className="docs_sidebar__nvmVM" aria-label="Documentation">
            {DOC_GROUPS.map((group) => (
              <div key={group.title} className="docs_navGroup__3zXdu">
                <h4 className="docs_navGroupTitle__FtS3H">{group.title}</h4>
                <ul className="docs_navList___C_8C">
                  {group.items.map((item) => {
                    const isActive = item.slug === entry.slug;
                    return (
                      <li key={item.slug}>
                        <a
                          className={`docs_navLink__VTJYw ${isActive ? 'docs_navLinkActive__VdS9P' : ''}`}
                          href={`/docs/${item.slug}`}
                          onClick={(e) => {
                            e.preventDefault();
                            onNavigate(`/docs/${item.slug}`);
                          }}
                        >
                          <NavGroupIcon icon={item.icon} />
                          <span className="docs_navLabel__AYDnu">{item.label}</span>
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <main className="docs_content__xn1Oe">
          <div className="docs_articleWrapper__fMvkg">
            <article className="docs_article__FhbFF">
              <div className="docs_articleHeader__G2sR0">
                <div className="docs_articleHeading__EyQSK">
                  <h1>{parsed.title}</h1>
                </div>
                <div className="docs_pageActions__Hhbwi">
                  <div className="docs_pageActionButton__CZsUI">
                    <button
                      type="button"
                      className="docs_pageActionPrimary__Wrhh2"
                      aria-label="Copy markdown for this page"
                      onClick={handleCopyMarkdown}
                    >
                      <CopyLucideIcon className="lucide lucide-copy docs_pageActionPrimaryIcon__m1Hvw" />
                      <span>{copiedPage ? 'Copied' : 'Copy Markdown'}</span>
                    </button>
                    <button
                      type="button"
                      className="docs_pageActionToggle__XRlC4"
                      aria-expanded="false"
                      aria-haspopup="menu"
                      aria-label="Open page actions"
                      onClick={handleCopyMarkdown}
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-chevron-down docs_pageActionChevron__sSHF8" aria-hidden="true">
                        <path d="m6 9 6 6 6-6" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>

              {parsed.description && (
                <p className="docs_articleDescription__Ba4YA">{parsed.description}</p>
              )}

              <div className="docs_articleBody__AFbnv">
                {parsed.blocks.map((block, bIdx) => {
                  if (block.type === 'h2') {
                    return (
                      <h2 key={bIdx} id={block.id}>
                        {block.text}
                      </h2>
                    );
                  }
                  if (block.type === 'h3') {
                    return (
                      <h3 key={bIdx} id={block.id}>
                        {block.text}
                      </h3>
                    );
                  }
                  if (block.type === 'p') {
                    return <p key={bIdx}>{renderInline(block.text, onNavigate)}</p>;
                  }
                  if (block.type === 'ul') {
                    return (
                      <ul key={bIdx}>
                        {block.items.map((item, idx) => (
                          <li key={idx}>{renderInline(item, onNavigate)}</li>
                        ))}
                      </ul>
                    );
                  }
                  if (block.type === 'table') {
                    return (
                      <table key={bIdx}>
                        <thead>
                          <tr>
                            {block.headers.map((h, hi) => (
                              <th key={hi}>{renderInline(h, onNavigate)}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {block.rows.map((r, ri) => (
                            <tr key={ri}>
                              {r.map((cell, ci) => (
                                <td key={ci}>{renderInline(cell, onNavigate)}</td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    );
                  }
                  if (block.type !== 'code') return null;
                  return (
                    <div key={bIdx} className="docs_codeWrapper__KjhZ_">
                      <button
                        type="button"
                        className="docs_copyBtn__KCDwX"
                        aria-label="Copy code"
                        title={copiedBlockIdx === bIdx ? 'Copied!' : 'Copy code'}
                        onClick={() => {
                          navigator.clipboard?.writeText(block.code);
                          setCopiedBlockIdx(bIdx);
                          setTimeout(() => setCopiedBlockIdx(null), 1400);
                        }}
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                        </svg>
                      </button>
                      <pre
                        className="shiki shiki-themes relay-light relay-dark"
                        style={{ backgroundColor: '#0a182c', color: '#c6d4e3' }}
                      >
                        <code className={`language-${block.lang}`} data-language={block.lang}>
                          {block.code.split('\n').map((ln, lIdx) => {
                            const parts = ln.split(' ');
                            if (parts[0] === 'npx') {
                              return (
                                <span key={lIdx} className="line">
                                  <span style={{ color: '#62A1CE' }}>{parts[0]}</span>
                                  {parts.length > 1 && (
                                    <span style={{ color: '#E4A986' }}> {parts.slice(1).join(' ')}</span>
                                  )}
                                  {'\n'}
                                </span>
                              );
                            }
                            return (
                              <span key={lIdx} className="line">
                                {ln}
                                {'\n'}
                              </span>
                            );
                          })}
                        </code>
                      </pre>
                    </div>
                  );
                })}
              </div>
            </article>

            <aside className="docs_tocSidebar___thy8">
              <div className="docs_toc__l24BC">
                <div className="docs_versionControl__i6n1n">
                  <label className="docs_versionLabel__ULpBF" htmlFor="docs-version-select">
                    Version
                  </label>
                  <div className="docs_versionSelectWrap__TwKa0">
                    <select
                      id="docs-version-select"
                      className="docs_versionSelect__6hlIX"
                      aria-label="Documentation version"
                      value={version}
                      onChange={(e) => setVersion(e.target.value)}
                    >
                      <option value="v8">v18.17.0 (latest)</option>
                      <option value="v7.1.1">v7.1.1</option>
                    </select>
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-chevron-down docs_versionChevron__WztN9" aria-hidden="true">
                      <path d="m6 9 6 6 6-6" />
                    </svg>
                  </div>
                </div>

                {parsed.headings.length > 0 && (
                  <nav className="docs_tocNav__P1k41" aria-label="On this page">
                    <h4 className="docs_tocTitle__UownD">On this page</h4>
                    <ul className="docs_tocList__G8sIm">
                      {parsed.headings.map((h) => (
                        <li key={h.id}>
                          <a
                            href={`#${h.id}`}
                            className={`docs_tocLink__WbKiM ${activeToc === h.id ? 'docs_tocActive__7pcA_' : ''}`}
                            onClick={() => setActiveToc(h.id)}
                          >
                            {h.text}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </nav>
                )}
              </div>
            </aside>
          </div>
        </main>
      </div>

      <SiteFooter onNavigate={onNavigate} />

      {searchOpen && (
        <div
          className="ar-ws-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Search documentation"
          onClick={() => setSearchOpen(false)}
        >
          <div className="ar-ws-modal" style={{ maxWidth: 540 }} onClick={(e) => e.stopPropagation()}>
            <input
              type="text"
              autoFocus
              className="ar-ws-input"
              placeholder="Search Agent Relay docs..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <div style={{ marginTop: 12, display: 'grid', gap: 6, maxHeight: 320, overflowY: 'auto' }}>
              {filteredSearch.map((it) => (
                <button
                  key={it.slug}
                  type="button"
                  className="ar-ws-nav-btn"
                  data-active={it.slug === entry.slug}
                  onClick={() => {
                    setSearchOpen(false);
                    setSearchQuery('');
                    onNavigate(`/docs/${it.slug}`);
                  }}
                >
                  <span>{it.label}</span>
                  <span className="ar-ws-badge">/docs/{it.slug}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
