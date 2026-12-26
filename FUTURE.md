# Ideas for later

Not planned work, just directions worth considering.

## Content

- **Retire the LaTeX CV.** Either let `/cv/` printed from the browser replace
  the PDF, or generate the `.tex` from the graph so there is one source.
- **Keep publications current.** A scheduled workflow could compare the public
  ORCID record with `data/publications.ttl` and open a pull request, using
  `scripts/doi-to-turtle.mjs`, when a DOI is missing.
- **Awards, grants, teaching, reviewing and service** are not modelled yet.
- **Places** have only a name and address. Coordinates and Wikidata links would
  allow a map.
- **Topics** come from the 2020 site and cover little of the work since then
  (Snakemake, Kubernetes, Biolink, TRAPI, LinkML...).

## Front page

- Recent activity pulled in at build time: latest photos on Flickr and
  Wikimedia Commons, GitHub contributions, Wikipedia and Wikidata edits.
- A "now" line: current role and projects, straight from the graph.

## Views and components

- A timeline (roles and projects on one time axis) and a map for the places
  view, as Vue components.
- A page per publication, with abstract and links to its project.
- Search across everything, done in the browser over `/data/all.jsonld`.
- A visual redesign, and dark mode.

## Linked data

- A SPARQL page that runs queries in the browser (Comunica or Oxigraph over
  `/data/all.ttl`), with example queries.
- Per-kind dumps (`/projects.ttl`) and a VoID or DCAT description of the dataset.
- Publish `data/vocab.ttl` as a documented vocabulary at its namespace IRI.
- Link co-authors without an ORCID to Wikidata where they have an entry.
- Content negotiation is not possible on GitHub Pages. If the site ever moves
  to a host with edge functions, `Accept: text/turtle` on an entity's page
  could return its Turtle.
- Load schema.org's class hierarchy for validation, so the shapes need not
  list subclasses by hand.

## For agents

- An MCP server, or a `/.well-known/` description, exposing "what has Gaurav
  worked on involving X?" as a tool over the graph.
- Check `llms.txt` against the conventions as they settle.
