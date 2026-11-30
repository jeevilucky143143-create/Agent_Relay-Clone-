import React, { useCallback, useEffect, useState } from 'react';
import { BrandPage } from './components/BrandPage.tsx';
import { DocsPage } from './components/DocsPage.tsx';
import { DownloadPage } from './components/DownloadPage.tsx';
import { HomePage } from './components/HomePage.tsx';
import { LoginPage } from './components/LoginPage.tsx';
import { WorkspacePage } from './components/WorkspacePage.tsx';

function getPageTitle(pathname: string): string {
  if (pathname === '/' || pathname === '') return 'Stop copy/pasting between your agents';
  if (pathname === '/download') return 'Download Agent Relay | Agent Relay';
  if (pathname === '/brand') return 'Brand Kit | Agent Relay';
  if (pathname === '/login') return 'Sign in | Agent Relay';
  if (pathname.startsWith('/docs')) return 'Documentation | Agent Relay';
  if (pathname.startsWith('/workspace') || pathname.startsWith('/dashboard') || pathname.startsWith('/cloud/dashboard')) {
    return 'Agent Relay Workspace';
  }
  return 'Agent Relay';
}

export const App: React.FC = () => {
  const [pathname, setPathname] = useState<string>(() => window.location.pathname || '/');

  useEffect(() => {
    const onPop = () => {
      setPathname(window.location.pathname || '/');
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    document.title = getPageTitle(pathname);
  }, [pathname]);

  const navigate = useCallback((to: string) => {
    if (to.startsWith('#')) {
      const target = document.getElementById(to.slice(1));
      target?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    const [rawPath, hash] = to.split('#');
    const cleanPath = rawPath || '/';
    if (cleanPath !== window.location.pathname) {
      window.history.pushState({}, '', to);
      setPathname(cleanPath);
      if (!hash) window.scrollTo({ top: 0 });
    }
    if (hash) {
      setTimeout(() => {
        document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth' });
      }, 40);
    }
  }, []);

  const route = pathname === '/' ? '/' : pathname.replace(/\/+$/, '') || '/';

  if (route === '/download') {
    return <DownloadPage onNavigate={navigate} />;
  }
  if (route === '/brand') {
    return <BrandPage onNavigate={navigate} />;
  }
  if (route === '/login') {
    return <LoginPage onNavigate={navigate} />;
  }
  if (route === '/docs' || route.startsWith('/docs/')) {
    const slug = route === '/docs' ? 'getting-started' : route.replace(/^\/docs\/?/, '').replace(/\/$/, '');
    return <DocsPage slug={slug} onNavigate={navigate} />;
  }
  if (
    route === '/workspace' ||
    route.startsWith('/workspace/') ||
    route === '/dashboard' ||
    route.startsWith('/cloud/dashboard')
  ) {
    return <WorkspacePage onNavigate={navigate} />;
  }

  return <HomePage onNavigate={navigate} />;
};
