# Contributing to 0xUI

Thanks for wanting to make 0xUI better. It's a small, one-person project, so the process is light. Please read
the [Code of Conduct](.github/CODE_OF_CONDUCT.md) and the notes below before you open something.

- [Is it a 0xUI problem?](#which-project)
- [Reporting a bug](#bugs)
- [Asking for a feature](#features)
- [Pull requests](#pull-requests)
- [Working on the code](#code)
- [Translations](#translations)

## <a name="which-project"></a> Is it a 0xUI problem?

0xUI is a fork of [Mainsail](https://github.com/mainsail-crew/mainsail) with a new interface. Before reporting:

- If the same thing happens in Mainsail too, it's most likely a Mainsail, Moonraker or Klipper issue. Report it to
  that project (and feel free to mention it here as well, since 0xUI may want the fix).
- Problems with printing, macros or your printer config belong to [Klipper](https://www.klipper3d.org/) and its
  [Discourse](https://klipper.discourse.group/).
- Please don't report 0xUI problems to the Mainsail team. They don't maintain 0xUI.

## <a name="bugs"></a> Reporting a bug

Search the [issues](https://github.com/infrarotlaser/0xui/issues) first. If nothing matches,
[open a bug report](https://github.com/infrarotlaser/0xui/issues/new?template=bug_report.yml) with:

- the 0xUI version (the `?` tooltip at the bottom of the navigation shows it)
- the browser and device, and the screen size if it's a layout issue
- steps to reproduce, and what you expected instead
- a screenshot or screen recording for anything visual

Reports from people who use AFC, MMU (Happy Hare), Spoolman or several webcams are especially welcome, since those
can't be tested here on real hardware.

## <a name="features"></a> Asking for a feature

[Open a feature request](https://github.com/infrarotlaser/0xui/issues/new?template=feature_request.yml) and describe
the problem it solves. 0xUI aims to keep exactly Mainsail's functionality with a better interface, so requests that
change how something looks or feels fit best. New printer features are usually better requested in Mainsail, and
0xUI can pick them up from there.

## <a name="pull-requests"></a> Pull requests

1. For anything bigger than a small fix, open an issue first so we can agree on the approach.
2. Target the `main` branch. Keep one fix or feature per pull request.
3. Run the checks before you push:

   ```sh
   npm run lint
   npm run format:check
   npx tsc --noEmit
   npm run test:unit
   ```

4. For visual changes, add before/after screenshots at phone and desktop width.
5. If you fix a Mainsail bug along the way, add a row to [docs/redesign/FIXES.md](docs/redesign/FIXES.md) saying
   what it did before, what it does now, and why.
6. Sign off your commits (`git commit -s`). That certifies the
   [Developer Certificate of Origin](.github/DEVELOPER_CERTIFICATE_OF_ORIGIN.md): you wrote the change, or have
   the right to submit it under the GPLv3.

Commit messages don't need a special format. Write a short summary line in plain words, then a body if the change
needs explaining.

## <a name="code"></a> Working on the code

See [Development](README.md#development) in the README to run the dev server against the mock printer. Please don't
develop against a real printer: the mock logs every command the interface sends, so you can check a change sends
exactly what Mainsail sends. Hardware you don't own (AFC, MMU, Spoolman and more) can be switched on in the mock
with flags; [its add-ons](tools/mock-moonraker/addons/README.md) list them and show how to add one.

- Components are Vue 2.7 class components (`vue-property-decorator`) in TypeScript. [AGENTS.md](AGENTS.md) and
  [agent_docs/](agent_docs/) describe the conventions (written for Mainsail, they still apply).
- Build interface pieces from the kit in `src/components/ss` (panel, menu, popover, dialog, fields, slider, …)
  instead of Vuetify components, and use the design tokens in `src/assets/styles/stageshow/tokens.css` instead of
  literal colors, sizes and timings.
- Use the motion tokens (`--ss-d-*` / `--ss-e-*`) for anything that moves, and make sure the interface still works
  with Settings > UI-Settings > Animations set to Reduced.
- Icons come from [Lucide](https://lucide.dev/).
- Interface text goes through `$t()`. New strings go into `src/locales/en.json` (keys sorted). Other languages can
  follow in a later pull request; `npm run i18n:check` shows which are missing.

## <a name="translations"></a> Translations

Most strings are still Mainsail's and translated by the Mainsail community. Strings added by 0xUI live under the
`Ss` key in `src/locales/en.json` and are translated into every language Mainsail ships with. Better wording from
native speakers is very welcome: edit the `Ss` section of your language's file, run `npm run i18n:check` (it checks
that every string is there with the same placeholders and plural forms) and open a pull request (a sign-off isn't
required for translations).
