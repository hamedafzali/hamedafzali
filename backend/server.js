const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const crypto = require("crypto");
const path = require("path");
const fs = require("fs");
require("dotenv").config();
const { registerChatRoutes } = require("./chat");
const { registerAnalyticsRoutes, count } = require("./analytics");
const { seedContent, DATA_DIR: SEED_DIR } = require("./seed");

const app = express();
const PORT = process.env.PORT || 5001;

app.disable("x-powered-by");
app.set("trust proxy", 1);

// Build the CSP. `scriptNonce` lets the HTML route allow its single inline
// JSON-LD block without opening up script-src to 'unsafe-inline'.
const buildCsp = (scriptNonce) =>
  [
    "default-src 'self'",
    `script-src 'self'${scriptNonce ? ` 'nonce-${scriptNonce}'` : ""}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "img-src 'self' data: https:",
    "font-src 'self' data: https: https://fonts.gstatic.com",
    "connect-src 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");

app.use((req, res, next) => {
  res.setHeader("Content-Security-Policy", buildCsp());
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});

// CORS: the SPA is served same-origin, so cross-origin is disabled by default.
// Set ALLOWED_ORIGINS (comma-separated) only if an external client needs it.
const allowedOrigins = (process.env.ALLOWED_ORIGINS || "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);
app.use(cors({ origin: allowedOrigins.length ? allowedOrigins : false }));
app.use(express.json({ limit: "20kb" }));

// Simple in-memory rate limiter for the contact form
const contactSubmissions = new Map();

function contactRateLimiter(req, res, next) {
  const ip = req.ip || req.connection.remoteAddress || "unknown";
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const max = 3;

  const record = contactSubmissions.get(ip);
  if (!record || now - record.windowStart > windowMs) {
    contactSubmissions.set(ip, { count: 1, windowStart: now });
    return next();
  }
  if (record.count >= max) {
    return res
      .status(429)
      .json({ message: "Too many submissions. Please try again later." });
  }
  record.count++;
  next();
}

// Serve static files from the React app build directory
const frontendBuildPath = (() => {
  const localPath = path.join(__dirname, "..", "frontend", "build");
  const dockerPath = path.join(__dirname, "frontend", "build");
  if (fs.existsSync(localPath)) return localPath;
  if (fs.existsSync(dockerPath)) return dockerPath;
  return localPath;
})();
// index:false so "/" falls through to the catch-all route below, which
// renders index.html WITH the DB-backed SEO meta + JSON-LD injected.
// (Otherwise express.static would serve a bare index.html for the homepage.)
app.use(express.static(frontendBuildPath, { index: false }));

// MongoDB Connection
mongoose
  .connect(process.env.MONGODB_URI || "mongodb://localhost:27017/portfolio", {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  })
  .then(async () => {
    console.log("MongoDB connected successfully");
    // Publish data/*.json on every start. SEED_ON_START=false keeps the
    // database as it is (for example while editing content by hand).
    if (process.env.SEED_ON_START === "false") return;
    try {
      console.log("Content seeded:", await seedContent(mongoose.connection.db));
    } catch (err) {
      console.error(`Content seed from ${SEED_DIR} failed:`, err.message);
    }
  })
  .catch((err) => console.error("MongoDB connection error:", err));

// Project Schema
const projectSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
  },
  description: {
    type: String,
    required: true,
  },
  category: {
    type: String,
    required: true,
  },
  image: {
    type: String,
    required: true,
  },
  link: {
    type: String,
    required: true,
  },
  featured: {
    type: Boolean,
    default: false,
  },
  github: {
    type: String,
  },
  technologies: [
    {
      type: String,
    },
  ],
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

const Project = mongoose.model("Project", projectSchema);

// Contact Schema
const contactSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
  },
  email: {
    type: String,
    required: true,
  },
  message: {
    type: String,
    required: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

const Contact = mongoose.model("Contact", contactSchema);

// Skill Schema
const skillSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
  },
  level: {
    type: Number,
    required: true,
    min: 0,
    max: 100,
  },
  category: {
    type: String,
    required: true,
  },
  description: {
    type: String,
    required: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

const Skill = mongoose.model("Skill", skillSchema);

// Code Display Schema
const codeDisplaySchema = new mongoose.Schema({
  codeLines: [
    {
      type: String,
      required: true,
    },
  ],
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

const CodeDisplay = mongoose.model("CodeDisplay", codeDisplaySchema);

// Terminal Commands Schema
const terminalCommandsSchema = new mongoose.Schema({
  commands: [
    {
      type: String,
      required: true,
    },
  ],
  fallbackCommands: [
    {
      type: String,
      required: true,
    },
  ],
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

const TerminalCommands = mongoose.model(
  "TerminalCommands",
  terminalCommandsSchema,
);

// Footer Schema
const footerSchema = new mongoose.Schema({
  copyright: {
    type: String,
    required: true,
  },
  navigationLinks: [
    {
      name: {
        type: String,
        required: true,
      },
      href: {
        type: String,
        required: true,
      },
    },
  ],
  socialLinks: [
    {
      name: {
        type: String,
        required: true,
      },
      href: {
        type: String,
        required: true,
      },
      text: {
        type: String,
        required: true,
      },
    },
  ],
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

const Footer = mongoose.model("Footer", footerSchema, "footer");

const profileSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
  },
  brand: {
    type: String,
    required: true,
  },
  siteUrl: {
    type: String,
    required: true,
  },
  image: {
    type: String,
    required: true,
  },
  headline: {
    type: String,
    required: true,
  },
  summary: {
    type: String,
    required: true,
  },
  location: {
    type: String,
    required: true,
  },
  contactIntro: String,
  about: [String],
  pillars: [{ title: String, text: String }],
  timeline: [{ period: String, role: String, org: String }],
  languages: [{ name: String, level: String }],
  credentials: [{ title: String, issuer: String, year: String, kind: String }],
  yearsExperience: {
    type: String,
    required: true,
  },
  roles: [
    {
      type: String,
      required: true,
    },
  ],
  specializations: [
    {
      type: String,
      required: true,
    },
  ],
  contactMethods: [
    {
      label: {
        type: String,
        required: true,
      },
      value: {
        type: String,
        required: true,
      },
      href: {
        type: String,
        required: true,
      },
      command: {
        type: String,
        required: true,
      },
    },
  ],
  careerHighlights: [
    {
      title: {
        type: String,
        required: true,
      },
      description: {
        type: String,
        required: true,
      },
    },
  ],
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

const Profile = mongoose.model("Profile", profileSchema, "profile");

// Apps and packages for /apps. data/apps.json defines the shape.
const appSchema = new mongoose.Schema(
  { id: { type: String, required: true }, order: Number },
  { strict: false },
);

const AppEntry = mongoose.model("App", appSchema, "apps");

const escapeHtml = (value = "") =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const buildStructuredData = (profile, footer, skills) =>
  JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Person",
        name: profile.name,
        url: profile.siteUrl,
        image: profile.image,
        jobTitle: profile.headline,
        address: {
          "@type": "PostalAddress",
          addressLocality: (profile.location || "").split(",")[0].trim(),
          addressCountry: (profile.location || "").split(",").slice(1).join(",").trim() || undefined,
        },
        description: profile.summary,
        ...(profile.timeline?.[0] && {
          worksFor: { "@type": "Organization", name: profile.timeline[0].org.split(",")[0] },
        }),
        knowsLanguage: (profile.languages || []).map((l) => l.name),
        hasCredential: (profile.credentials || []).map((c) => ({
          "@type": "EducationalOccupationalCredential",
          name: c.title,
          credentialCategory: c.kind,
          recognizedBy: { "@type": "Organization", name: c.issuer },
        })),
        knowsAbout: (skills || []).map((s) => s.name).filter(Boolean),
        sameAs: (footer?.socialLinks || [])
          .map((link) => link.href)
          .filter((href) => href && href.startsWith("http")),
      },
      {
        "@type": "WebSite",
        name: profile.brand,
        url: profile.siteUrl,
      },
    ],
  });

const renderIndexHtml = async (nonce, requestPath) => {
  const indexPath = path.join(frontendBuildPath, "index.html");
  const html = await fs.promises.readFile(indexPath, "utf8");
  const [profile, footer, skills] = await Promise.all([
    Profile.findOne().sort({ createdAt: -1 }).lean(),
    Footer.findOne().sort({ createdAt: -1 }).lean(),
    Skill.find().select("name").lean(),
  ]);

  if (!profile) {
    return html;
  }

  const isApps = requestPath.replace(/\/+$/, "") === "/apps";
  const title = isApps
    ? `Apps & packages | ${profile.name}`
    : `${profile.name} | ${profile.headline}`;
  const description = isApps
    ? `Apps and packages by ${profile.name}: a training tracker, a Persian learning app for children, and open-source libraries for .NET and React.`
    : profile.summary;
  const canonical = isApps
    ? `${profile.siteUrl.replace(/\/+$/, "")}/apps`
    : profile.siteUrl;
  const structuredData = buildStructuredData(profile, footer, skills);
  const nonceAttr = nonce ? ` nonce="${nonce}"` : "";

  return html
    // The static tags from public/index.html are replaced by the ones below.
    .replace(/\s*<link\s[^>]*rel="canonical"[^>]*>/gi, "")
    .replace(/\s*<meta\s[^>]*(?:property="og:|name="twitter:)[^>]*>/gi, "")
    .replace(/<title>.*?<\/title>/i, `<title>${escapeHtml(title)}</title>`)
    .replace(
      /<meta\s+name="description"\s+content=".*?"\s*\/?>/i,
      `<meta name="description" content="${escapeHtml(description)}" />`,
    )
    .replace(
      /<\/head>/i,
      `    <link rel="canonical" href="${escapeHtml(canonical)}" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="${escapeHtml(canonical)}" />
    <meta property="og:image" content="${escapeHtml(profile.image)}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    <meta name="twitter:image" content="${escapeHtml(profile.image)}" />
    <script type="application/ld+json"${nonceAttr}>${structuredData}</script>
  </head>`,
    );
};

// Require a valid admin token (header or query param) for privileged routes.
const requireAdmin = (req, res, next) => {
  const adminToken = process.env.ADMIN_TOKEN;
  const provided = String(req.headers["x-admin-token"] || req.query.token || "");
  const a = crypto.createHash("sha256").update(provided).digest();
  const b = crypto.createHash("sha256").update(adminToken || "").digest();
  if (!adminToken || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  next();
};

// Routes
// Get all projects
app.get("/api/projects", async (req, res) => {
  try {
    const projects = await Project.find().sort({ createdAt: -1 });
    res.json(projects);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get featured projects
app.get("/api/projects/featured", async (req, res) => {
  try {
    const projects = await Project.find({ featured: true }).sort({
      createdAt: -1,
    });
    res.json(projects);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get single project
app.get("/api/projects/:id", async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }
    res.json(project);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create new project (admin only)
app.post("/api/projects", requireAdmin, async (req, res) => {
  try {
    const project = new Project(req.body);
    const savedProject = await project.save();
    res.status(201).json(savedProject);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Submit contact form
app.post("/api/contact", contactRateLimiter, async (req, res) => {
  const { name, email, message } = req.body;

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!name || typeof name !== "string" || name.trim().length < 2 || name.trim().length > 100) {
    return res.status(400).json({ message: "Name must be between 2 and 100 characters." });
  }
  if (!email || !emailRegex.test(email) || email.length > 254) {
    return res.status(400).json({ message: "Invalid email address." });
  }
  if (!message || typeof message !== "string" || message.trim().length < 10 || message.trim().length > 2000) {
    return res.status(400).json({ message: "Message must be between 10 and 2000 characters." });
  }

  try {
    const contact = new Contact({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      message: message.trim(),
    });
    await contact.save();
    count("contact_sent");
    res.status(201).json({ message: "Contact form submitted successfully" });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Get all contacts (admin only, requires ADMIN_TOKEN header or query param)
app.get("/api/contacts", requireAdmin, async (req, res) => {
  try {
    const contacts = await Contact.find().sort({ createdAt: -1 });
    res.json(contacts);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get skills for About page
app.get("/api/skills", async (req, res) => {
  try {
    // Fetch skills from database
    const skills = await Skill.find().sort({ name: 1 });
    res.json(skills);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get code display for About page
app.get("/api/code-display", async (req, res) => {
  try {
    // Fetch code display from database
    const codeDisplay = await CodeDisplay.findOne().sort({ createdAt: -1 });
    if (codeDisplay) {
      res.json(codeDisplay.codeLines);
    } else {
      res.json([]);
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get terminal commands for Contact page
app.get("/api/terminal-commands", async (req, res) => {
  try {
    // Fetch terminal commands from database
    const terminalCommands = await TerminalCommands.findOne().sort({
      createdAt: -1,
    });
    if (terminalCommands) {
      res.json({
        commands: terminalCommands.commands,
        fallbackCommands:
          terminalCommands.fallbackCommands || terminalCommands.commands,
      });
    } else {
      res.status(404).json({ message: "Terminal commands not found" });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get footer data for Footer component
app.get("/api/footer", async (req, res) => {
  try {
    // Fetch footer data from database
    const footer = await Footer.findOne().sort({ createdAt: -1 }).lean();
    if (footer) {
      res.json(footer);
    } else {
      res.status(404).json({ message: "Footer data not found" });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.get("/api/profile", async (req, res) => {
  try {
    const profile = await Profile.findOne().sort({ createdAt: -1 }).lean();
    if (profile) {
      res.json(profile);
    } else {
      res.status(404).json({ message: "Profile data not found" });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.get("/api/apps", async (req, res) => {
  try {
    const apps = await AppEntry.find({}, { _id: 0, order: 0, createdAt: 0 })
      .sort({ order: 1 })
      .lean();
    res.json(apps);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

registerChatRoutes(app, { Profile, Skill, Project });
registerAnalyticsRoutes(app, { requireAdmin });

app.get("/robots.txt", async (req, res) => {
  try {
    const profile = await Profile.findOne().sort({ createdAt: -1 }).lean();
    const siteUrl = profile?.siteUrl || "";
    res.type("text/plain");
    res.send(`User-agent: *
Allow: /
Sitemap: ${siteUrl ? `${siteUrl}/sitemap.xml` : "/sitemap.xml"}
`);
  } catch (error) {
    res.status(500).type("text/plain").send("User-agent: *\nAllow: /\n");
  }
});

app.get("/sitemap.xml", async (req, res) => {
  try {
    const profile = await Profile.findOne().sort({ createdAt: -1 }).lean();
    const siteUrl = profile?.siteUrl || "";
    if (!siteUrl) {
      return res.status(404).type("application/xml").send("");
    }

    res.type("application/xml");
    res.send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${escapeHtml(siteUrl)}</loc>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${escapeHtml(siteUrl.replace(/\/+$/, ""))}/apps</loc>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>
</urlset>`);
  } catch (error) {
    res.status(500).type("application/xml").send("");
  }
});

// Health check endpoint
app.get("/api/health", (req, res) => {
  res.json({ status: "OK", timestamp: new Date().toISOString() });
});

// Serve React app for non-API routes with DB-backed SEO metadata.
app.get("*", async (req, res) => {
  try {
    const nonce = crypto.randomBytes(16).toString("base64");
    res.setHeader("Content-Security-Policy", buildCsp(nonce));
    // The private stats page must never show up in search results.
    if (req.path.startsWith("/stats")) res.setHeader("X-Robots-Tag", "noindex, nofollow");
    const html = await renderIndexHtml(nonce, req.path);
    res.send(html);
  } catch (error) {
    console.error("Error rendering index.html:", error);
    res.sendFile(path.join(frontendBuildPath, "index.html"));
  }
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: "Something went wrong!" });
});

// Start server
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
