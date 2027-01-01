// Refreshes stars, latest release and repo name for every app from GitHub.
//   GITHUB_TOKEN=... node scripts/update.mjs && node scripts/build.mjs
// Anything a person should look at (missing, archived, license changed) is
// printed as a warning. Entries are never removed automatically.
import { readFileSync, writeFileSync } from "node:fs";

const token = process.env.GITHUB_TOKEN;
if (!token) throw new Error("Set GITHUB_TOKEN");
const file = new URL("../data/apps.json", import.meta.url);
const data = JSON.parse(readFileSync(file, "utf8"));
const warn = (message) => console.log(process.env.GITHUB_ACTIONS ? `::warning::${message}` : `! ${message}`);

const BATCH = 25;
let refreshed = 0;
for (let start = 0; start < data.apps.length; start += BATCH) {
  const batch = data.apps.slice(start, start + BATCH);
  const query = `query {${batch.map((app, i) => {
    const [owner, name] = app.repo.split("/");
    return `a${i}: repository(owner: ${JSON.stringify(owner)}, name: ${JSON.stringify(name)}) {
      nameWithOwner stargazerCount isArchived licenseInfo { spdxId } latestRelease { tagName publishedAt } }`;
  }).join("\n")}}`;
  const response = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "User-Agent": "awesome-open-source-mac-apps" },
    body: JSON.stringify({ query }),
  });
  if (!response.ok) throw new Error(`GitHub API: ${response.status} ${await response.text()}`);
  const { data: repos, errors } = await response.json();
  // A missing repo is reported as an error next to the data for the others.
  if (!repos) throw new Error(`GitHub API: ${JSON.stringify(errors)}`);

  batch.forEach((app, i) => {
    const repo = repos[`a${i}`];
    if (!repo) return warn(`${app.name}: ${app.repo} was not found`);
    if (repo.isArchived) warn(`${app.name}: ${app.repo} is archived`);
    const license = repo.licenseInfo?.spdxId;
    if (license && license !== "NOASSERTION" && license !== app.license) {
      warn(`${app.name}: license is ${license} on GitHub but ${app.license} here`);
    }
    app.repo = repo.nameWithOwner;
    app.stars = repo.stargazerCount;
    if (repo.latestRelease) {
      app.latestRelease = { tag: repo.latestRelease.tagName, date: repo.latestRelease.publishedAt.slice(0, 10) };
    }
    refreshed++;
  });
}
if (!refreshed) throw new Error("No repositories were refreshed");
data.updated = new Date().toISOString().slice(0, 10);
writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
console.log(`Refreshed ${refreshed} of ${data.apps.length} apps.`);
