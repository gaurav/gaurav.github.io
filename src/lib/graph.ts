// Loads data/*.ttl into one in-memory RDF store, once per build, and provides
// the small set of lookups the rest of the site is written in terms of.

import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { DataFactory, Parser, Store } from 'n3';
import type { Quad, Term } from 'n3';

export const SITE = 'https://www.ggvaidya.com/';

export const PREFIXES = {
  schema: 'https://schema.org/',
  ggv: 'https://www.ggvaidya.com/vocab#',
  rdf: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#',
  rdfs: 'http://www.w3.org/2000/01/rdf-schema#',
  skos: 'http://www.w3.org/2004/02/skos/core#',
  xsd: 'http://www.w3.org/2001/XMLSchema#',
} as const;

const { namedNode } = DataFactory;

/** Expand a prefixed name such as `schema:name` to a NamedNode. */
export function term(prefixed: string) {
  const [prefix, local] = prefixed.split(/:(.*)/s) as [keyof typeof PREFIXES, string];
  if (!(prefix in PREFIXES)) throw new Error(`Unknown prefix in "${prefixed}"`);
  return namedNode(PREFIXES[prefix] + local);
}

// The shapes describe the data; they are not part of what the site publishes.
const NOT_DATA = new Set(['shapes.ttl']);

let cached: Store | undefined;

/** The whole knowledge graph. Reads from the working directory, which is the
 * repository root under `astro dev`, `astro build` and the scripts. */
export function graph(): Store {
  if (cached) return cached;
  const dataDir = path.join(process.cwd(), 'data');
  const store = new Store();
  for (const file of readdirSync(dataDir).sort()) {
    if (!file.endsWith('.ttl') || NOT_DATA.has(file)) continue;
    try {
      store.addQuads(new Parser({ baseIRI: SITE }).parse(readFileSync(path.join(dataDir, file), 'utf8')));
    } catch (error) {
      throw new Error(`data/${file}: ${(error as Error).message}`);
    }
  }
  cached = store;
  return store;
}

type Subject = string | Term;
const asTerm = (subject: Subject) => (typeof subject === 'string' ? namedNode(subject) : subject);

/** All objects of `subject predicate ?o`, in the order they appear in the data. */
export function objects(subject: Subject, predicate: string): Term[] {
  return graph().getObjects(asTerm(subject), term(predicate), null);
}

export function object(subject: Subject, predicate: string): Term | undefined {
  return objects(subject, predicate)[0];
}

/** The first literal value of a property, or undefined. */
export function literal(subject: Subject, predicate: string): string | undefined {
  return objects(subject, predicate).find((o) => o.termType === 'Literal')?.value;
}

export function literals(subject: Subject, predicate: string): string[] {
  return objects(subject, predicate)
    .filter((o) => o.termType === 'Literal')
    .map((o) => o.value);
}

/** IRIs of everything that points at `object` with `predicate`. */
export function subjects(predicate: string, object: Subject): Term[] {
  return graph().getSubjects(term(predicate), asTerm(object), null);
}

export function instancesOf(...classes: string[]): Term[] {
  const seen = new Map<string, Term>();
  for (const cls of classes) for (const s of subjects('rdf:type', term(cls))) seen.set(s.value, s);
  return [...seen.values()];
}

export function types(subject: Subject): string[] {
  return objects(subject, 'rdf:type').map((t) => t.value);
}

/** The members of an RDF list (`( a b c )` in Turtle), in order. */
export function list(head: Term | undefined): Term[] {
  const members: Term[] = [];
  const nil = PREFIXES.rdf + 'nil';
  let node = head;
  while (node && node.value !== nil) {
    const first = object(node, 'rdf:first');
    if (first) members.push(first);
    node = object(node, 'rdf:rest');
  }
  return members;
}

/** Everything the graph says about one thing: its own triples plus, followed
 * recursively, those of the blank nodes it points at (author lists, addresses,
 * events). This is a Concise Bounded Description. */
export function describe(subject: Subject): Quad[] {
  const store = graph();
  const quads: Quad[] = [];
  const seen = new Set<string>();
  const visit = (node: Term) => {
    if (seen.has(node.value)) return;
    seen.add(node.value);
    for (const quad of store.getQuads(node, null, null, null)) {
      quads.push(quad);
      if (quad.object.termType === 'BlankNode') visit(quad.object);
    }
  };
  visit(asTerm(subject));
  return quads;
}
