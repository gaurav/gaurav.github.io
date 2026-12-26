// The graph, or the part of it about one thing, as Turtle and as JSON-LD.

import jsonld from 'jsonld';
import { Writer } from 'n3';
import type { Quad } from 'n3';
import { PREFIXES, SITE, describe, graph } from './graph';
import { KINDS } from './model';

const PREFIX_NAMES: Record<(typeof KINDS)[number], string> = {
  roles: 'role',
  organizations: 'org',
  places: 'place',
  projects: 'project',
  topics: 'topic',
};

const TURTLE_PREFIXES = {
  ...PREFIXES,
  '': `${SITE}#`,
  // role:, project:, ... as in data/*.ttl
  ...Object.fromEntries(KINDS.map((kind) => [PREFIX_NAMES[kind], `${SITE}${kind}/#`])),
  pub: `${SITE}publications/#`,
};

// schema.org terms are written bare (name, author), as most consumers of
// JSON-LD in web pages expect; everything else keeps its prefix.
const JSONLD_CONTEXT = {
  '@vocab': PREFIXES.schema,
  ggv: PREFIXES.ggv,
  rdfs: PREFIXES.rdfs,
  skos: PREFIXES.skos,
  xsd: PREFIXES.xsd,
};

const allQuads = () => graph().getQuads(null, null, null, null);

function write(quads: Quad[], options: ConstructorParameters<typeof Writer>[0]): Promise<string> {
  return new Promise((resolve, reject) => {
    const writer = new Writer(options);
    writer.addQuads(quads);
    writer.end((error, result) => (error ? reject(error) : resolve(result ?? '')));
  });
}

export const toTurtle = (quads: Quad[] = allQuads()) => write(quads, { prefixes: TURTLE_PREFIXES });

async function expanded(quads: Quad[]) {
  const nquads = await write(quads, { format: 'N-Quads' });
  return jsonld.fromRDF(nquads, { format: 'application/n-quads' });
}

/** The whole graph as a flat JSON-LD document. */
export async function toJsonLd(quads: Quad[] = allQuads()): Promise<object> {
  return jsonld.compact(await expanded(quads), JSONLD_CONTEXT);
}

/** One thing as JSON-LD, with the blank nodes it points at nested inside it. */
export async function entityJsonLd(iri: string): Promise<object> {
  return jsonld.frame(await expanded(describe(iri)), { '@context': JSONLD_CONTEXT, '@id': iri });
}

export const entityTurtle = (iri: string) => toTurtle(describe(iri));
