# Gaurav Vaidya's homepage

The source of <https://www.ggvaidya.com/>. The site does two things:

1. The front page links to the places Gaurav is found online.
2. The CV is hypertext: a short version that prints on a few pages, with fuller
   versions and views by project, place and topic one click away.

Everything on the site is generated from one RDF knowledge graph, hand-written
in Turtle in [`data/`](data/). The same graph is published as Turtle, JSON-LD
and Markdown so that RDF tools and language models can read it as easily as
people can.

## Setup

Needs Node 22.23 or later.

```sh
npm install
npx playwright install chromium firefox   # only needed for the tests and screenshots
npm run dev                               # http://localhost:4321/
```

| Command | What it does |
|---|---|
| `npm run dev` | Serves the site locally, rebuilding as files change. Restart it after editing `data/*.ttl`: the graph is loaded once. |
| `npm run check:data` | Parses `data/*.ttl` and validates it against the SHACL shapes in `data/shapes.ttl`. |
| `npm run check` | Type-checks the code. |
| `npm run build` | Builds the site into `dist/`. |
| `npm test` | Builds the site and runs the Playwright tests in Chromium and Firefox, at desktop and phone sizes. |
| `npm run screenshots` | After a build, writes full-page screenshots of the main pages in both browsers, and the CV as a print PDF, to `screenshots/`. |
| `node scripts/doi-to-turtle.mjs <doi>` | Prints a Turtle draft of a publication from its publisher's metadata. |

## The data

| File | Holds |
|---|---|
| `data/person.ttl` | The person, the roles they hold, and their profile pages on other sites |
| `data/roles.ttl` | Jobs, degrees and other positions |
| `data/organizations.ttl`, `data/places.ttl` | Where those roles were |
| `data/projects.ttl` | Projects, each linked to its roles and its outputs |
| `data/publications.ttl` | Publications, talks and posters |
| `data/works.ttl` | Software, web pages and documents |
| `data/topics.ttl` | Technologies and subjects that works are tagged with |
| `data/vocab.ttl` | The few terms the site defines itself |
| `data/shapes.ttl` | SHACL shapes: what the pages rely on. Not published. |

The vocabulary is [schema.org](https://schema.org/) wherever it has a term. The
site's own terms (`ggv:`, defined in `data/vocab.ttl`) are:

- `ggv:cvPriority`: how much detail a CV must show before an item appears.
  1 = always (the short CV), 2 = the standard CV, 3 = the full CV only.
- `ggv:role`: links a project to the role or roles it was carried out under.
- `ggv:output`: links a project or role to something it produced.
- `ggv:linkGroup`, `ggv:linkOrder`: where a profile page appears on the front page.

### IRIs

A thing's IRI is a fragment on the index page of its kind, and its own page is
one level down:

| | |
|---|---|
| IRI | `https://www.ggvaidya.com/projects/#translator` |
| In Turtle | `project:translator` |
| Page | `/projects/translator/` |
| Other formats | `/projects/translator.ttl`, `.jsonld`, `.md` |

Hash IRIs are used because GitHub Pages cannot answer with a `303 See Other`,
so a fragment is the only way to give a thing an IRI that is distinct from its
page and still resolves: following the IRI lands on the entry for that thing in
the index. The kinds are `roles`, `organizations`, `places`, `projects` and
`topics`; the person is `https://www.ggvaidya.com/#me`. Publications are
identified by their DOI, software by its repository or homepage, and a talk
with no DOI by a fragment on the publications page (`pub:tdwg-2016-...`).

### Adding things

- **A publication:** run `node scripts/doi-to-turtle.mjs <doi>`, paste the
  output into `data/publications.ttl`, check it against the paper (publishers'
  metadata has mistakes), set its `ggv:cvPriority`, and add it to the
  `ggv:output` of its project in `data/projects.ttl`.
- **A project:** copy an entry in `data/projects.ttl`. It needs a name, a
  description, a start date and at least one `ggv:role`. Leave out
  `schema:endDate` while it is running. A one-sentence
  `schema:disambiguatingDescription` is used where space is short.
- **A role:** add it to `data/roles.ttl`, and add it to `:me` in
  `data/person.ttl` under `schema:worksFor` (a job), `schema:alumniOf` (a
  degree) or `schema:memberOf` (anything else). The CV puts it in the matching
  section.
- **An account on another site:** add a `schema:ProfilePage` to
  `data/person.ttl` with a `ggv:linkGroup` and `ggv:linkOrder`.

Then run `npm run check:data`, which names the node and property at fault if
something the pages need is missing.

## How the site is built

[Astro](https://astro.build/) builds static pages; [Vue](https://vuejs.org/) is
used for interactive components (so far, the CV's detail and topic controls).

- `src/lib/graph.ts` loads `data/*.ttl` into an [N3.js](https://github.com/rdfjs/N3.js) store.
- `src/lib/model.ts` turns the graph into typed objects (roles, projects,
  works...). Pages use these and never read triples, so a change to how
  something is modelled is a change to this file alone.
- `src/lib/text.ts` builds citations and the content of each entity's page in
  a format-neutral form, rendered as HTML by `src/components/Line.astro` and as
  Markdown by the same file, so the two cannot drift apart.
- `src/lib/serialize.ts` writes Turtle and JSON-LD.
- `src/pages/[kind]/` has one template for every kind of entity and its index.
- `public/` is copied to the site as it is. It includes `sps.nus.edu.sg/`, an
  archive of a much older homepage.

### What is published

| URL | |
|---|---|
| `/` | Front page |
| `/cv/` | The CV. `?detail=2` or `3` shows more; `?topic=scala` filters by topic. Without JavaScript everything is shown. |
| `/projects/`, `/places/`, `/topics/`, `/roles/`, `/organizations/` | Indexes, and a page for each entry |
| `/publications/` | Publications, talks and posters |
| `/data/all.ttl`, `/data/all.jsonld` | The whole graph |
| `/<kind>/<slug>.ttl`, `.jsonld`, `.md` | One entity |
| `/cv.md` | The full CV as Markdown |
| `/llms.txt` | A map of the site for language models |

Each entity's page also embeds its JSON-LD.

## Deployment

`.github/workflows/deploy.yml` builds and tests every pull request, and deploys
pushes to `main` to GitHub Pages. The repository's Pages source must be set to
"GitHub Actions" (Settings > Pages) for the deployment to be served.

Ideas for later are in [FUTURE.md](FUTURE.md).

## Licence

GPL-3.0-or-later; see [LICENSE](LICENSE).
