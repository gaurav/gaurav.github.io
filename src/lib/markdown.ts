// Whole-site Markdown: the full CV and llms.txt.

import {
  KINDS,
  KIND_LABELS,
  entitiesOf,
  formatRange,
  organizationChain,
  person,
  sortedRoles,
} from './model';
import type { Role } from './model';
import { cite, lineToMarkdown } from './text';

function roleMarkdown(role: Role, base: string): string[] {
  const organization = organizationChain(role.organization)
    .map((org) => org.name)
    .join(', ');
  const meta = [formatRange(role.start, role.end), role.place?.name].filter(Boolean).join(' · ');
  const out = [`### ${role.title}, ${organization}`, ''];
  if (meta) out.push(`*${meta}*`, '');
  out.push(role.description ?? role.summary, '');
  for (const project of role.projects) {
    const link = new URL(`/projects/${project.slug}.md`, base).href;
    out.push(`- **[${project.name}](${link})** (${formatRange(project.start, project.end, true)}): ${project.description}`.replace(/\n\s*\n/g, '\n\n  '));
    // As on the web page, a project's outputs appear under its first role only.
    if (project.roles[0] === role) for (const work of project.outputs) out.push(`  - ${lineToMarkdown(cite(work), base)}`);
  }
  for (const work of role.outputs) out.push(`- ${lineToMarkdown(cite(work), base)}`);
  if (role.projects.length || role.outputs.length) out.push('');
  return out;
}

/** The full CV (every detail level) as one Markdown document. */
export function cvMarkdown(base: string): string {
  const me = person();
  const out = [`# ${me.name}${me.suffix ? `, ${me.suffix}` : ''}`, '', me.description ?? me.summary, ''];
  out.push(`- Website: ${base}`, ...me.sameAs.map((iri) => `- ${iri}`), '');
  const sections: [string, Role[]][] = [
    ['Work experience', sortedRoles('work')],
    ['Education', sortedRoles('education')],
    ['Other experience', sortedRoles('other')],
  ];
  for (const [heading, roles] of sections) {
    out.push(`## ${heading}`, '');
    for (const role of roles) out.push(...roleMarkdown(role, base));
  }
  return out.join('\n');
}

/** llms.txt (https://llmstxt.org): a map of the site for language models. */
export function llmsTxt(base: string): string {
  const me = person();
  const url = (path: string) => new URL(path, base).href;
  const out = [
    `# ${me.name}`,
    '',
    `> ${me.summary}`,
    '',
    `This is the personal website of ${me.name}. Every page is generated from one RDF knowledge graph, written in Turtle with schema.org terms. Each role, organization, place, project and topic has an HTML page at /<kind>/<slug>/ and the same content as Markdown (/<kind>/<slug>.md), Turtle (.ttl) and JSON-LD (.jsonld).`,
    '',
    '## Start here',
    '',
    `- [Curriculum vitae](${url('/cv.md')}): the full CV as one Markdown document`,
    `- [Whole graph as Turtle](${url('/data/all.ttl')})`,
    `- [Whole graph as JSON-LD](${url('/data/all.jsonld')})`,
    `- [Publications](${url('/publications/')}): publications, talks and posters`,
    '',
  ];
  for (const kind of KINDS) {
    out.push(`## ${KIND_LABELS[kind]}`, '');
    for (const entity of entitiesOf(kind)) out.push(`- [${entity.name}](${url(`/${kind}/${entity.slug}.md`)})`);
    out.push('');
  }
  return out.join('\n');
}
