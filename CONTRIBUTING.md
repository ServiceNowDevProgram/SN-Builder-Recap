# Contributing

Thanks for looking. Builder Recap is a side project, so the rules are short and replies may take a while.

## Issues are open, pull requests are not

Anyone can open an issue. Pull requests are limited to collaborators. This keeps the code, and especially the privacy rules, in the hands of people who can review every line of it.

That does not mean your input is unwelcome. A good issue is the most useful contribution you can make:

- **Bug:** something broke, looks wrong, or counted wrong. Use the bug report form.
- **Idea:** a genre, a place family, a card, a copy tweak, a stat. Use the idea form.

If you want to work on something, say so in an issue first. If it fits, you may be invited as a collaborator.

## Keep identifying data out of issues

The project promise is that nothing identifying leaves your instance. Please hold issues to the same standard:

- No instance names or URLs. Write `<your-instance>`.
- No user names, emails, sys_ids, record names, custom table names, scope names or app names, other than Builder Recap's own.
- Never paste your twin token. If you did, delete your data in the app and open a fresh issue.
- Share counts, timings and error messages. Trim anything that points at you or your employer.

Screenshots of the story or the cards are fine. Check them for names first.

## Security and privacy problems

Do not open a public issue for a vulnerability or for a way to identify someone from the payload or the Worker. Use the private report form: <https://github.com/ServiceNowDevProgram/SN-Builder-Recap/security/advisories/new>.

## For collaborators

- Read `CLAUDE.md` and `docs/CONTRACT.md` first. The contract in `contract/` is the single source of truth for both halves.
- Do not hand-edit `instance-app/src/contract/`. Run `npm run sync-contract`.
- Server-side scripts target ES2021. Use descriptive variable names.
- No `syslog`, no unbounded queries, no extra custom tables, no new fields in the payload without a contract change and a README update.
- No em dashes in code, copy, docs or commit messages.
- Run every test suite before you open a PR:

  ```
  cd contract && npm test
  cd worker && npm test
  cd instance-app && npm test
  ```
- Never commit credentials, instance URLs, personal names or emails, or raw query output.

## License

Contributions are under the MIT license, see `LICENSE`. The robot character is not MIT, see `NOTICE.md`.
