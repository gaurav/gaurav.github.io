# Notes for coding agents

Read [README.md](README.md) first: it describes the data model, the IRI scheme
and the commands.

- `data/*.ttl` is the source of truth. Don't put facts about Gaurav in
  templates or components; add them to the graph and read them through
  `src/lib/model.ts`.
- Don't invent data. A date, co-author, account name or identifier that isn't
  in a source you have read is left out and reported, not guessed.
- Never add a home address or phone number, or other people's contact details,
  to the data: the whole graph is published.
- After changing the data run `npm run check:data`; after changing code run
  `npm run check` and `npm test`. `npm run dev` must be restarted to pick up
  data changes.
- To look at a page, run `npm run build && npm run screenshots -- /cv/` and
  read the images it writes to `screenshots/`.
- Astro's preview server puts itself in the background when it detects a coding
  agent (the `AI_AGENT` environment variable). Start it with `--ignore-lock`
  to keep it in the foreground, as `playwright.config.ts` does, or stop a
  background one with `npx astro preview stop`.
- Whitespace between a tag and a `{expression}` on the next line is dropped by
  Astro. Write `{' '}` where a space must survive.
- `scratch/` is ignored by git and holds private working files. Nothing in it
  may be copied into the repository wholesale.
