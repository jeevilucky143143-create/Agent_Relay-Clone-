import React from 'react';
import { DownloadLucideIcon } from './OfficialSvgs';
import { SiteHeader } from './SiteHeader';
import { SiteFooter } from './SiteFooter';

interface BrandPageProps {
  onNavigate: (path: string) => void;
}

interface BrandCardItem {
  name: string;
  file: string;
  darkPreview?: boolean;
  isSvg?: boolean;
  extraSvg?: string;
}

const BRAND_ITEMS: BrandCardItem[] = [
  { name: 'Logo', file: 'agent-relay-logo.png' },
  { name: 'Logo · Light', file: 'agent-relay-logo-light.png', darkPreview: true },
  { name: 'Logo · Tight', file: 'agent-relay-logo-tight.png' },
  { name: 'Logo · Light, Tight', file: 'agent-relay-logo-light-tight.png', darkPreview: true },
  { name: 'Logo · Horizontal', file: 'agent-relay-logo-horizontal.png' },
  { name: 'Logo · Horizontal, Transparent', file: 'agent-relay-logo-horizontal-transparent.png' },
  { name: 'Logo · Light, Horizontal', file: 'agent-relay-logo-light-horizontal.png', darkPreview: true },
  { name: 'Logo · Light, Horizontal, Transparent', file: 'agent-relay-logo-light-horizontal-transparent.png' },
  { name: 'Logo · Circle', file: 'agent-relay-logo-circle.png' },
  { name: 'Logo · Light, Circle', file: 'agent-relay-logo-light-circle.png', darkPreview: true },
  { name: 'Mark', file: 'agent-relay-mark.png' },
  { name: 'Mark · Transparent', file: 'agent-relay-mark-transparent.png', extraSvg: 'agent-relay-mark.svg' },
  { name: 'Mark · Circle', file: 'agent-relay-mark-circle.png' },
  { name: 'Mark · Light, Circle', file: 'agent-relay-mark-light-circle.png', darkPreview: true },
  { name: 'Wordmark · SVG', file: 'agent-relay-wordmark.svg', darkPreview: true, isSvg: true },
];

export const BrandPage: React.FC<BrandPageProps> = ({ onNavigate }) => {
  return (
    <div>
      <SiteHeader variant="single" onNavigate={onNavigate} />

      <main className="brand_page___wNAv">
        <section className="brand_hero__Z4KUo">
          <div className="brand_sectionHeader__QwWuC">
            <div>
              <p className="brand_sectionEyebrow__GpImR">Brand Kit</p>
              <h1 className="brand_sectionTitle__qPAb3">Logos &amp; assets</h1>
              <p className="brand_sectionText__6qGWz">PNGs in various forms of the logo, mark and wordmark.</p>
            </div>
            <a href="/brand-kit/agent-relay-brand-kit.zip" download="" className="brand_kitDownloadAll__dECpm">
              <DownloadLucideIcon />
              Download all (.zip)
            </a>
          </div>

          <div className="brand_kitGrid__OV34U">
            {BRAND_ITEMS.map((item) => (
              <article key={item.file} className="brand_kitCard__yzR3I">
                <div className={`brand_kitPreview__nfHmJ ${item.darkPreview ? 'brand_kitPreviewDark__Pr8cA' : ''}`}>
                  <img src={`/brand-kit/${item.file}`} alt={item.name} loading="lazy" />
                </div>
                <div className="brand_kitMeta__1RuqT">
                  <div>
                    <p className="brand_tokenName__K3jY3">{item.name}</p>
                    <code className="brand_kitFile__btQTa">{item.file}</code>
                  </div>
                  <div className="brand_kitDownloadRow__1TldU">
                    <a
                      href={`/brand-kit/${item.file}`}
                      download=""
                      className="brand_kitDownloadBtn__lDQb8"
                      aria-label={`Download ${item.name} ${item.isSvg ? 'SVG' : 'PNG'}`}
                    >
                      <DownloadLucideIcon />
                      {item.isSvg ? 'SVG' : 'PNG'}
                    </a>
                    {item.extraSvg && (
                      <a
                        href={`/brand-kit/${item.extraSvg}`}
                        download=""
                        className="brand_kitDownloadBtn__lDQb8"
                        aria-label={`Download ${item.name} SVG`}
                      >
                        <DownloadLucideIcon />
                        SVG
                      </a>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="brand_themeLinkSection__eUfJH">
          <a
            className="brand_themeLink__Ixa_Q"
            href="/docs"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/docs');
            }}
          >
            Explore Agent Relay documentation →
          </a>
        </section>
      </main>

      <SiteFooter onNavigate={onNavigate} />
    </div>
  );
};
