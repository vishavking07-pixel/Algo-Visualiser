const strategies = [
  {
    id: "github-actions",
    name: "GitHub Actions CI/CD",
    tag: "RECOMMENDED",
    color: "#00d084",
    steps: [
      { title: "Create Workflow File", cmd: ".github/workflows/deploy.yml", desc: "Add workflow YAML to your repo" },
      { title: "Define Trigger",       cmd: "on: push:\n  branches: [main]",  desc: "Auto-deploy on push to main" },
      { title: "Build Job",            cmd: "jobs:\n  build:\n    runs-on: ubuntu-latest", desc: "Configure the runner environment" },
      { title: "Checkout & Install",   cmd: "- uses: actions/checkout@v4\n- run: npm install", desc: "Pull code and install dependencies" },
      { title: "Run Tests",            cmd: "- run: npm test",                desc: "Gate deployment on passing tests" },
      { title: "Deploy",               cmd: "- run: npm run deploy",          desc: "Execute your deployment script" },
    ],
    yaml: `name: Deploy to Production

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Setup Node
        uses: actions/setup-node@v4
        with:
          node-version: '20'

      - name: Install dependencies
        run: npm ci

      - name: Run tests
        run: npm test

      - name: Build
        run: npm run build

      - name: Deploy
        run: npm run deploy
        env:
          DEPLOY_TOKEN: \${{ secrets.DEPLOY_TOKEN }}`,
  },
  {
    id: "branch-strategy",
    name: "Branch Strategy",
    tag: "WORKFLOW",
    color: "#f7c948",
    steps: [
      { title: "main / master",     cmd: "→ Production",              desc: "Protected branch — always deployable" },
      { title: "develop",           cmd: "→ Staging",                 desc: "Integration branch for features" },
      { title: "feature/*",         cmd: "→ PRs to develop",          desc: "Short-lived feature branches" },
      { title: "hotfix/*",          cmd: "→ PRs to main + develop",   desc: "Emergency production fixes" },
      { title: "Release Tags",      cmd: "git tag v1.2.0",            desc: "Tag commits for production releases" },
      { title: "Branch Protection", cmd: "Settings → Branches → Rules", desc: "Require PR reviews & status checks" },
    ],
    yaml: `# Branch protection rules (via GitHub UI)
# Settings > Branches > Add rule

Branch name pattern: main

✓ Require pull request reviews (1+)
✓ Require status checks to pass
✓ Require branches to be up to date
✓ Include administrators
✗ Allow force pushes
✗ Allow deletions

# Recommended branch naming:
# feature/add-login
# fix/header-bug
# hotfix/critical-auth-issue
# release/v2.0.0`,
  },
  {
    id: "environments",
    name: "Environments & Secrets",
    tag: "SECURITY",
    color: "#ff6b6b",
    steps: [
      { title: "Create Environments",    cmd: "Settings → Environments",        desc: "Define dev, staging, production" },
      { title: "Add Secrets",            cmd: "Settings → Secrets & Variables", desc: "Store API keys, tokens securely" },
      { title: "Use in Workflow",        cmd: "env:\n  KEY: ${{ secrets.KEY }}", desc: "Reference secrets in YAML" },
      { title: "Environment Protection", cmd: "Required reviewers",             desc: "Require approval before prod deploy" },
      { title: "Deployment Gates",       cmd: "Wait timer + reviewers",         desc: "Add delay buffer before production" },
      { title: "Audit Log",              cmd: "Settings → Audit log",           desc: "Track all deployment events" },
    ],
    yaml: `# Using environments in your workflow

jobs:
  deploy-staging:
    runs-on: ubuntu-latest
    environment: staging
    steps:
      - run: echo "Deploying to staging..."
        env:
          API_KEY: \${{ secrets.STAGING_API_KEY }}

  deploy-prod:
    runs-on: ubuntu-latest
    environment: production   # requires approval
    needs: deploy-staging
    steps:
      - run: echo "Deploying to production..."
        env:
          API_KEY: \${{ secrets.PROD_API_KEY }}`,
  },
  {
    id: "pages",
    name: "GitHub Pages",
    tag: "STATIC SITES",
    color: "#a78bfa",
    steps: [
      { title: "Enable Pages",      cmd: "Settings → Pages",                    desc: "Turn on GitHub Pages for your repo" },
      { title: "Choose Source",     cmd: "Deploy from branch / Actions",        desc: "Pick GitHub Actions for full control" },
      { title: "Build Action",      cmd: "actions/deploy-pages@v4",            desc: "Official Pages deployment action" },
      { title: "Upload Artifact",   cmd: "actions/upload-pages-artifact",      desc: "Package your build output" },
      { title: "Custom Domain",     cmd: "Add CNAME file to repo",             desc: "Optional: use your own domain" },
      { title: "HTTPS",             cmd: "Auto-enabled",                        desc: "Free SSL for all Pages sites" },
    ],
    yaml: `name: Deploy to GitHub Pages

on:
  push:
    branches: [main]

permissions:
  contents: read
  pages: write
  id-token: write

jobs:
  build-and-deploy:
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: \${{ steps.deployment.outputs.page_url }}
    steps:
      - uses: actions/checkout@v4
      - run: npm ci && npm run build
      - uses: actions/upload-pages-artifact@v3
        with:
          path: ./dist
      - id: deployment
        uses: actions/deploy-pages@v4`,
  },
];

// ── State ──
let activeIndex = 0;
const completedSteps = {};

// ── DOM Helpers ──
function $(id) { return document.getElementById(id); }

function colorLine(line) {
  if (line.trim().startsWith("#"))                         return `<span class="yaml-comment">${line}</span>`;
  if (line.trim().startsWith("✓"))                        return `<span class="yaml-bool-true">${line}</span>`;
  if (line.trim().startsWith("✗"))                        return `<span class="yaml-bool-false">${line}</span>`;
  if (line.includes("${{"))                               return `<span class="yaml-var">${line}</span>`;
  if (/^\s*(- uses:|- run:|- name:|- id:)/.test(line))    return `<span class="yaml-action">${line}</span>`;
  if (/^[a-zA-Z_-]+:/.test(line.trim()) &&
      !line.trim().startsWith("-"))                       return `<span class="yaml-key">${line}</span>`;
  return `<span class="yaml-default">${line}</span>`;
}

// ── Render Tabs ──
function renderTabs() {
  const container = $("tabs");
  container.innerHTML = strategies.map((s, i) => `
    <button
      class="tab-btn ${i === activeIndex ? "active" : ""}"
      style="${i === activeIndex
        ? `border-color:${s.color}; color:${s.color};`
        : ""}"
      onclick="selectTab(${i})"
    >
      <span
        class="tab-tag"
        style="${i === activeIndex
          ? `background:${s.color};`
          : ""}"
      >${s.tag}</span>
      ${s.name}
    </button>
  `).join("");
}

// ── Render Checklist ──
function renderChecklist() {
  const s = strategies[activeIndex];
  const done = s.steps.filter((_, i) => !!completedSteps[`${activeIndex}-${i}`]).length;
  const pct  = (done / s.steps.length) * 100;

  $("checklist-title").style.color = s.color;
  $("progress-text").textContent   = `${done}/${s.steps.length} done`;
  $("progress-fill").style.background = s.color;
  $("progress-fill").style.width      = pct + "%";

  $("step-list").innerHTML = s.steps.map((step, i) => {
    const key    = `${activeIndex}-${i}`;
    const isDone = !!completedSteps[key];
    return `
      <li
        class="step-item ${isDone ? "done" : ""}"
        onclick="toggleStep(${i})"
      >
        <div
          class="checkbox"
          style="border-color:${isDone ? s.color : "#30363d"};
                 background:${isDone ? s.color : "transparent"};"
        >
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
            <path d="M1.5 5l2.5 2.5 4.5-4.5"
              stroke="#0d1117" stroke-width="1.5"
              stroke-linecap="round"/>
          </svg>
        </div>
        <div class="step-body">
          <div class="step-title">${step.title}</div>
          <code class="step-cmd" style="color:${s.color}">${escapeHtml(step.cmd)}</code>
          <div class="step-desc">${step.desc}</div>
        </div>
      </li>
    `;
  }).join("");
}

// ── Render YAML ──
function renderYaml() {
  const s = strategies[activeIndex];
  $("yaml-title").style.color = s.color;

  const html = s.yaml
    .split("\n")
    .map(line => colorLine(escapeHtml(line)))
    .join("\n");

  $("yaml-output").innerHTML = html;
}

// ── Actions ──
function selectTab(i) {
  activeIndex = i;
  renderTabs();
  renderChecklist();
  renderYaml();
}

function toggleStep(i) {
  const key = `${activeIndex}-${i}`;
  completedSteps[key] = !completedSteps[key];
  renderChecklist();
}

function copyYaml() {
  const text = strategies[activeIndex].yaml;
  navigator.clipboard.writeText(text).then(() => {
    const btn = $("copy-btn");
    const color = strategies[activeIndex].color;
    btn.textContent = "✓ Copied!";
    btn.style.background = color;
    btn.classList.add("copied");
    setTimeout(() => {
      btn.textContent = "Copy";
      btn.style.background = "#21262d";
      btn.classList.remove("copied");
    }, 2000);
  });
}

function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// ── Init ──
renderTabs();
renderChecklist();
renderYaml();
