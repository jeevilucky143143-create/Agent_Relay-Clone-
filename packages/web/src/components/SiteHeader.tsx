import React, { useState } from 'react';
import { AppleIcon, GitHubIcon, RelayLogoIcon, RelayLogoWordmark } from './OfficialSvgs';

interface SiteHeaderProps {
  variant: 'landing' | 'single' | 'docs' | 'workspace';
  onNavigate: (path: string) => void;
  onOpenSearch?: () => void;
  workspaceBadge?: string;
}

export const SiteHeader: React.FC<SiteHeaderProps> = ({
  variant,
  onNavigate,
  onOpenSearch,
  workspaceBadge,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (path.startsWith('http') || path.startsWith('mailto:')) return;
    e.preventDefault();
    setMobileMenuOpen(false);
    onNavigate(path);
  };

  const singleAction = variant === 'landing' || variant === 'single';

  return (
    <div className="site-nav_navOuter__ukWUd">
      <header className={`site-nav_navBar__94QCp ${mobileMenuOpen ? 'site-nav_open__qF_vM' : ''}`}>
        <nav className={`site-nav_nav__LNIBJ ${singleAction ? 'site-nav_singleAction__aR1pk' : ''}`}>
          <a
            className="site-nav_logo__FFp_d"
            aria-label="Agent Relay home"
            href="/"
            onClick={(e) => handleLink(e, '/')}
          >
            <RelayLogoIcon />
            <RelayLogoWordmark />
          </a>

          {variant === 'docs' && (
            <div className="site-nav_navCenter__WxHvq">
              <button
                type="button"
                className="docs-search_trigger__D17PQ"
                aria-haspopup="dialog"
                onClick={onOpenSearch}
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <span className="docs-search_triggerText__U92JF">Search docs...</span>
                <kbd className="docs-search_triggerKbd__WVI9I">⌘K</kbd>
              </button>
            </div>
          )}

          <div className="site-nav_navRight__PiEoa">
            {!singleAction && (
              <ul className="site-nav_links__WX6Gc">
                {variant === 'workspace' ? (
                  <>
                    <li>
                      <a href="/" className="site-nav_link__I4S11" onClick={(e) => handleLink(e, '/')}>
                        Home
                      </a>
                    </li>
                    <li>
                      <a href="/docs" className="site-nav_link__I4S11" onClick={(e) => handleLink(e, '/docs')}>
                        Docs
                      </a>
                    </li>
                    <li>
                      <a href="/download" className="site-nav_link__I4S11" onClick={(e) => handleLink(e, '/download')}>
                        Download
                      </a>
                    </li>
                    {workspaceBadge && (
                      <li>
                        <span className="ar-ws-pill">{workspaceBadge}</span>
                      </li>
                    )}
                  </>
                ) : (
                  <>
                    <li>
                      <a href="/login" className="site-nav_link__I4S11" onClick={(e) => handleLink(e, '/login')}>
                        Log in
                      </a>
                    </li>
                    <li>
                      <a href="/docs" className="site-nav_link__I4S11" onClick={(e) => handleLink(e, '/docs')}>
                        Docs
                      </a>
                    </li>
                    <li>
                      <a
                        href="/docs/introduction"
                        className="site-nav_link__I4S11"
                        onClick={(e) => handleLink(e, '/docs/introduction')}
                      >
                        Blog
                      </a>
                    </li>
                  </>
                )}
              </ul>
            )}

            <div className="site-nav_actions__Sthsk">
              <a
                href="https://github.com/agentworkforce/relay"
                target="_blank"
                rel="noopener noreferrer"
                className="github-stars_badge__XDf8E"
                aria-label="View Agent Relay on GitHub (1.2k stars)"
              >
                <GitHubIcon size={16} />
                <span className="github-stars_meta__k8DgT">
                  <span className="github-stars_divider__AcW96" />
                  <span className="github-stars_count__ckPnX">1.2k</span>
                </span>
              </a>

              {variant === 'workspace' ? (
                <a
                  className="landing_ctaPrimary__iXJld btn btn-primary landing_homeNavAction__DOx1D desktop-download-cta_cta__MOqnJ"
                  href="/docs/getting-started"
                  onClick={(e) => handleLink(e, '/docs/getting-started')}
                >
                  Docs
                </a>
              ) : variant === 'landing' ? (
                <a
                  data-shown="true"
                  className="landing_ctaPrimary__iXJld btn btn-primary landing_homeNavAction__DOx1D desktop-download-cta_cta__MOqnJ"
                  href="/workspace"
                  onClick={(e) => handleLink(e, '/workspace')}
                  data-testid="open-workspace-nav-btn"
                >
                  Open Workspace
                </a>
              ) : (
                <a
                  data-shown="true"
                  className="landing_ctaPrimary__iXJld btn btn-primary landing_homeNavAction__DOx1D desktop-download-cta_cta__MOqnJ"
                  href="/download"
                  onClick={(e) => handleLink(e, '/download')}
                >
                  Download for macOS
                  <AppleIcon size={15} />
                </a>
              )}
            </div>
          </div>

          {!singleAction && (
            <button
              type="button"
              className="site-nav_hamburger__svq_v"
              aria-label="Open menu"
              aria-expanded={mobileMenuOpen}
              aria-controls="site-nav-mobile-menu"
              onClick={() => setMobileMenuOpen((v) => !v)}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>
          )}
        </nav>

        {!singleAction && mobileMenuOpen && (
          <div id="site-nav-mobile-menu" style={{ padding: '12px 18px 18px', borderTop: '1px solid rgba(198,219,240,0.12)', display: 'grid', gap: 10 }}>
            <a href="/login" className="site-nav_link__I4S11" onClick={(e) => handleLink(e, '/login')}>
              Log in
            </a>
            <a href="/docs" className="site-nav_link__I4S11" onClick={(e) => handleLink(e, '/docs')}>
              Docs
            </a>
            <a href="/workspace" className="site-nav_link__I4S11" onClick={(e) => handleLink(e, '/workspace')}>
              Workspace
            </a>
            <a href="/download" className="site-nav_link__I4S11" onClick={(e) => handleLink(e, '/download')}>
              Download for macOS
            </a>
          </div>
        )}
      </header>
    </div>
  );
};
