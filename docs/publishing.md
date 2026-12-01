# Publishing the prototype (Git + GitHub Pages)

This documents how the repository was pushed to GitHub and how the Cluster Playground mockup is hosted as a static site.

- Repository: https://github.com/BChoudhury-ms/docdbext-parity-portal-prototype
- Live site: https://bchoudhury-ms.github.io/docdbext-parity-portal-prototype/

## 1. Prerequisites

- Git and the GitHub CLI (`gh`) installed.
- Authenticated `gh` account. Check with `gh auth status`.

## 2. Initial attempt with an Enterprise Managed account

The first push used the `bchoudhury_microsoft` account:

```powershell
git add -A
git commit -m "Add remaining files"
gh repo create docdbext-parity-portal-prototype --private --source . --remote origin --push
```

This worked, but could not be published:

- Making the repo public failed: *"Public repositories are not permitted for Enterprise Managed Organizations."*
- Enabling Pages failed: *"Your current plan does not support GitHub Pages for this repository."*

Enterprise Managed User accounts cannot own public repos, and Pages is unavailable on their private repos on this plan.

## 3. Switching to a personal account

Log in to the second account (interactive device flow):

```powershell
gh auth login --hostname github.com --git-protocol https --web --skip-ssh-key
```

1. Open https://github.com/login/device.
2. Sign in as `BChoudhury-ms`.
3. Enter the one-time code shown in the terminal and authorize.

`gh auth status` then lists both accounts; the newly logged-in one becomes active.

## 4. Create the public repo and push

Keep the old remote for reference and point `origin` at the new repo:

```powershell
git remote rename origin old-origin
gh repo create BChoudhury-ms/docdbext-parity-portal-prototype --public --source . --remote origin --push
```

This creates the repo, adds the `origin` remote and pushes `main` with full history. The old remote can be removed with `git remote remove old-origin`.

## 5. Static site entry point

The mockup is plain HTML/CSS/JS using only relative paths, with the Monaco editor bundled under `features/cluster-playground/vendor/`, so no build step is needed. Two files were added at the repo root:

- `index.html` – redirects (meta refresh) to `features/cluster-playground/mockup.html`.
- `.nojekyll` – empty file that stops GitHub Pages from running Jekyll, which could skip files and folders.

## 6. Enable GitHub Pages

Deploy from the `main` branch root:

```powershell
gh api -X POST repos/BChoudhury-ms/docdbext-parity-portal-prototype/pages `
  -f "source[branch]=main" -f "source[path]=/"
```

The same can be done in the UI under **Settings → Pages → Build and deployment → Deploy from a branch → main / (root)**.

## 7. Verify

```powershell
gh api repos/BChoudhury-ms/docdbext-parity-portal-prototype/pages/builds/latest --jq .status   # expect: built
curl.exe -s -o NUL -w "%{http_code}" https://bchoudhury-ms.github.io/docdbext-parity-portal-prototype/features/cluster-playground/mockup.html   # expect: 200
```

## 8. Updating the site

Pages rebuilds on every push to `main`:

```powershell
git add -A
git commit -m "Update prototype"
git push
```

Changes appear within about a minute.
