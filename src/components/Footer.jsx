import { profile, socials } from "../content";
import Icon from "./Icon";
import Logo from "./Logo";

export default function Footer({ onOpenPalette }) {
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <Logo />
        <p className="footer-note">© {new Date().getFullYear()} {profile.name}. Built with a few agents, served from a container.</p>
        <button type="button" className="kbd-btn footer-kbd" onClick={onOpenPalette}>
          <kbd>⌘</kbd>
          <kbd>K</kbd> jump anywhere
        </button>
        <div className="social-row">
          {socials.map((s) => (
            <a key={s.label} className="icon-btn" href={s.url} target="_blank" rel="noreferrer" aria-label={s.label}>
              <Icon name={s.icon} />
            </a>
          ))}
        </div>
      </div>
    </footer>
  );
}
