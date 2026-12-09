import { HighwayCorridorIllustration } from "../../../components/branding/HighwayCorridorIllustration";
import { RoadEmblem } from "../../../components/branding/RoadEmblem";
import { BRANDING } from "../../../config/branding";
import { LoginForm } from "../components/LoginForm";
import { DemoLoginButtons } from '../components/DemoLoginButtons';

export function LoginPage() {
  return (
    <div className="login-shell">
      <section className="login-brand-panel" aria-label="Application overview">
        <div className="login-brand-top">
          <div className="login-brand-mark">
            <RoadEmblem size={36} variant="on-dark" />
            <span className="login-brand-name">{BRANDING.productName}</span>
          </div>

          <div className="login-brand-copy">
            <div className="login-accent-rule" aria-hidden="true" />
            <h1 className="login-headline">{BRANDING.loginHeadline}</h1>
            <p className="login-supporting">{BRANDING.loginSupportingText}</p>
          </div>
        </div>

        <div className="login-illustration">
          <HighwayCorridorIllustration />
        </div>
      </section>

      <main className="login-form-panel">
        <div className="login-form-spacer" aria-hidden="true" />

        <div className="login-card">
          <header className="login-card-header">
            <h2 className="login-card-title">{BRANDING.signInHeading}</h2>
            <p className="login-card-subtitle">{BRANDING.signInSubheading}</p>
          </header>

          <LoginForm />
          <DemoLoginButtons />

          <p className="login-access-note">{BRANDING.accessNote}</p>
        </div>

        <footer className="app-footer">
          <span className="prototype-label">{BRANDING.prototypeLabel}</span>
        </footer>
      </main>
    </div>
  );
}
