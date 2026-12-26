// Format-neutral text: citations and entity descriptions are built once, as
// lines of spans, and then rendered as HTML (src/components/Line.astro) or as
// Markdown (here), so the two can't drift apart.

import {
  KINDS,
  KIND_LABELS,
  formatFullDate,
  formatRange,
  organizationChain,
  organizations,
  projects,
  roleTopics,
  roles,
  sortWorks,
  sortedProjects,
  sortedRoles,
  works,
  year,
} from './model';
import type { Entity, Organization, Place, Project, Role, Topic, Work } from './model';

export interface Span {
  text: string;
  href?: string;
  strong?: boolean;
  em?: boolean;
}
export type Line = Span[];

const text = (value: string): Span => ({ text: value });
const link = (value: string, href: string): Span => ({ text: value, href });
const entityLink = (entity: Entity, label = entity.name): Span => link(label, entity.path);

/** Join lines into one, separated by plain text. */
function join(parts: Line[], separator = ', '): Line {
  return parts.flatMap((part, index) => (index ? [text(separator), ...part] : part));
}

const hostname = (url: string) => new URL(url).hostname.replace(/^www\./, '');

// ---------------------------------------------------------------- citations

/** Long author lists are cut to the first three, the site's owner, and a count. */
const MAX_AUTHORS = 8;

function authorLine(work: Work): Line {
  const span = (author: Work['authors'][number]): Span => ({ text: author.name, strong: author.isMe });
  if (work.authors.length <= MAX_AUTHORS) return join(work.authors.map((author) => [span(author)]));
  const shown = work.authors.slice(0, 3);
  const me = work.authors.find((author) => author.isMe);
  const line = join(shown.map((author) => [span(author)]));
  if (me && !shown.includes(me)) line.push(text(', … '), span(me));
  line.push(text(`, et al. (${work.authors.length} authors)`));
  return line;
}

const doiLink = (work: Work): Line => (work.doi ? [link(`doi:${work.doi}`, `https://doi.org/${work.doi}`)] : []);

function extraLinks(work: Work): Line {
  const links: Line = [];
  // A work with a DOI is linked by it; anything else by its URL.
  if (work.type === 'talk' && !work.doi && work.url !== work.iri) links.push(link('slides', work.url));
  if (work.video) links.push(link('video', work.video));
  return links.length ? [text('('), ...join(links.map((l) => [l])), text(')')] : [];
}

/** One work as a single line: a bibliographic citation for publications and
 * talks, a linked name and description for software and web pages. */
export function cite(work: Work): Line {
  if (work.type === 'software' || work.type === 'page') {
    const line: Line = [{ ...link(work.name, work.url), strong: work.type === 'software' }];
    if (work.type === 'software' && work.date) {
      line.push(text(` (${formatRange(work.date, work.modified ?? work.date, true)})`));
    }
    if (work.description) line.push(text(`: ${work.description}`));
    if (work.repository && work.repository !== work.url) {
      line.push(text(' '), link(`Source code on ${hostname(work.repository)}`, work.repository), text('.'));
    }
    return line;
  }

  const line: Line = [...authorLine(work)];
  const date = work.type === 'talk' ? formatFullDate(work.date) : year(work.date);
  line.push(text(` (${date}) `));
  line.push(work.doi || work.type === 'talk' ? text(work.name) : link(work.name, work.url));
  line.push(text(/[.?!]$/.test(work.name) ? ' ' : '. '));

  if (work.container) {
    line.push({ text: work.container, em: true });
    const issue = work.issue ? `(${work.issue})` : '';
    if (work.volume) line.push(text(' '), { text: work.volume, strong: true }, text(issue));
    if (work.pages) line.push(text(`${work.volume ? ': ' : ', '}${work.pages}`));
    line.push(text('. '));
  } else if (work.inSupportOf) {
    line.push(text(`${work.inSupportOf}${work.publisher ? `, ${work.publisher}` : ''}. `));
  }
  if (work.event) {
    const verb = work.schemaType === 'Poster' ? 'Poster at' : work.type === 'talk' ? 'Presentation at' : 'Presented at';
    line.push(text(`${verb} `), { text: work.event.name, em: true });
    line.push(text(`${work.event.location ? `, ${work.event.location}` : ''}. `));
  }
  const doi = doiLink(work);
  const extra = extraLinks(work);
  line.push(...doi, ...(doi.length && extra.length ? [text(' ')] : []), ...extra);
  // Drop the space left behind when nothing follows the last sentence.
  const last = line.at(-1)!;
  if (!last.href) line[line.length - 1] = { ...last, text: last.text.trimEnd() };
  return line;
}

// ---------------------------------------------------------------- entity descriptions

export interface Section {
  heading: string;
  lines: Line[];
}

/** Everything an entity's page says, in a form that renders as HTML or Markdown. */
export interface Doc {
  title: string;
  kind: string;
  lead?: string;
  paragraphs: string[];
  facts: { label: string; value: Line }[];
  sections: Section[];
}

const paragraphs = (value: string | undefined) => (value ? value.split(/\n\s*\n/).map((p) => p.trim()) : []);

const WORK_HEADINGS: [Work['type'], string][] = [
  ['publication', 'Publications'],
  ['talk', 'Talks and posters'],
  ['software', 'Software'],
  ['page', 'Links'],
];

function workSections(items: Work[]): Section[] {
  return WORK_HEADINGS.map(([type, heading]) => ({
    heading,
    lines: sortWorks(items.filter((work) => work.type === type)).map(cite),
  }));
}

const organizationLine = (org: Organization): Line => join(organizationChain(org).map((o) => [entityLink(o)]));

const roleLine = (role: Role): Line => [
  entityLink(role, role.title),
  text(', '),
  entityLink(role.organization),
  text(` (${formatRange(role.start, role.end)})`),
];

const projectLine = (project: Project): Line => [
  entityLink(project),
  text(` (${formatRange(project.start, project.end, true)})`),
  ...(project.summary ? [text(`: ${project.summary}`)] : []),
];

const topicsLine = (items: Topic[]): Line => join(items.map((topic) => [entityLink(topic)]));

const fact = (label: string, value: Line | undefined) => (value?.length ? [{ label, value }] : []);

const externalLinks = (urls: string[]): Line => join(urls.map((url) => [link(hostname(url), url)]));

function roleDoc(role: Role): Doc {
  const direct = role.outputs;
  return {
    title: role.name,
    kind: 'Role',
    lead: role.summary,
    paragraphs: paragraphs(role.description),
    facts: [
      ...fact('Organization', organizationLine(role.organization)),
      ...fact('Place', role.place && [entityLink(role.place)]),
      ...fact('Dates', role.start || role.end ? [text(formatRange(role.start, role.end))] : undefined),
      ...fact('Topics', topicsLine(roleTopics(role))),
    ],
    sections: [
      { heading: 'Projects', lines: role.projects.map(projectLine) },
      ...workSections(direct),
    ],
  };
}

function projectDoc(project: Project): Doc {
  return {
    title: project.name,
    kind: 'Project',
    lead: project.summary,
    paragraphs: paragraphs(project.description),
    facts: [
      ...fact('Also known as', project.alternateName ? [text(project.alternateName)] : undefined),
      ...fact('Dates', [text(formatRange(project.start, project.end, true))]),
      ...fact('Website', project.url ? [link(hostname(project.url), project.url)] : undefined),
      ...fact('Carried out as', join(project.roles.map(roleLine), '; ')),
      ...fact('Topics', topicsLine(project.topics)),
    ],
    sections: workSections(project.outputs),
  };
}

function organizationDoc(org: Organization): Doc {
  const children = [...organizations().values()].filter((other) => other.parent === org);
  // Roles held here or in any part of this organization.
  const within = (other: Organization) => organizationChain(other).includes(org);
  return {
    title: org.name,
    kind: 'Organization',
    paragraphs: paragraphs(org.description),
    facts: [
      ...fact('Also known as', org.alternateName ? [text(org.alternateName)] : undefined),
      ...fact('Part of', org.parent && [entityLink(org.parent)]),
      ...fact('Place', org.place && [entityLink(org.place)]),
      ...fact('Website', org.url ? [link(hostname(org.url), org.url)] : undefined),
      ...fact('Same as', externalLinks(org.sameAs)),
    ],
    sections: [
      { heading: 'My roles here', lines: sortedRoles().filter((role) => within(role.organization)).map(roleLine) },
      { heading: 'Parts of this organization', lines: children.map((child) => [entityLink(child)]) },
    ],
  };
}

function placeDoc(place: Place): Doc {
  const here = sortedRoles().filter((role) => role.place === place);
  const hereProjects = sortedProjects().filter((project) => project.roles.some((role) => here.includes(role)));
  return {
    title: place.name,
    kind: 'Place',
    paragraphs: [],
    facts: [],
    sections: [
      { heading: 'What I did here', lines: here.map(roleLine) },
      { heading: 'Projects I worked on here', lines: hereProjects.map(projectLine) },
      {
        heading: 'Organizations here',
        lines: [...organizations().values()].filter((org) => org.place === place).map((org) => [entityLink(org)]),
      },
    ],
  };
}

function topicDoc(topic: Topic): Doc {
  const tagged = [...works().values()].filter((work) => work.topics.includes(topic));
  return {
    title: topic.name,
    kind: 'Topic',
    paragraphs: paragraphs(topic.description),
    facts: [
      ...fact('Also known as', topic.alternateName ? [text(topic.alternateName)] : undefined),
      ...fact('Website', topic.url ? [link(hostname(topic.url), topic.url)] : undefined),
      ...fact('Read more', externalLinks(topic.sameAs)),
      ...fact('Related topics', topicsLine(topic.related)),
    ],
    sections: [
      {
        heading: 'Projects that used it',
        lines: sortedProjects().filter((project) => project.topics.includes(topic)).map(projectLine),
      },
      ...workSections(tagged),
    ],
  };
}

export function docFor(entity: Entity): Doc {
  const doc = (() => {
    switch (entity.kind) {
      case 'roles':
        return roleDoc(roles().get(entity.iri)!);
      case 'projects':
        return projectDoc(projects().get(entity.iri)!);
      case 'organizations':
        return organizationDoc(entity as Organization);
      case 'places':
        return placeDoc(entity as Place);
      case 'topics':
        return topicDoc(entity as Topic);
    }
  })();
  return { ...doc, sections: doc.sections.filter((section) => section.lines.length) };
}

/** One line about an entity for its kind's index page. */
export function indexLine(entity: Entity): Line {
  switch (entity.kind) {
    case 'roles':
      return roleLine(roles().get(entity.iri)!);
    case 'projects':
      return projectLine(projects().get(entity.iri)!);
    case 'organizations': {
      const org = entity as Organization;
      return [entityLink(org), ...(org.parent ? [text(', '), ...organizationLine(org.parent)] : [])];
    }
    case 'topics': {
      const topic = entity as Topic;
      return [entityLink(topic), ...(topic.description ? [text(`: ${topic.description}`)] : [])];
    }
    case 'places':
      return [entityLink(entity)];
  }
}

export const kindLabel = (entity: Entity) => KIND_LABELS[entity.kind];

// ---------------------------------------------------------------- Markdown

const ENTITY_PATH = new RegExp(`^/(${KINDS.join('|')})/([^/]+)/$`);

const escapeMarkdown = (value: string) => value.replace(/([\\*_[\]<>])/g, '\\$1');

/** Render a line as Markdown. Site-relative links are made absolute against
 * `base`, so the Markdown still works once it has been copied elsewhere. */
export function lineToMarkdown(line: Line, base: string): string {
  return line
    .map((span) => {
      let out = escapeMarkdown(span.text);
      // Emphasis markers must hug the text, so move outer spaces outside them.
      const wrap = (marker: string) => {
        const [, lead, core, trail] = out.match(/^(\s*)(.*?)(\s*)$/s)!;
        out = core ? `${lead}${marker}${core}${marker}${trail}` : out;
      };
      if (span.em) wrap('*');
      if (span.strong) wrap('**');
      if (span.href) {
        // Pages about entities have a Markdown twin; point at that, so a reader
        // following links stays in Markdown.
        const href = span.href.replace(ENTITY_PATH, '/$1/$2.md');
        out = `[${out}](${new URL(href, base).href.replace(/\)/g, '%29')})`;
      }
      return out;
    })
    .join('');
}

export function docToMarkdown(doc: Doc, base: string): string {
  const out = [`# ${doc.title}`, ''];
  if (doc.lead) out.push(`> ${doc.lead}`, '');
  for (const { label, value } of doc.facts) out.push(`- **${label}:** ${lineToMarkdown(value, base)}`);
  if (doc.facts.length) out.push('');
  for (const paragraph of doc.paragraphs) out.push(escapeMarkdown(paragraph), '');
  for (const section of doc.sections) {
    out.push(`## ${section.heading}`, '');
    for (const line of section.lines) out.push(`- ${lineToMarkdown(line, base)}`);
    out.push('');
  }
  return out.join('\n');
}
