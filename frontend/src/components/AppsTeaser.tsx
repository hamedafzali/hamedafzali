import React from "react";
import "./AppsTeaser.css";

const AppsTeaser: React.FC = () => (
  <div className="apps-teaser">
    <div className="container">
      <div className="apps-teaser-inner">
        <p>
          I also build my own apps and packages: a training tracker, a Persian
          learning app for children, and four open-source libraries.
        </p>
        <a href="/apps" className="action-btn secondary">
          See apps
        </a>
      </div>
    </div>
  </div>
);

export default AppsTeaser;
