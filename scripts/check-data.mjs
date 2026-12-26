#!/usr/bin/env node
// Check that data/*.ttl parses and conforms to the SHACL shapes in
// data/shapes.ttl. Exits non-zero, listing each problem, if it does not.

import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import rdf from '@zazuko/env';
import { Parser } from 'n3';
import SHACLValidator from 'rdf-validate-shacl';

const dataDir = fileURLToPath(new URL('../data/', import.meta.url));
const SHAPES = 'shapes.ttl';

function load(files) {
  const dataset = rdf.dataset();
  for (const file of files) {
    const parser = new Parser({ baseIRI: 'https://www.ggvaidya.com/' });
    try {
      for (const quad of parser.parse(readFileSync(path.join(dataDir, file), 'utf8'))) dataset.add(quad);
    } catch (error) {
      console.error(`data/${file}: ${error.message}`);
      process.exit(1);
    }
  }
  return dataset;
}

const dataFiles = readdirSync(dataDir).filter((file) => file.endsWith('.ttl') && file !== SHAPES).sort();
const data = load(dataFiles);

// schema.org's class hierarchy is not loaded, so say here which of the classes
// the data uses are kinds of schema:Role: the shapes use sh:class schema:Role.
const a = rdf.namedNode('http://www.w3.org/1999/02/22-rdf-syntax-ns#type');
const subClassOf = rdf.namedNode('http://www.w3.org/2000/01/rdf-schema#subClassOf');
const schema = (name) => rdf.namedNode(`https://schema.org/${name}`);
data.add(rdf.quad(schema('EmployeeRole'), subClassOf, schema('OrganizationRole')));
data.add(rdf.quad(schema('OrganizationRole'), subClassOf, schema('Role')));

const validator = new SHACLValidator(load([SHAPES]), { factory: rdf });
const report = await validator.validate(data);

const term = (t) => (t ? (t.termType === 'BlankNode' ? `_:${t.value}` : t.value) : '');
for (const result of report.results) {
  const message = result.message.map((m) => m.value).join(' ') || term(result.sourceConstraintComponent);
  console.error(`${term(result.focusNode)}\n    ${term(result.path)}: ${message}`);
}

const typed = new Set([...data.match(null, a, null)].map((quad) => quad.subject.value)).size;
if (!report.conforms) {
  console.error(`\n${report.results.length} problem(s) in data/.`);
  process.exit(1);
}
console.log(`data/ is valid: ${data.size} triples describing ${typed} things, in ${dataFiles.length} files.`);
