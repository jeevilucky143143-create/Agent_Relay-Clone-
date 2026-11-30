import React from 'react';
import { SiteHeader } from './SiteHeader';
import { SiteFooter } from './SiteFooter';

interface DownloadPageProps {
  onNavigate: (path: string) => void;
}

const RELEASE_BASE = 'https://github.com/AgentWorkforce/relay-desktop-releases/releases/latest/download';

export const DownloadPage: React.FC<DownloadPageProps> = ({ onNavigate }) => {
  return (
    <div className="landing_page__ttWtt landing_messagingPage__kEVc_ landing_homeLanding__ffoYX">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <SiteHeader variant="single" onNavigate={onNavigate} />

      <main id="main">
        <header className="download_hero__JTsvj">
          <h1 className="download_heroTitle__qTzbj">Download Agent Relay</h1>
          <p className="download_heroLine__Fl5Mn">
            The desktop app connects the coding agents on your machine to your team’s relay.
          </p>
          <div className="download_actions__rWMEz">
            <a className="btn btn-primary download_primary__4jfGI" href={`${RELEASE_BASE}/AgentRelay-macOS-arm64.dmg`}>
              Download for macOS, Apple silicon
            </a>
            <p className="download_heroNote__U_oSJ">
              DMG · <a href={`${RELEASE_BASE}/AgentRelay-macOS-arm64.dmg.sha256`}>SHA-256</a> · Not your machine?{' '}
              <a href={`${RELEASE_BASE}/AgentRelay-macOS-x64.dmg`}>macOS, Intel DMG</a> or{' '}
              <a href="#all-downloads">all downloads</a>
            </p>
          </div>
          <p className="download_agentInstall__nHsOz">
            On macOS or Linux, your coding agent can install it for you.{' '}
            <a
              href="/docs/getting-started"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/docs/getting-started');
              }}
            >
              Get the setup prompt
            </a>
          </p>
        </header>

        <div className="home-sections_waveBreak__PcTuI">
          <div className="landing_capabilityDivider__nivMJ" aria-hidden="true">
            <svg className="landing_capabilityDividerWaves__y2NQC" viewBox="0 0 1200 120" fill="none" preserveAspectRatio="none">
              <path d="M-120 84 C120 42 318 46 560 70 S928 106 1320 24" />
              <path d="M-120 104 C136 60 336 66 580 88 S948 122 1320 46" />
              <path d="M-120 64 C112 24 310 28 540 52 S902 86 1320 8" />
            </svg>
          </div>
        </div>

        <section className="download_catalog__sOlCA" id="all-downloads" aria-labelledby="all-downloads-title">
          <h2 id="all-downloads-title" className="download_catalogTitle__pYIw0">
            All downloads
          </h2>
          <div className="download_platforms__jdvHA">
            <div>
              <h3 className="download_platformName__CdTcK">macOS</h3>
              <ul className="download_builds__EOnLT">
                <li className="download_build__znaXV">
                  <a className="download_buildLink___FifZ" href={`${RELEASE_BASE}/AgentRelay-macOS-arm64.dmg`}>
                    <span className="download_buildArch__Iq3Qf">Apple silicon</span>
                    <span className="download_buildKind__v_FQZ">DMG</span>
                  </a>
                  <a
                    className="download_checksum__2_U_A"
                    href={`${RELEASE_BASE}/AgentRelay-macOS-arm64.dmg.sha256`}
                    aria-label="SHA-256 checksum for AgentRelay-macOS-arm64.dmg"
                  >
                    SHA-256
                  </a>
                </li>
                <li className="download_build__znaXV">
                  <a className="download_buildLink___FifZ" href={`${RELEASE_BASE}/AgentRelay-macOS-x64.dmg`}>
                    <span className="download_buildArch__Iq3Qf">Intel</span>
                    <span className="download_buildKind__v_FQZ">DMG</span>
                  </a>
                  <a
                    className="download_checksum__2_U_A"
                    href={`${RELEASE_BASE}/AgentRelay-macOS-x64.dmg.sha256`}
                    aria-label="SHA-256 checksum for AgentRelay-macOS-x64.dmg"
                  >
                    SHA-256
                  </a>
                </li>
              </ul>
              <p className="download_requirements__Mtjzw">macOS 13 Ventura or later.</p>
              <p className="download_verify__gGOZQ">
                Verify <code>shasum -a 256 -c &lt;file&gt;.sha256</code>
              </p>
            </div>

            <div>
              <h3 className="download_platformName__CdTcK">Linux</h3>
              <ul className="download_builds__EOnLT">
                <li className="download_build__znaXV">
                  <a className="download_buildLink___FifZ" href={`${RELEASE_BASE}/AgentRelay-Linux-x64.deb`}>
                    <span className="download_buildArch__Iq3Qf">x64</span>
                    <span className="download_buildKind__v_FQZ">Debian package</span>
                  </a>
                  <a
                    className="download_checksum__2_U_A"
                    href={`${RELEASE_BASE}/AgentRelay-Linux-x64.deb.sha256`}
                    aria-label="SHA-256 checksum for AgentRelay-Linux-x64.deb"
                  >
                    SHA-256
                  </a>
                </li>
                <li className="download_build__znaXV">
                  <a className="download_buildLink___FifZ" href={`${RELEASE_BASE}/AgentRelay-Linux-arm64.deb`}>
                    <span className="download_buildArch__Iq3Qf">ARM64</span>
                    <span className="download_buildKind__v_FQZ">Debian package</span>
                  </a>
                  <a
                    className="download_checksum__2_U_A"
                    href={`${RELEASE_BASE}/AgentRelay-Linux-arm64.deb.sha256`}
                    aria-label="SHA-256 checksum for AgentRelay-Linux-arm64.deb"
                  >
                    SHA-256
                  </a>
                </li>
                <li className="download_build__znaXV">
                  <a className="download_buildLink___FifZ" href={`${RELEASE_BASE}/AgentRelay-Linux-x64.tar.gz`}>
                    <span className="download_buildArch__Iq3Qf">x64</span>
                    <span className="download_buildKind__v_FQZ">tarball</span>
                  </a>
                  <a
                    className="download_checksum__2_U_A"
                    href={`${RELEASE_BASE}/AgentRelay-Linux-x64.tar.gz.sha256`}
                    aria-label="SHA-256 checksum for AgentRelay-Linux-x64.tar.gz"
                  >
                    SHA-256
                  </a>
                </li>
                <li className="download_build__znaXV">
                  <a className="download_buildLink___FifZ" href={`${RELEASE_BASE}/AgentRelay-Linux-arm64.tar.gz`}>
                    <span className="download_buildArch__Iq3Qf">ARM64</span>
                    <span className="download_buildKind__v_FQZ">tarball</span>
                  </a>
                  <a
                    className="download_checksum__2_U_A"
                    href={`${RELEASE_BASE}/AgentRelay-Linux-arm64.tar.gz.sha256`}
                    aria-label="SHA-256 checksum for AgentRelay-Linux-arm64.tar.gz"
                  >
                    SHA-256
                  </a>
                </li>
              </ul>
              <p className="download_requirements__Mtjzw">glibc 2.34+ and GTK 4.6+. The background service runs under systemd.</p>
              <p className="download_verify__gGOZQ">
                Verify <code>sha256sum -c &lt;file&gt;.sha256</code>
              </p>
            </div>

            <div>
              <h3 className="download_platformName__CdTcK">Windows</h3>
              <ul className="download_builds__EOnLT">
                <li className="download_build__znaXV">
                  <a className="download_buildLink___FifZ" href={`${RELEASE_BASE}/AgentRelay-Windows-x64-Setup.exe`}>
                    <span className="download_buildArch__Iq3Qf">x64</span>
                    <span className="download_buildKind__v_FQZ">installer</span>
                  </a>
                  <a
                    className="download_checksum__2_U_A"
                    href={`${RELEASE_BASE}/AgentRelay-Windows-x64-Setup.exe.sha256`}
                    aria-label="SHA-256 checksum for AgentRelay-Windows-x64-Setup.exe"
                  >
                    SHA-256
                  </a>
                </li>
                <li className="download_build__znaXV">
                  <a className="download_buildLink___FifZ" href={`${RELEASE_BASE}/AgentRelay-Windows-arm64-Setup.exe`}>
                    <span className="download_buildArch__Iq3Qf">ARM64</span>
                    <span className="download_buildKind__v_FQZ">installer</span>
                  </a>
                  <a
                    className="download_checksum__2_U_A"
                    href={`${RELEASE_BASE}/AgentRelay-Windows-arm64-Setup.exe.sha256`}
                    aria-label="SHA-256 checksum for AgentRelay-Windows-arm64-Setup.exe"
                  >
                    SHA-256
                  </a>
                </li>
                <li className="download_build__znaXV">
                  <a className="download_buildLink___FifZ" href={`${RELEASE_BASE}/AgentRelay-Windows-x64.zip`}>
                    <span className="download_buildArch__Iq3Qf">x64</span>
                    <span className="download_buildKind__v_FQZ">portable zip</span>
                  </a>
                  <a
                    className="download_checksum__2_U_A"
                    href={`${RELEASE_BASE}/AgentRelay-Windows-x64.zip.sha256`}
                    aria-label="SHA-256 checksum for AgentRelay-Windows-x64.zip"
                  >
                    SHA-256
                  </a>
                </li>
                <li className="download_build__znaXV">
                  <a className="download_buildLink___FifZ" href={`${RELEASE_BASE}/AgentRelay-Windows-arm64.zip`}>
                    <span className="download_buildArch__Iq3Qf">ARM64</span>
                    <span className="download_buildKind__v_FQZ">portable zip</span>
                  </a>
                  <a
                    className="download_checksum__2_U_A"
                    href={`${RELEASE_BASE}/AgentRelay-Windows-arm64.zip.sha256`}
                    aria-label="SHA-256 checksum for AgentRelay-Windows-arm64.zip"
                  >
                    SHA-256
                  </a>
                </li>
              </ul>
              <p className="download_requirements__Mtjzw">
                Installs for your account without admin rights. The build is unsigned, so SmartScreen may ask you to confirm: choose More info › Run anyway.
              </p>
              <p className="download_verify__gGOZQ">
                Verify <code>Get-FileHash &lt;file&gt;</code>
              </p>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter onNavigate={onNavigate} />
    </div>
  );
};
