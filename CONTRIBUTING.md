# Contributing

Thanks for helping people find good open source Mac apps. You can suggest an app in two ways:

- **Open an issue.** Use the [Suggest an app](../../issues/new?template=suggest-app.yml) form and we'll add it for you.
- **Send a pull request.** Follow the steps below.

## What we accept

An app needs to:

- Run on macOS as an app people can download and open. Command-line tools need a graphical part too.
- Have its full source code in a public repository. Repos that only hold releases or docs don't count.
- Use an [OSI-approved](https://opensource.org/licenses) or public domain license, with a license in the repo. Apps with source-available licenses such as FSL or PolyForm go in their own section.
- Work on a current version of macOS and not be archived.
- Do what its description says.

Small and new projects are welcome. You can submit your own app.

## Add an app

1. Add an entry to `data/apps.json`:

   ```json
   {
     "slug": "maccy",
     "name": "Maccy",
     "description": "Search your clipboard history with a keystroke, in a lightweight app that stays out of the way.",
     "category": "clipboard",
     "repo": "p0deje/Maccy",
     "website": "https://maccy.app",
     "license": "MIT",
     "builtWith": "SwiftUI",
     "minMacOS": "14",
     "homebrew": "maccy",
     "pricing": "Free",
     "alternativeTo": ["Paste"],
     "stars": 0,
     "latestRelease": null,
     "icon": "assets/icons/maccy.png"
   }
   ```

   - `category` is an `id` from `data/categories.json`. If nothing fits, suggest a new category in the pull request.
   - `slug` matches the app's page on [macnative.io](https://macnative.io/open-source), which the **Details** link uses. If the app isn't there yet, [submit it](https://macnative.io/submit) too, or say so in the pull request and we'll sort it out.
   - Use `null` for `website`, `minMacOS` or `homebrew` if they don't apply.
   - Leave `stars` at `0` and `latestRelease` as `null`. They fill in automatically.

2. Add a square 128 × 128 PNG icon to `assets/icons/`.
3. Generate the README. You need Node.js 20 or later, and there is nothing to install:

   ```sh
   node scripts/build.mjs
   ```

4. Open a pull request with one app in it.

Don't edit `README.md` by hand, because the script overwrites it.

## Writing the description

- Start with a verb and say what the app helps someone do.
- Keep it to one sentence of 130 characters or fewer, ending with a period.
- Skip words like "best", "powerful" and "beautiful", and skip "free" and "open source", since that's true of everything here.

## Fix or remove an app

Open an issue or a pull request if an app is abandoned, changed its license, or has a broken link.
