#!/usr/bin/env node
// Print a Turtle description of one or more DOIs, ready to paste into
// data/publications.ttl and edit by hand.
//
//   node scripts/doi-to-turtle.mjs 10.7717/peerj.12618 [more DOIs...]
//
// Metadata comes from doi.org content negotiation (CSL JSON), which works for
// both Crossref and DataCite DOIs. Check the output: publishers' metadata has
// its own mistakes (title capitalisation, missing pages), and the script
// guesses which author is the site's owner from the family name alone.

const ME = 'https://www.ggvaidya.com/#me';
const MY_FAMILY_NAME = 'Vaidya';

const TYPES = {
  // doi.org returns CSL type names for DataCite DOIs and Crossref's own type
  // names for Crossref DOIs, so both spellings are listed.
  'article-journal': 'schema:ScholarlyArticle',
  'journal-article': 'schema:ScholarlyArticle',
  'paper-conference': 'schema:ScholarlyArticle',
  'proceedings-article': 'schema:ScholarlyArticle',
  chapter: 'schema:Chapter',
  'book-chapter': 'schema:Chapter',
  thesis: 'schema:Thesis',
  dissertation: 'schema:Thesis',
  graphic: 'schema:Poster',
  poster: 'schema:Poster',
};

const quote = (value) => JSON.stringify(String(value).replace(/\s+/g, ' ').trim());

function date(csl) {
  const parts = (csl.issued ?? csl.published ?? csl.created)?.['date-parts']?.[0];
  if (!parts?.[0]) return null;
  const [year, month, day] = parts;
  const pad = (n) => String(n).padStart(2, '0');
  if (day) return `"${year}-${pad(month)}-${pad(day)}"^^xsd:date`;
  if (month) return `"${year}-${pad(month)}"^^xsd:gYearMonth`;
  return `"${year}"^^xsd:gYear`;
}

function author(person) {
  if (person.family === MY_FAMILY_NAME) return `<${ME}>`;
  const name = person.literal ?? person.name ?? [person.given, person.family].filter(Boolean).join(' ');
  const properties = [`schema:name ${quote(name)}`];
  if (person.given) properties.push(`schema:givenName ${quote(person.given)}`);
  if (person.family) properties.push(`schema:familyName ${quote(person.family)}`);
  if (person.ORCID) {
    const orcid = person.ORCID.replace(/^https?:\/\/orcid\.org\//, '');
    return `<https://orcid.org/${orcid}>`;
  }
  return `[ a schema:Person ; ${properties.join(' ; ')} ]`;
}

// People identified by an ORCID are named once, after the publication, so the
// author list can refer to them by IRI.
function orcidDescriptions(csl) {
  return (csl.author ?? [])
    .filter((person) => person.ORCID && person.family !== MY_FAMILY_NAME)
    .map((person) => {
      const orcid = person.ORCID.replace(/^https?:\/\/orcid\.org\//, '');
      const name = [person.given, person.family].filter(Boolean).join(' ');
      const lines = [`<https://orcid.org/${orcid}> a schema:Person`, `    schema:name ${quote(name)}`];
      if (person.given) lines.push(`    schema:givenName ${quote(person.given)}`);
      if (person.family) lines.push(`    schema:familyName ${quote(person.family)}`);
      return lines.join(' ;\n') + ' .';
    });
}

function toTurtle(doi, csl) {
  if (!TYPES[csl.type]) console.error(`# ${doi}: unknown type "${csl.type}", using schema:CreativeWork`);
  const lines = [`<https://doi.org/${doi}> a ${TYPES[csl.type] ?? 'schema:CreativeWork'}`];
  lines.push(`    schema:name ${quote(Array.isArray(csl.title) ? csl.title[0] : csl.title)}`);
  const authors = (csl.author ?? []).map(author);
  if (authors.length) lines.push(`    schema:author (\n        ${authors.join('\n        ')}\n    )`);
  const published = date(csl);
  if (published) lines.push(`    schema:datePublished ${published}`);
  const container = Array.isArray(csl['container-title']) ? csl['container-title'][0] : csl['container-title'];
  if (container) lines.push(`    schema:isPartOf [ schema:name ${quote(container)} ]`);
  else if (csl.publisher) lines.push(`    schema:publisher [ schema:name ${quote(csl.publisher)} ]`);
  if (csl.volume) lines.push(`    schema:volumeNumber ${quote(csl.volume)}`);
  if (csl.issue) lines.push(`    schema:issueNumber ${quote(csl.issue)}`);
  if (csl.page) lines.push(`    schema:pagination ${quote(csl.page)}`);
  lines.push(`    schema:identifier ${quote(doi)}`);
  lines.push(`    ggv:cvPriority 2`);
  return [lines.join(' ;\n') + ' .', ...orcidDescriptions(csl)].join('\n\n');
}

const dois = process.argv.slice(2).map((arg) => arg.replace(/^https?:\/\/(dx\.)?doi\.org\//, ''));
if (!dois.length) {
  console.error('Usage: node scripts/doi-to-turtle.mjs <doi> [<doi>...]');
  process.exit(2);
}

let failed = false;
for (const doi of dois) {
  const response = await fetch(`https://doi.org/${encodeURI(doi)}`, {
    headers: { Accept: 'application/vnd.citationstyles.csl+json' },
  });
  if (!response.ok) {
    console.error(`# ${doi}: doi.org answered ${response.status}`);
    failed = true;
    continue;
  }
  console.log(toTurtle(doi, await response.json()) + '\n');
}
process.exit(failed ? 1 : 0);
