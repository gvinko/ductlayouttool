# DuctPlanner private beta: tester guide

Thanks for testing DuctPlanner. It is a drawing tool for ducted air conditioning layouts. This beta is for finding problems before release, so please report anything that looks wrong, however small.

## Before you start

- You get in with the email address you were invited with. Cloudflare sends a one-time code to that address. Nobody else can open the site.
- Your drawings are kept **in this browser on this computer only**. Nothing is uploaded. Clearing the browser's site data deletes them.
- Use **Backup → Back up now (zip)** at the end of each session, and keep the zip. A backup can be restored on another computer with **Backup → Restore from backup…**.
- Do not use it as the only record of a real job. Check sizes, quantities and pipe sizes against the manufacturer's manual before you quote or order. A pipe size marked "Not checked against the maker's manual" must be confirmed by you.
- Fitting bodies are drawn to show the layout, not to fabricate from. Only spigot sizes are taken from suppliers.

## What to try (about 30 minutes)

1. Start a new job. Load a builder's floor plan (PDF or photo) and set the scale from one dimension you know. Measure another dimension to check it.
2. Draw the rooms and run **Auto Layout**. Look at where it puts outlets and the unit it suggests.
3. Move, rotate and flip a few fittings. Change a duct size. Add a second level if the house has one.
4. Open **Checks** and **List**. Read the parts list against the drawing.
5. Print at 1:100 on A3 (in the print window choose A3 and Actual size / 100%). Measure a wall with a scale rule.
6. Export the DXF and open it in your CAD program, if you use one.
7. Make a backup, then restore it in another browser or on another computer.

## Reporting a problem

Send each problem by email to: **____________________** (Gerad to fill in before inviting testers)

Put in the email:

- **What you did**, step by step, and **what you expected**.
- **What happened instead**. A screenshot or phone photo of the screen helps most.
- **Device and browser** (for example: iPad, Safari; Windows laptop, Chrome).
- **Version**: open `/version.json` on the beta address and copy the commit shown.
- If the drawing matters, attach a **backup zip**. Only send a backup made from a test job: it contains the customer name, address and plans for every job in that browser.

Mark it **Stops me** if you could not carry on, **Wrong number** if a size, quantity or price is wrong, or **Annoying** for anything else.

## What happens next

Each report is read, reproduced and answered. Fixes go out as a new version; the commit in `/version.json` changes when they do. Your access can be removed at any time, and you can ask for it to be removed.
