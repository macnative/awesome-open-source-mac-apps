// Validates data/*.json and generates README.md from it. No dependencies.
//   node scripts/build.mjs           write README.md
//   node scripts/build.mjs --check   fail if the data is invalid or README.md is out of date
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");
const { updated, apps } = JSON.parse(read("data/apps.json"));
const categories = JSON.parse(read("data/categories.json"));

const SITE = "https://macnative.io";
// Paid apps that have a comparison page on MacNative.
const COMPARISONS = {
  Bartender: "bartender", CleanMyMac: "cleanmymac", Fantastical: "fantastical", Loom: "loom",
  Paste: "paste", Raycast: "raycast", Typora: "typora", "Wispr Flow": "wispr-flow",
};
// SPDX ids of licenses approved by the OSI or FSF. Extend when a new one shows up.
const OPEN_LICENSES = new Set([
  "0BSD", "AGPL-3.0", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "CC0-1.0", "EPL-2.0", "EUPL-1.2",
  "GPL-2.0", "GPL-3.0", "ISC", "LGPL-2.1", "LGPL-3.0", "MIT", "MPL-2.0", "Unlicense", "Zlib",
]);

// ---- validation ----------------------------------------------------------------
const errors = [];
const seen = new Set();
for (const app of apps) {
  const fail = (message) => errors.push(`${app.slug ?? app.name ?? "?"}: ${message}`);
  for (const key of ["slug", "name", "description", "category", "repo", "license", "builtWith", "icon", "pricing"]) {
    if (!app[key]) fail(`"${key}" is missing`);
  }
  for (const key of [app.slug, app.repo?.toLowerCase()]) {
    if (seen.has(key)) fail(`duplicate entry (${key})`);
    seen.add(key);
  }
  if (!/^[\w.-]+\/[\w.-]+$/.test(app.repo ?? "")) fail(`"repo" must look like owner/name`);
  if (!categories.some((c) => c.id === app.category)) fail(`unknown category "${app.category}"`);
  if (app.category !== "source" && !OPEN_LICENSES.has(app.license)) fail(`"${app.license}" is not a known open source license`);
  if (app.icon && !existsSync(new URL(app.icon, root))) fail(`icon not found: ${app.icon}`);
  if (app.website && !/^https?:\/\//.test(app.website)) fail(`"website" must be a full URL`);
  if (!/\.$/.test(app.description ?? "")) fail("description must end with a period");
  if ((app.description ?? "").length > 130) fail("description must be 130 characters or fewer");
  if (/[|<>\n]/.test(`${app.name}${app.description}`)) fail("name and description can't contain |, < or >");
}
for (const c of categories) {
  if (!apps.some((a) => a.category === c.id)) errors.push(`category "${c.id}" has no apps`);
}
if (errors.length) {
  console.error(`Invalid data:\n- ${errors.join("\n- ")}`);
  process.exit(1);
}

// ---- helpers -------------------------------------------------------------------
const byStars = (a, b) => b.stars - a.stars || a.name.localeCompare(b.name);
const stars = (n) => (n >= 10000 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));
const anchor = (c) => `#${c.name.toLowerCase().replace(/[^\w\s-]/g, "").replace(/\s/g, "-")}`;
const repoUrl = (app) => `https://github.com/${app.repo}`;
const link = (app) => `[${app.name}](${repoUrl(app)})`;
const month = (date) => new Date(date).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
const open = apps.filter((a) => a.category !== "source");
const inCategory = (c) => apps.filter((a) => a.category === c.id).sort(byStars);

function row(app) {
  const facts = [
    app.builtWith,
    app.minMacOS && `macOS ${app.minMacOS}+`,
    app.license,
    app.pricing !== "Free" && app.pricing,
    app.latestRelease && `Released ${month(app.latestRelease.date)}`,
  ].filter(Boolean).join(" · ");
  const links = [
    app.website && `[Website](${app.website})`,
    `[Download](${app.latestRelease || !app.website ? `${repoUrl(app)}/releases` : app.website})`,
    `[Details](${SITE}/apps/${app.slug})`,
  ].filter(Boolean).join(" · ");
  const brew = app.homebrew ? `<br>\`brew install --cask ${app.homebrew}\`` : "";
  return `| <img src="${app.icon}" width="44" height="44" alt="${app.name} icon"> | **${link(app)}**<br>${app.description}<br><sub>${facts}</sub><br><sub>${links}</sub>${brew} | ⭐&nbsp;${stars(app.stars)} |`;
}

const section = (c) => `## ${c.name}

${c.intro}

| &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; | App | Stars |
| :-: | :-- | --: |
${inCategory(c).map(row).join("\n")}

<div align="right"><a href="#contents">↑ Back to contents</a></div>
`;

// Paid app -> open source options, most starred first.
const alternatives = new Map();
for (const app of [...open].sort(byStars)) {
  for (const paid of app.alternativeTo) alternatives.set(paid, [...(alternatives.get(paid) ?? []), app]);
}
const alternativeRows = [...alternatives].sort(([a], [b]) => a.localeCompare(b)).map(([paid, options]) => {
  const compare = COMPARISONS[paid] ? `[Compare](${SITE}/alternatives/${COMPARISONS[paid]})` : "";
  return `| ${paid} | ${options.map((a) => `**${link(a)}**`).join(", ")} | ${compare} |`;
});

// Contents: a nested list, one item per group with its categories below it.
const GROUP_ICONS = {
  "Everyday Tools": "☀️", "Desktop & Input": "🖱️", "Files & System": "💾", "Photo & Video": "📷",
  Audio: "🎧", Development: "🧑‍💻", AI: "🧠",
};
const contents = [...new Set(categories.map((c) => c.group))].map((group) => {
  const links = categories.filter((c) => c.group === group)
    .map((c) => `${c.emoji} [${c.name}](${anchor(c)}) (${inCategory(c).length})`);
  // A group without an icon is listed flat, without a parent item.
  if (!GROUP_ICONS[group]) return links.map((l) => `- ${l}`).join("\n");
  return `- ${GROUP_ICONS[group]} **${group}**\n${links.map((l) => `  - ${l}`).join("\n")}`;
});

const top = [...open].sort(byStars).slice(0, 10);
const brewCount = open.filter((a) => a.homebrew).length;

// ---- README --------------------------------------------------------------------
const readme = `<!-- Generated by scripts/build.mjs. Edit data/apps.json instead, then run: node scripts/build.mjs -->

<a href="${SITE}/open-source">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/banner-dark.png">
    <img src="assets/banner-light.png" width="100%" alt="Awesome Open Source Mac Apps, curated by MacNative">
  </picture>
</a>

# Awesome Open Source Mac Apps [![Awesome](https://awesome.re/badge.svg)](https://awesome.re)

A curated list of **${open.length} open source Mac apps** you can install today, from menu bar utilities and clipboard managers to code editors and video players. Every app has public source code and a license we checked. Star counts and releases refresh weekly.

**[Find a free alternative](#free-alternatives-to-paid-mac-apps)** · **[Most starred](#most-starred)** · **[Browse by category](#contents)** · **[Add an app](CONTRIBUTING.md)**

## Contents

- 💸 [Free Alternatives to Paid Mac Apps](#free-alternatives-to-paid-mac-apps)
- ⭐ [Most Starred](#most-starred)
${contents.join("\n")}
- ❓ [FAQ](#faq)
- 🤝 [Contributing](#contributing)

## Free Alternatives to Paid Mac Apps

Looking to replace an app you pay for? Start here. These cover similar jobs, though features won't match one for one.

| Instead of | Try | More options |
| :-- | :-- | :-- |
${alternativeRows.join("\n")}

## Most Starred

The ten open source Mac apps on this list with the most GitHub stars.

| # | App | What it does | Stars |
| :-: | :-- | :-- | --: |
${top.map((a, i) => `| ${i + 1} | **${link(a)}** | ${a.description} | ⭐&nbsp;${stars(a.stars)} |`).join("\n")}

${categories.map(section).join("\n")}
## FAQ

### How do I install these apps?

Use **Download** to get the latest release from the developer. ${brewCount} of the apps are also in [Homebrew](https://brew.sh), so you can install them with the command shown under the app. For example:

\`\`\`sh
brew install --cask maccy
\`\`\`

### Are open source Mac apps safe?

Public code lets anyone inspect an app, but it isn't a guarantee. Download from the project's own links, check that it is still maintained, and be careful with permissions such as Accessibility and Full Disk Access. We don't audit the code of listed apps.

### Why does macOS say an app can't be opened?

Some independent developers don't pay for Apple's notarization, so macOS blocks the first launch. If you trust the source, open **System Settings → Privacy & Security** and choose **Open Anyway**. See [Apple's guide](https://support.apple.com/en-us/102445).

### Are all of these apps free?

The source code is open for every app in the main list. A few also sell a paid plan or extra features, and those are labeled.

### How are apps ordered?

By GitHub stars within each category. Nobody can pay for a place or a higher position on this list.

## Contributing

Know an app that belongs here, or spotted a mistake? [Open an issue](../../issues/new/choose) or send a pull request. The [contributing guide](CONTRIBUTING.md) has the requirements and a template to copy.

The list is generated from [\`data/apps.json\`](data/apps.json), which you can also use in your own projects.

## About

Made by [MacNative](${SITE}), a curated directory of Mac apps. See screenshots and full details for these apps in the [open source collection](${SITE}/open-source), or get new apps by email with the [newsletter](${SITE}/newsletter).

If this list helped you find something good, a ⭐ helps others find it too.

## License

The list and its data are available under [CC BY 4.0](LICENSE). App names and icons belong to their owners.

<sub>Last refreshed ${new Date(updated).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })}.</sub>
`;

if (process.argv.includes("--check")) {
  if (!existsSync(new URL("README.md", root)) || read("README.md") !== readme) {
    console.error("README.md is out of date. Run: node scripts/build.mjs");
    process.exit(1);
  }
  console.log(`OK: ${apps.length} apps, README.md is up to date.`);
} else {
  writeFileSync(new URL("README.md", root), readme);
  console.log(`Wrote README.md with ${open.length} open source and ${apps.length - open.length} source-available apps.`);
}
