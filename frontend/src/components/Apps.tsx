import React, { useEffect, useRef, useState } from "react";
import "./Apps.css";
import ApiService, { AppEntry } from "../services/api";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const EXTERNAL = { rel: "noopener noreferrer" };

// "2026-11-01" -> "Nov 2026", without time zone surprises.
const monthYear = (date: string | null) => {
  const [year, month] = (date || "").split("-");
  return year && month ? `${MONTHS[Number(month) - 1]} ${year}` : "";
};

const Meta: React.FC<{ items: (string | null)[] }> = ({ items }) => (
  <p className="project-meta">{items.filter(Boolean).join(" · ")}</p>
);

const Tags: React.FC<{ tags: string[] }> = ({ tags }) =>
  tags.length ? (
    <ul className="technologies" aria-label="Technologies">
      {tags.map((tag) => (
        <li key={tag} className="tech-tag">
          {tag}
        </li>
      ))}
    </ul>
  ) : null;

const Source: React.FC<{ app: AppEntry }> = ({ app }) => (
  <a href={app.repo} className="project-link" aria-label={`${app.name} source code on GitHub`} {...EXTERNAL}>
    Source code ↗
  </a>
);

const Command: React.FC<{ name: string; command: string }> = ({ name, command }) => {
  const code = useRef<HTMLElement>(null);
  const timer = useRef(0);
  const [label, setLabel] = useState("Copy");

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const show = (text: string) => {
    window.clearTimeout(timer.current);
    setLabel(text);
    timer.current = window.setTimeout(() => setLabel("Copy"), 2000);
  };

  const selectCommand = () => {
    if (code.current) window.getSelection()?.selectAllChildren(code.current);
    show("Press Ctrl+C");
  };

  const copy = () => {
    if (!navigator.clipboard) return selectCommand();
    navigator.clipboard.writeText(command).then(() => show("Copied"), selectCommand);
  };

  return (
    <div className="app-command">
      {/* Focusable so a long command can be scrolled with the keyboard. */}
      <code ref={code} tabIndex={0}>
        {command}
      </code>
      <button type="button" className="app-copy" onClick={copy}>
        <span aria-live="polite">{label}</span>
        <span className="sr-only"> install command for {name}</span>
      </button>
    </div>
  );
};

const DownloadCard: React.FC<{ app: AppEntry }> = ({ app }) => {
  const download = app.download!;
  const size = `${download.sizeMb} MB`;
  return (
    <li className="project-card app-download">
      {app.image && (
        <img className="app-shot" src={app.image.src} alt={app.image.alt} width={1120} height={511} loading="lazy" />
      )}
      <Meta items={[app.platform, app.version, size, monthYear(app.released)]} />
      <h3 className="project-title">{app.name}</h3>
      <p className="project-description">{app.summary}</p>
      <div className="app-download-foot">
        <div className="app-buttons">
          {app.website && (
            <a href={app.website.url} className="action-btn primary" {...EXTERNAL}>
              {app.website.label}
            </a>
          )}
          <a
            href={download.url}
            className="action-btn secondary"
            aria-label={`${download.label}: ${app.name} ${app.version}, ${size}`}
            data-app-download
            {...EXTERNAL}
          >
            {download.label}
          </a>
        </div>
        <p className="app-note">{download.note}</p>
        <div className="project-actions app-links">
          {download.releasePage && (
            <a href={download.releasePage} className="project-link" aria-label={`${app.name} release notes and SHA-256`} {...EXTERNAL}>
              Release notes ↗
            </a>
          )}
          <Source app={app} />
        </div>
      </div>
    </li>
  );
};

const PackageCard: React.FC<{ app: AppEntry }> = ({ app }) => {
  const install = app.install!;
  return (
    <li className="project-card">
      <Meta items={[app.platform, app.version, app.license]} />
      <h3 className="project-title">{app.name}</h3>
      <p className="project-description">{app.summary}</p>
      <Tags tags={app.technologies} />
      <div className="app-package-foot">
        <Command name={app.name} command={install.command} />
        <div className="project-actions app-links">
          <a href={install.url} className="project-link" aria-label={`${app.name} on ${install.registry}`} {...EXTERNAL}>
            View on {install.registry} ↗
          </a>
          <Source app={app} />
        </div>
      </div>
    </li>
  );
};

const DevCard: React.FC<{ app: AppEntry }> = ({ app }) => (
  <li className="project-card app-dev">
    <Meta items={[app.status === "unpublished" ? "Not published yet" : "In development", app.platform]} />
    <h3 className="project-title">{app.name}</h3>
    <p className="project-description">{app.summary}</p>
    <Tags tags={app.technologies} />
    <div className="project-actions app-links">
      <Source app={app} />
    </div>
  </li>
);

const GROUPS = [
  {
    id: "download",
    title: "Open or install",
    Card: DownloadCard,
    has: (a: AppEntry) => a.status === "available" && !!a.download,
  },
  {
    id: "packages",
    title: "Packages",
    Card: PackageCard,
    has: (a: AppEntry) => a.status === "available" && !!a.install,
  },
  {
    id: "development",
    title: "In development",
    Card: DevCard,
    has: (a: AppEntry) => a.status !== "available",
  },
];

const Apps: React.FC = () => {
  const [apps, setApps] = useState<AppEntry[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    ApiService.getApps()
      .then((list) => (list.length ? setApps(list) : setFailed(true)))
      .catch(() => setFailed(true));
  }, []);

  return (
    <section className="apps" aria-labelledby="apps-title">
      <div className="container">
        <header className="section-head">
          <h1 className="section-title" id="apps-title">
            <span className="code-bracket" aria-hidden="true">{"<"}</span>
            <span className="code-tag">apps</span>
            <span className="code-bracket" aria-hidden="true">{"/>"}</span>
          </h1>
          <p className="section-subtitle">
            Apps you can open or install, and packages you can add to your own project.
          </p>
        </header>

        {!apps && (
          <div className="apps-status" role="status">
            {failed ? (
              <p>
                The list could not be loaded. You can find my work on{" "}
                <a href="https://github.com/hamedafzali" {...EXTERNAL}>
                  GitHub
                </a>
                .
              </p>
            ) : (
              <p>Loading…</p>
            )}
          </div>
        )}

        {apps &&
          GROUPS.map(({ id, title, Card, has }) => {
            const items = apps.filter(has);
            return items.length ? (
              <div className="apps-group" key={id}>
                <h2 className="apps-group-title">{title}</h2>
                <ul className={`apps-list apps-list-${id}`}>
                  {items.map((app) => (
                    <Card key={app.id} app={app} />
                  ))}
                </ul>
              </div>
            ) : null;
          })}
      </div>
    </section>
  );
};

export default Apps;
