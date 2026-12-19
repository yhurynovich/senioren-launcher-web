# Senioren Launcher website

The bilingual (English / French) website for [Senioren Launcher](https://github.com/yhurynovich/senioren-launcher-ru) and [Senioren Launcher Nanny](https://github.com/yhurynovich/senioren-launcher-nanny), aimed at families and organizations in Canada and the United States.

Senioren Launcher was created by Amine ([cma58](https://github.com/cma58)); see the About page.

## How it works

A static site with no dependencies, no cookies and no third-party scripts.

```
src/config.json        site address, donation links, contact email, form links
src/layout.html        page frame: header, navigation, footer
src/strings/en.json    shared English text (navigation, footer, disclaimer)
src/strings/fr.json    the same in French
src/pages/en/*.html    English pages (front matter: id, slug, title, description)
src/pages/fr/*.html    French pages: same ids, French slugs
src/assets/            stylesheet and icon
build.mjs              builds everything into dist/
serve.mjs              local preview of dist/
```

Every page must exist in both languages: the build fails otherwise, and also when a template names a value or page that doesn't exist.

```bash
node build.mjs          # Node 18 or newer
node serve.mjs          # preview at http://localhost:8080/
```

## Publishing

`.github/workflows/pages.yml` builds and publishes the site to GitHub Pages on every push to `main`. One-time setup: in the repository on GitHub, open **Settings → Pages** and set **Source** to **GitHub Actions**.

### Custom domain

The site lives at **https://seniorenlauncher.hitechmaster.net**, set as `customDomain` in `src/config.json` (the build writes the `CNAME` file and uses the domain in all links). It needs one DNS record in the `hitechmaster.net` zone:

| Type | Host | Value |
|---|---|---|
| `CNAME` | `seniorenlauncher` | `yhurynovich.github.io` |

Then in **Settings → Pages**, check that the custom domain shows as verified and tick **Enforce HTTPS** once the certificate is ready.

To move to another domain, change `customDomain` and the DNS record. Leave `customDomain` empty to serve from `siteUrl` (the github.io address) instead.

## Things to fill in

| In `src/config.json` | What it does when empty |
|---|---|
| `contactEmail` | The contact page sends visitors to GitHub issues instead |
| `forms.setupHelp`, `forms.organizations` | "Ask for setup help" and "Contact us about a pilot" lead to the contact page |

Contact links lead to the contact page, not to a `mailto:` link, because many visitors have no email app: the page shows the address with a copy button, and links that open a new message in Gmail, Outlook.com or Yahoo Mail.
| `links.openCollective` | The "Give monthly" card says it's coming soon |
| `links.githubSponsors` | The GitHub Sponsors link is hidden |

## Editing text

Change the English and French versions together. Keep the "not a medical device" wording on every page that describes SOS, fall detection or reminders. French should be reviewed by a native Québécois speaker before a public launch.
