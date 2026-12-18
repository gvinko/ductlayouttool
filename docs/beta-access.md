# Invitation-only beta: how it is kept private

Two locks, each enough alone.

1. **Cloudflare Access** asks for an approved email address and sends a one-time code.
2. **`functions/_middleware.js`** runs before every file on every address of the project and checks the signed proof from Access. No proof, wrong application, expired, or not set up: the answer is 403. So a forgotten preview or branch address shows nothing.

## Set up (Cloudflare dashboard, about 20 minutes)

1. Workers & Pages > Create > Pages > Connect to Git > `gvinko/ductlayouttool`. Name it `ductplanner-beta`.
   Production branch `claude/commercial-release`. Build command `npm run build`. Output `dist`. Variable `NODE_VERSION` = `22`.
   Leave the live project alone. Until step 4 is done the new one refuses everybody.
2. In `ductplanner-beta`: Settings > General > **Enable access policy**. That covers the preview addresses.
   Then Manage > Configure > delete the `*` in Subdomain > Save. That moves it to the main address.
   Go back and press **Enable access policy** again, so there are two applications: main and previews.
3. Zero Trust > Settings > Authentication: turn on **One-time PIN**. In both applications use one policy: Action Allow, Include > Emails > the approved addresses. Never "Everyone" or "Emails ending in". Session length 24 hours.
4. Copy the Application Audience (AUD) tag from each application. In `ductplanner-beta` > Settings > Variables, for **Production and Preview**:
   - `ACCESS_TEAM_DOMAIN` = `https://<team>.cloudflareaccess.com`
   - `ACCESS_AUD` = `<main tag>,<preview tag>`
5. Settings > Runtime > **Fail open / closed** > choose **Fail closed**. With "open", files are served unchecked once the free daily allowance (100,000 requests) is used up.
6. Deployments > Retry deployment, so the variables take effect.

`ACCESS_AUD` must be in that order: main tag first, preview tag second. The gate checks each address against one tag only: addresses ending `.ductplanner-beta.pages.dev` (previews and branch aliases) against the preview tag, every other address against the main tag. So the project must be named exactly `ductplanner-beta`, or every preview refuses everyone.

A custom domain counts as a main address: add it to the **main** Access application's domains, not to an application of its own. A third tag in `ACCESS_AUD` is ignored.

## Prove it before inviting anyone

Open each of these in a private window. Every one must show the sign-in page or "This beta is invitation only":
the main address; the main address plus `/index.html`, `/sw.js` and `/version.json`; the `claude-commercial-release.` branch address; and a numbered preview address from the Deployments list.
Then sign in with an approved address (works) and one that is not approved (no code arrives).

## Take access away

Remove the address from the policy, then Zero Trust > My Team > Users > the person > **Revoke**. Their next online visit is refused.
What it cannot do: wipe a copy already saved on their device. The app works without signal, so someone who stays offline keeps the version they have and their own drawings. The beta terms should say so.

## Public release later

Set `BETA_ACCESS=public`. Nothing else turns the gate off.

## Repeatable signed-out audit (read-only)

In the Pages dashboard, record the current production commit and copy **every** numbered deployment URL from the deployment inventory (including older deployments). Add the main address and known branch aliases. From a clean checkout, run the anonymous check with Node 22:

```sh
node tools/check-beta-access.mjs https://YOUR-TEAM.cloudflareaccess.com \
  https://ductplanner-beta.pages.dev \
  https://YOUR-DEPLOYMENT.ductplanner-beta.pages.dev \
  https://claude-commercial-release.ductplanner-beta.pages.dev \
  --asset=/assets/ACTUAL-BUNDLE.js
```

Replace the placeholders with the real values and include all inventory addresses; add additional `--asset=` arguments for bundle paths from the approved deployment's manifest. The tool probes the start page, index, version, worker, manifest, icon and licence notice on every supplied address. All requests are anonymous, redirects are not followed, and neither response bodies nor redirect tokens are written to the report. An exact redirect to the expected Access login or the app's explicit no-store invitation-only refusal passes. A successful anonymous response fails; other redirects, missing pages, timeouts and generic errors are inconclusive and also return a non-zero exit code. Save the JSON report privately with the deployment inventory and rerun after a release.

This does not replace signed-in approval, expired/revoked session checks, the exact deployed asset manifest, or physical device tests. A bundle name from GitHub's CI build may differ from the Cloudflare build, so label that as a sample rather than proof of the exact deployed asset. Do not change Access policies just to make the check pass.
