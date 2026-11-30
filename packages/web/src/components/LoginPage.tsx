import React, { useEffect, useRef, useState } from 'react';
import {
  CodexBadgeGlyph,
  CursorGlyph,
  GrokGlyph,
  MuseGlyph,
  RelayLogoIcon,
  RelayLogoWordmark,
} from './OfficialSvgs';

interface LoginPageProps {
  onNavigate: (path: string) => void;
}

const FieldShowcaseCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let phase = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      if (rect.width > 0 && rect.height > 0) {
        canvas.width = Math.round(rect.width * dpr);
        canvas.height = Math.round(rect.height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const strands = [
      { yStart: 0.03, yCtrl: 0.25, color: '116, 184, 226', width: 1.5, alpha: 0.55 },
      { yStart: 0.14, yCtrl: 0.08, color: '142, 201, 238', width: 1.3, alpha: 0.45 },
      { yStart: 0.26, yCtrl: 0.36, color: '116, 184, 226', width: 1.6, alpha: 0.6 },
      { yStart: 0.37, yCtrl: 0.38, color: '193, 103, 75', width: 2.0, alpha: 0.65 },
      { yStart: 0.46, yCtrl: 0.52, color: '142, 201, 238', width: 1.8, alpha: 0.72 },
      { yStart: 0.54, yCtrl: 0.47, color: '228, 169, 134', width: 1.4, alpha: 0.55 },
      { yStart: 0.63, yCtrl: 0.75, color: '116, 184, 226', width: 1.5, alpha: 0.55 },
      { yStart: 0.78, yCtrl: 0.66, color: '116, 184, 226', width: 1.4, alpha: 0.48 },
      { yStart: 0.91, yCtrl: 0.68, color: '142, 201, 238', width: 1.6, alpha: 0.58 },
      { yStart: 0.99, yCtrl: 0.85, color: '116, 184, 226', width: 1.4, alpha: 0.42 },
    ];

    const render = () => {
      const w = canvas.clientWidth || 814;
      const h = canvas.clientHeight || 900;
      ctx.clearRect(0, 0, w, h);

      // Subtle atmospheric backdrop
      const bg = ctx.createRadialGradient(w * 1.0, h * 0.5, 10, w * 0.65, h * 0.5, w * 0.9);
      bg.addColorStop(0, 'rgba(98, 169, 219, 0.28)');
      bg.addColorStop(0.35, 'rgba(26, 65, 94, 0.24)');
      bg.addColorStop(1, 'rgba(8, 17, 26, 0)');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const targetX = w;
      const targetY = h * 0.5;

      strands.forEach((s, i) => {
        const wave = Math.sin(phase * 0.8 + i * 0.7) * 14;
        const y0 = h * s.yStart;
        const cx1 = w * 0.38;
        const cy1 = h * s.yCtrl + wave;
        const cx2 = w * 0.72;
        const cy2 = targetY + (y0 - targetY) * 0.14 - wave * 0.4;

        const grad = ctx.createLinearGradient(0, y0, targetX, targetY);
        grad.addColorStop(0, `rgba(${s.color}, 0.08)`);
        grad.addColorStop(0.55, `rgba(${s.color}, ${s.alpha})`);
        grad.addColorStop(1, `rgba(210, 238, 255, 0.95)`);

        ctx.strokeStyle = grad;
        ctx.lineWidth = s.width;
        ctx.beginPath();
        ctx.moveTo(0, y0);
        ctx.bezierCurveTo(cx1, cy1, cx2, cy2, targetX, targetY);
        ctx.stroke();
      });

      // Right-edge luminous focal core
      const glow = ctx.createRadialGradient(targetX, targetY, 2, targetX, targetY, 90);
      glow.addColorStop(0, 'rgba(220, 245, 255, 0.95)');
      glow.addColorStop(0.25, 'rgba(116, 184, 226, 0.45)');
      glow.addColorStop(1, 'rgba(116, 184, 226, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(targetX, targetY, 90, 0, Math.PI * 2);
      ctx.fill();

      phase += 0.015;
      raf = requestAnimationFrame(render);
    };

    render();
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} className="login_field__07CUi" aria-hidden="true" data-ready="true" />;
};

export const LoginPage: React.FC<LoginPageProps> = ({ onNavigate }) => {
  const [authNotice, setAuthNotice] = useState<'Google' | 'Microsoft' | null>(null);

  const handleProviderClick = (e: React.MouseEvent<HTMLAnchorElement>, provider: 'Google' | 'Microsoft') => {
    e.preventDefault();
    setAuthNotice(provider);
  };

  return (
    <div className="login_page___bVDP">
      <div className="login_showcase__zI3Hn">
        <FieldShowcaseCanvas />
      </div>

      <main className="login_formSide__WOOy0" aria-labelledby="login-title">
        <div className="login_form__Ij6Df">
          <h1 id="login-title" className="login_title__7huBn">
            <RelayLogoIcon />
            <RelayLogoWordmark />
            <span className="sr-only">Sign in to Agent Relay</span>
          </h1>

          <div className="login_providers__y54c_">
            <a
              href="/workspace"
              className="login_provider__fTamW"
              onClick={(e) => handleProviderClick(e, 'Google')}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" width={20} height={20}>
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18A10.96 10.96 0 0 0 1 12c0 1.77.42 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05" />
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
              </svg>
              Continue with Google
            </a>

            <a
              href="/workspace"
              className="login_provider__fTamW"
              onClick={(e) => handleProviderClick(e, 'Microsoft')}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" width={20} height={20}>
                <path d="M2 2h9.5v9.5H2z" fill="#F25022" />
                <path d="M12.5 2H22v9.5h-9.5z" fill="#7FBA00" />
                <path d="M2 12.5h9.5V22H2z" fill="#00A4EF" />
                <path d="M12.5 12.5H22V22h-9.5z" fill="#FFB900" />
              </svg>
              Continue with Microsoft
            </a>
          </div>

          <div className="login_worksWith__rnxda">
            <p>Works with all your agents</p>
            <ul>
              <li title="Claude">
                <svg viewBox="0 0 24 24" fill="none" className="login_worksWithLogo__DpULj" aria-hidden="true">
                  <path d="m4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z" fill="#C1674B" />
                </svg>
                <span className="sr-only">Claude</span>
              </li>
              <li title="Codex">
                <CodexBadgeGlyph className="login_worksWithLogo__DpULj" gradId="login-codex" />
                <span className="sr-only">Codex</span>
              </li>
              <li title="OpenCode">
                <svg viewBox="0 0 24 24" fill="none" className="login_worksWithLogo__DpULj" aria-hidden="true">
                  <rect x="4" y="2" width="16" height="20" fill="#7A7A72" />
                  <rect x="8" y="6" width="8" height="6" fill="#F5F4F0" />
                  <rect x="8" y="12" width="8" height="7" fill="#5A5A54" />
                </svg>
                <span className="sr-only">OpenCode</span>
              </li>
              <li title="Gemini">
                <svg viewBox="0 0 24 24" className="login_worksWithLogo__DpULj" aria-hidden="true">
                  <path d="M20.616 10.835a14.147 14.147 0 01-4.45-3.001 14.111 14.111 0 01-3.678-6.452.503.503 0 00-.975 0 14.134 14.134 0 01-3.679 6.452 14.155 14.155 0 01-4.45 3.001c-.65.28-1.318.505-2.002.678a.502.502 0 000 .975c.684.172 1.35.397 2.002.677a14.147 14.147 0 014.45 3.001 14.112 14.112 0 013.679 6.453.502.502 0 00.975 0c.172-.685.397-1.351.677-2.003a14.145 14.145 0 013.001-4.45 14.113 14.113 0 016.453-3.678.503.503 0 000-.975 13.245 13.245 0 01-2.003-.678z" fill="#3186FF" />
                </svg>
                <span className="sr-only">Gemini</span>
              </li>
              <li title="Copilot">
                <svg viewBox="0 0 24 24" fill="none" className="login_worksWithLogo__DpULj" aria-hidden="true">
                  <path d="M23.922 16.997C23.061 18.492 18.063 22.02 12 22.02 5.937 22.02.939 18.492.078 16.997A.641.641 0 0 1 0 16.741v-2.869a.883.883 0 0 1 .053-.22c.372-.935 1.347-2.292 2.605-2.656.167-.429.414-1.055.644-1.517a10.098 10.098 0 0 1-.052-1.086c0-1.331.282-2.499 1.132-3.368.397-.406.89-.717 1.474-.952C7.255 2.937 9.248 1.98 11.978 1.98c2.731 0 4.767.957 6.166 2.093.584.235 1.077.546 1.474.952.85.869 1.132 2.037 1.132 3.368 0 .368-.014.733-.052 1.086.23.462.477 1.088.644 1.517 1.258.364 2.233 1.721 2.605 2.656a.841.841 0 0 1 .053.22v2.869a.641.641 0 0 1-.078.256Zm-11.75-5.992h-.344a4.359 4.359 0 0 1-.355.508c-.77.947-1.918 1.492-3.508 1.492-1.725 0-2.989-.359-3.782-1.259a2.137 2.137 0 0 1-.085-.104L4 11.746v6.585c1.435.779 4.514 2.179 8 2.179 3.486 0 6.565-1.4 8-2.179v-6.585l-.098-.104s-.033.045-.085.104c-.793.9-2.057 1.259-3.782 1.259-1.59 0-2.738-.545-3.508-1.492a4.359 4.359 0 0 1-.355-.508Z" fill="currentColor" />
                </svg>
                <span className="sr-only">Copilot</span>
              </li>
              <li title="Cursor">
                <CursorGlyph className="login_worksWithLogo__DpULj" />
                <span className="sr-only">Cursor</span>
              </li>
              <li title="Grok">
                <GrokGlyph className="login_worksWithLogo__DpULj" />
                <span className="sr-only">Grok</span>
              </li>
              <li title="Muse">
                <MuseGlyph className="login_worksWithLogo__DpULj" />
                <span className="sr-only">Muse</span>
              </li>
            </ul>
          </div>
        </div>

        <footer className="login_legal__H_ElX">
          <a href="/docs/sessions" onClick={(e) => { e.preventDefault(); onNavigate('/docs/sessions'); }}>
            Terms
          </a>
          <a href="/docs/sessions" onClick={(e) => { e.preventDefault(); onNavigate('/docs/sessions'); }}>
            Privacy
          </a>
          <a
            className="login_learnMore__MddCK"
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
          >
            New to Agent Relay? <span>Learn more</span>
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-arrow-up-right" aria-hidden="true">
              <path d="M7 7h10v10" />
              <path d="M7 17 17 7" />
            </svg>
          </a>
        </footer>
      </main>

      {authNotice && (
        <div className="ar-ws-modal-backdrop" role="dialog" aria-modal="true" aria-label="Local workspace sign-in">
          <div className="ar-ws-modal" style={{ maxWidth: 460 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span className="ar-ws-pill">{authNotice} OAuth · Local Replica</span>
              <button type="button" className="ar-ws-btn" onClick={() => setAuthNotice(null)}>
                Close
              </button>
            </div>
            <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 8 }}>
              Hosted Cloud OAuth is proprietary
            </h2>
            <p className="ar-ws-muted" style={{ fontSize: 13.5, lineHeight: 1.55, marginBottom: 18 }}>
              Hosted Google and Microsoft OAuth belongs to the proprietary <code>agentrelay.com/cloud</code> service and cannot be forged locally. Continue into the full-stack local workspace (<code>ws_acme_demo</code>) to use real Relay messaging, Smart Agent Recommendation, and Smart Context Transfer.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="ar-ws-btn" onClick={() => setAuthNotice(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="ar-ws-btn ar-ws-btn-primary"
                data-testid="enter-local-workspace"
                onClick={() => {
                  setAuthNotice(null);
                  onNavigate('/workspace');
                }}
              >
                Enter Local Workspace
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
