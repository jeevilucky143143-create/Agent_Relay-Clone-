import React from 'react';
import { ExternalLinkIcon, GitHubIcon, RelayLogoIcon, RelayLogoWordmark } from './OfficialSvgs';

interface SiteFooterProps {
  onNavigate: (path: string) => void;
}

export const SiteFooter: React.FC<SiteFooterProps> = ({ onNavigate }) => {
  const nav = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <footer className="site-footer_footer__bB1cj">
      <div className="site-footer_inner__PlshA">
        <div className="site-footer_brand__idZ7D">
          <a
            className="site-footer_logo__FiBxp"
            aria-label="Agent Relay home"
            href="/"
            onClick={(e) => nav(e, '/')}
          >
            <RelayLogoIcon />
            <RelayLogoWordmark />
          </a>
          <p className="site-footer_tagline__WBRlc">The future is multi-agent.</p>
        </div>

        <div className="site-footer_columns__2hR1u">
          <div className="site-footer_col__aZ1UL">
            <h4 className="site-footer_colTitle__LN2dE">Product</h4>
            <a href="/login" className="site-footer_link__J4GYh" onClick={(e) => nav(e, '/login')}>
              Sign up
            </a>
            <a href="/download" className="site-footer_link__J4GYh" onClick={(e) => nav(e, '/download')}>
              Desktop app
            </a>
            <a
              href="https://github.com/agentworkforce/relay"
              target="_blank"
              rel="noopener noreferrer"
              className="site-footer_link__J4GYh"
            >
              Open source
            </a>
          </div>

          <div className="site-footer_col__aZ1UL">
            <h4 className="site-footer_colTitle__LN2dE">Resources</h4>
            <a href="/docs" className="site-footer_link__J4GYh" onClick={(e) => nav(e, '/docs')}>
              Docs
            </a>
            <a href="/brand" className="site-footer_link__J4GYh" onClick={(e) => nav(e, '/brand')}>
              Brand
            </a>
            <a
              href="https://proactiveagents.dev"
              target="_blank"
              rel="noopener noreferrer"
              className="site-footer_link__J4GYh"
            >
              Proactive Agents
              <ExternalLinkIcon />
            </a>
          </div>

          <div className="site-footer_col__aZ1UL">
            <h4 className="site-footer_colTitle__LN2dE">Company</h4>
            <a href="/" className="site-footer_link__J4GYh" onClick={(e) => nav(e, '/')}>
              Home
            </a>
            <a href="/docs/introduction" className="site-footer_link__J4GYh" onClick={(e) => nav(e, '/docs/introduction')}>
              Blog
            </a>
            <a href="/docs/sessions" className="site-footer_link__J4GYh" onClick={(e) => nav(e, '/docs/sessions')}>
              Case Studies
            </a>
            <a href="/workspace" className="site-footer_link__J4GYh" onClick={(e) => nav(e, '/workspace')}>
              Workspace
            </a>
          </div>

          <div className="site-footer_col__aZ1UL">
            <h4 className="site-footer_colTitle__LN2dE">Help</h4>
            <a href="/docs/getting-started" className="site-footer_link__J4GYh" onClick={(e) => nav(e, '/docs/getting-started')}>
              Support
            </a>
            <a
              href="https://status.agentrelay.com"
              target="_blank"
              rel="noopener noreferrer"
              className="site-footer_link__J4GYh"
            >
              Status
              <ExternalLinkIcon />
            </a>
            <a href="/docs/relaycast-api" className="site-footer_link__J4GYh" onClick={(e) => nav(e, '/docs/relaycast-api')}>
              Telemetry
            </a>
            <a href="/docs/sessions" className="site-footer_link__J4GYh" onClick={(e) => nav(e, '/docs/sessions')}>
              Privacy
            </a>
            <a href="/docs/claude-connector" className="site-footer_link__J4GYh" onClick={(e) => nav(e, '/docs/claude-connector')}>
              Trust
            </a>
            <a href="/docs/claude-connector" className="site-footer_link__J4GYh" onClick={(e) => nav(e, '/docs/claude-connector')}>
              Security
            </a>
            <a href="/docs/getting-started" className="site-footer_link__J4GYh" onClick={(e) => nav(e, '/docs/getting-started')}>
              Terms
            </a>
            <a href="mailto:hello@agentrelay.com" className="site-footer_link__J4GYh">
              Contact
            </a>
          </div>
        </div>
      </div>

      <div className="site-footer_bottom__KICLK">
        <div className="site-footer_bottomMeta__9gPpD">
          <p className="site-footer_copy__DG3fl">© 2026 Agent Relay. All rights reserved.</p>
        </div>
        <div className="site-footer_socials__eefNm">
          <a
            href="https://github.com/agentworkforce/relay"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub"
            className="site-footer_social__VXHju"
          >
            <GitHubIcon size={18} />
          </a>
          <a
            href="https://twitter.com/agent_relay"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="X"
            className="site-footer_social__VXHju"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
              <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
            </svg>
          </a>
          <a
            href="https://discord.gg/6E6CTxM8um"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Discord"
            className="site-footer_social__VXHju"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
              <path d="M20.317 4.369a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.078.037c-.211.375-.444.864-.608 1.249a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.249.077.077 0 0 0-.078-.037 19.736 19.736 0 0 0-4.885 1.515.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.056 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 13.83 13.83 0 0 0 1.226-1.994.076.076 0 0 0-.041-.104 13.108 13.108 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.126-.095.252-.194.372-.295a.074.074 0 0 1 .078-.011c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.102.246.201.373.296a.077.077 0 0 1-.006.128 12.299 12.299 0 0 1-1.873.891.076.076 0 0 0-.04.105c.36.698.773 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .031-.055c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028ZM8.02 15.331c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.418 2.157-2.418 1.21 0 2.175 1.094 2.157 2.418 0 1.334-.956 2.419-2.157 2.419Zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.418 2.157-2.418 1.21 0 2.175 1.094 2.157 2.418 0 1.334-.947 2.419-2.157 2.419Z" />
            </svg>
          </a>
        </div>
      </div>
    </footer>
  );
};
