// Typed views over the knowledge graph. Pages and endpoints use these and never
// touch triples, so a change to how something is modelled in data/*.ttl is a
// change to this file alone.

import type { Term } from 'n3';
import { SITE, instancesOf, list, literal, literals, object, objects, subjects, types } from './graph';

export const ME = `${SITE}#me`;

/** The kinds of thing that get a page each. A thing's IRI is a fragment on its
 * kind's index page (https://www.ggvaidya.com/projects/#translator) and its
 * own page is at /projects/translator/. */
export const KINDS = ['roles', 'organizations', 'places', 'projects', 'topics'] as const;
export type Kind = (typeof KINDS)[number];

export const KIND_LABELS: Record<Kind, string> = {
  roles: 'Roles',
  organizations: 'Organizations',
  places: 'Places',
  projects: 'Projects',
  topics: 'Topics',
};

export interface Entity {
  iri: string;
  kind: Kind;
  slug: string;
  /** Site-relative URL of the entity's page. */
  path: string;
  name: string;
}

function local(iri: string): { kind: Kind; slug: string } | undefined {
  const match = iri.startsWith(SITE) && iri.slice(SITE.length).match(/^([a-z]+)\/#(.+)$/);
  if (!match || !KINDS.includes(match[1] as Kind)) return undefined;
  return { kind: match[1] as Kind, slug: match[2]! };
}

function entity(iri: string, name: string): Entity {
  const where = local(iri);
  if (!where) throw new Error(`${iri} is not an IRI of the form ${SITE}<kind>/#<slug>`);
  return { iri, ...where, path: `/${where.kind}/${where.slug}/`, name };
}

/** Instances of the classes that are entities of this site. The graph also
 * holds things of the same classes that are only mentioned in passing, as
 * blank nodes or external IRIs (a group listed among a paper's authors is a
 * schema:Organization); those get no page. */
const localInstancesOf = (...classes: string[]) => instancesOf(...classes).filter((node) => local(node.value));

const priority = (node: Term | string) => Number(literal(node, 'ggv:cvPriority') ?? 2);

function memo<T>(build: () => T): () => T {
  let value: T | undefined;
  return () => (value ??= build());
}

function byIri<T extends { iri: string }>(items: T[]): Map<string, T> {
  return new Map(items.map((item) => [item.iri, item]));
}

// ---------------------------------------------------------------- dates

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2019-10-21" and "2019-10" become "Oct 2019"; "2019" stays "2019". */
export function formatDate(date: string | undefined): string {
  if (!date) return '';
  const [year, month] = date.split('-');
  return month ? `${MONTHS[Number(month) - 1]} ${year}` : year!;
}

/** "22 Oct 2020" where the day is known. */
export function formatFullDate(date: string | undefined): string {
  if (!date) return '';
  const day = date.split('-')[2];
  return day ? `${Number(day)} ${formatDate(date)}` : formatDate(date);
}

export const year = (date: string | undefined) => date?.slice(0, 4) ?? '';

/** "Oct 2019 – present", "2011 – 2017", or "2018" when both ends fall in the same
 * year and no months are known. */
export function formatRange(start: string | undefined, end: string | undefined, yearsOnly = false): string {
  const format = yearsOnly ? year : formatDate;
  const from = format(start);
  const to = end ? format(end) : 'present';
  if (!from) return end ? to : '';
  return from === to ? from : `${from} – ${to}`;
}

/** Newest first; things still running sort before things that have ended. */
function byRecency<T extends { start?: string; end?: string }>(a: T, b: T): number {
  const endA = a.end ?? '9999';
  const endB = b.end ?? '9999';
  return endB.localeCompare(endA) || (b.start ?? '').localeCompare(a.start ?? '');
}

// ---------------------------------------------------------------- places, organizations, topics

export interface Place extends Entity {}

export const places = memo(() =>
  byIri(localInstancesOf('schema:Place').map((node) => entity(node.value, literal(node, 'schema:name')!) as Place)),
);

export interface Organization extends Entity {
  alternateName?: string;
  description?: string;
  url?: string;
  parent?: Organization;
  place?: Place;
  sameAs: string[];
}

export const organizations = memo(() => {
  const nodes = localInstancesOf('schema:Organization', 'schema:CollegeOrUniversity', 'schema:Corporation');
  const all = byIri(
    nodes.map(
      (node): Organization => ({
        ...entity(node.value, literal(node, 'schema:name')!),
        alternateName: literal(node, 'schema:alternateName'),
        description: literal(node, 'schema:description'),
        url: object(node, 'schema:url')?.value,
        place: places().get(object(node, 'schema:location')?.value ?? ''),
        sameAs: objects(node, 'schema:sameAs').map((o) => o.value),
      }),
    ),
  );
  for (const org of all.values()) org.parent = all.get(object(org.iri, 'schema:parentOrganization')?.value ?? '');
  return all;
});

/** "Renaissance Computing Institute, University of North Carolina at Chapel Hill" */
export function organizationChain(org: Organization): Organization[] {
  const chain = [org];
  while (chain.at(-1)!.parent && chain.length < 5) chain.push(chain.at(-1)!.parent!);
  return chain;
}

export interface Topic extends Entity {
  alternateName?: string;
  description?: string;
  url?: string;
  sameAs: string[];
  related: Topic[];
}

export const topics = memo(() => {
  const all = byIri(
    localInstancesOf('schema:DefinedTerm').map(
      (node): Topic => ({
        ...entity(node.value, literal(node, 'schema:name')!),
        alternateName: literal(node, 'schema:alternateName'),
        description: literal(node, 'schema:description'),
        url: object(node, 'schema:url')?.value,
        sameAs: objects(node, 'schema:sameAs').map((o) => o.value),
        related: [],
      }),
    ),
  );
  for (const topic of all.values()) {
    topic.related = objects(topic.iri, 'skos:related').flatMap((o) => all.get(o.value) ?? []);
  }
  return all;
});

// ---------------------------------------------------------------- works

export type WorkType = 'publication' | 'talk' | 'software' | 'page';

const WORK_TYPES: Record<string, WorkType> = {
  ScholarlyArticle: 'publication',
  Chapter: 'publication',
  Thesis: 'publication',
  PresentationDigitalDocument: 'talk',
  Poster: 'talk',
  SoftwareSourceCode: 'software',
  BlogPosting: 'page',
  WebPage: 'page',
  DigitalDocument: 'page',
};

export interface Author {
  name: string;
  iri?: string;
  isMe: boolean;
}

export interface Work {
  iri: string;
  type: WorkType;
  /** The schema.org class, without its namespace: "Thesis", "Poster". */
  schemaType: string;
  name: string;
  description?: string;
  authors: Author[];
  /** When it was published or presented; for software, when work on it began. */
  date?: string;
  /** For software, when I last worked on it. */
  modified?: string;
  /** Journal, book or proceedings. */
  container?: string;
  publisher?: string;
  volume?: string;
  issue?: string;
  pages?: string;
  doi?: string;
  /** e.g. "Ph.D. dissertation" */
  inSupportOf?: string;
  event?: { name: string; location?: string };
  /** Where to read, see or get it. */
  url: string;
  repository?: string;
  video?: string;
  license?: string;
  features: string[];
  topics: Topic[];
  priority: number;
}

const nameOf = (node: Term | undefined) => (node ? literal(node, 'schema:name') : undefined);

function readWork(node: Term): Work | undefined {
  const schemaType = types(node)
    .map((type) => type.replace('https://schema.org/', ''))
    .find((type) => type in WORK_TYPES);
  if (!schemaType || node.termType !== 'NamedNode') return undefined;
  const type = WORK_TYPES[schemaType]!;
  const event = object(node, 'schema:recordedAt');
  const explicitUrl = object(node, 'schema:url')?.value;
  return {
    iri: node.value,
    type,
    schemaType,
    name: literal(node, 'schema:name')!,
    description: literal(node, 'schema:description'),
    authors: list(object(node, 'schema:author')).map((author) => ({
      name: nameOf(author) ?? author.value,
      iri: author.termType === 'NamedNode' ? author.value : undefined,
      isMe: author.value === ME,
    })),
    date: literal(node, 'schema:datePublished') ?? literal(node, 'schema:dateCreated'),
    modified: literal(node, 'schema:dateModified'),
    container: nameOf(object(node, 'schema:isPartOf')),
    publisher: nameOf(object(node, 'schema:publisher')),
    volume: literal(node, 'schema:volumeNumber'),
    issue: literal(node, 'schema:issueNumber'),
    pages: literal(node, 'schema:pagination'),
    doi: literal(node, 'schema:identifier'),
    inSupportOf: literal(node, 'schema:inSupportOf'),
    event: event && { name: nameOf(event)!, location: literal(event, 'schema:location') },
    // A talk's own IRI is a fragment on this site's publications page, so it
    // only links somewhere useful if the data gives it a schema:url (slides).
    url: explicitUrl ?? node.value,
    repository: object(node, 'schema:codeRepository')?.value,
    video: object(node, 'schema:video')?.value,
    license: object(node, 'schema:license')?.value,
    features: literals(node, 'schema:featureList'),
    topics: objects(node, 'schema:about').flatMap((o) => topics().get(o.value) ?? []),
    priority: priority(node),
  };
}

export const works = memo(() => {
  const classes = Object.keys(WORK_TYPES).map((name) => `schema:${name}`);
  return byIri(instancesOf(...classes).flatMap((node) => readWork(node) ?? []));
});

const outputsOf = (iri: string) => objects(iri, 'ggv:output').flatMap((o) => works().get(o.value) ?? []);

/** Publications and talks first, each newest first, then software and pages in
 * the order the data lists them. */
export function sortWorks(items: Work[]): Work[] {
  const rank: Record<WorkType, number> = { publication: 0, talk: 1, software: 2, page: 3 };
  return items
    .map((work, index) => ({ work, index }))
    .sort((a, b) => {
      if (a.work.type !== b.work.type) return rank[a.work.type] - rank[b.work.type];
      const dated = a.work.type === 'publication' || a.work.type === 'talk';
      return (dated && (b.work.date ?? '').localeCompare(a.work.date ?? '')) || a.index - b.index;
    })
    .map(({ work }) => work);
}

// ---------------------------------------------------------------- roles and projects

export type RoleType = 'work' | 'education' | 'other';

const ROLE_PROPERTIES: [string, RoleType][] = [
  ['schema:worksFor', 'work'],
  ['schema:alumniOf', 'education'],
  ['schema:memberOf', 'other'],
];

export interface Role extends Entity {
  type: RoleType;
  title: string;
  organization: Organization;
  place?: Place;
  start?: string;
  end?: string;
  summary: string;
  description?: string;
  priority: number;
  /** Things the role produced directly, outside any project. */
  outputs: Work[];
  projects: Project[];
}

export interface Project extends Entity {
  alternateName?: string;
  summary?: string;
  description: string;
  url?: string;
  start?: string;
  end?: string;
  priority: number;
  roles: Role[];
  outputs: Work[];
  topics: Topic[];
}

const rolesAndProjects = memo(() => {
  const roles = byIri(
    ROLE_PROPERTIES.flatMap(([property, type]) =>
      objects(ME, property).map((node): Role => {
        const title = literal(node, 'schema:roleName')!;
        const organization = organizations().get(object(node, property)?.value ?? '');
        if (!organization) throw new Error(`${node.value} has no organization that data/organizations.ttl describes`);
        return {
          ...entity(node.value, `${title}, ${organization.name}`),
          type,
          title,
          organization,
          place: places().get(object(node, 'schema:location')?.value ?? ''),
          start: literal(node, 'schema:startDate'),
          end: literal(node, 'schema:endDate'),
          summary: literal(node, 'schema:disambiguatingDescription')!,
          description: literal(node, 'schema:description'),
          priority: priority(node),
          outputs: sortWorks(outputsOf(node.value)),
          projects: [],
        };
      }),
    ),
  );

  const projects = byIri(
    localInstancesOf('schema:Project').map((node): Project => {
      const outputs = sortWorks(outputsOf(node.value));
      // A project's topics are those of its outputs, plus any it names itself
      // (for a project whose outputs aren't in the graph, or a technology that
      // belongs to the project as a whole, not to one piece of software).
      const own = objects(node, 'schema:knowsAbout').flatMap((o) => topics().get(o.value) ?? []);
      const about = new Map([...own, ...outputs.flatMap((work) => work.topics)].map((topic) => [topic.iri, topic]));
      return {
        ...entity(node.value, literal(node, 'schema:name')!),
        alternateName: literal(node, 'schema:alternateName'),
        summary: literal(node, 'schema:disambiguatingDescription'),
        description: literal(node, 'schema:description')!,
        url: object(node, 'schema:url')?.value,
        start: literal(node, 'schema:startDate'),
        end: literal(node, 'schema:endDate'),
        priority: priority(node),
        roles: objects(node, 'ggv:role').flatMap((o) => roles.get(o.value) ?? []),
        outputs,
        topics: [...about.values()],
      };
    }),
  );

  for (const project of [...projects.values()].sort(byRecency)) {
    for (const role of project.roles) role.projects.push(project);
  }
  return { roles, projects };
});

export const roles = () => rolesAndProjects().roles;
export const projects = () => rolesAndProjects().projects;

export const sortedRoles = (type?: RoleType) =>
  [...roles().values()].filter((role) => !type || role.type === type).sort(byRecency);
export const sortedProjects = () => [...projects().values()].sort(byRecency);
export const sortedTopics = () => [...topics().values()].sort((a, b) => a.name.localeCompare(b.name));
export const sortedOrganizations = () => [...organizations().values()].sort((a, b) => a.name.localeCompare(b.name));

/** Places, most recently lived in first. */
export function sortedPlaces(): Place[] {
  const order = sortedRoles().flatMap((role) => role.place?.iri ?? []);
  const rank = (place: Place) => (order.includes(place.iri) ? order.indexOf(place.iri) : order.length);
  return [...places().values()].sort((a, b) => rank(a) - rank(b));
}

/** Every work a role led to: its own outputs and those of its projects. */
export function roleWorks(role: Role): Work[] {
  const all = new Map([...role.outputs, ...role.projects.flatMap((project) => project.outputs)].map((w) => [w.iri, w]));
  return sortWorks([...all.values()]);
}

export function roleTopics(role: Role): Topic[] {
  return [...new Map(roleWorks(role).flatMap((work) => work.topics).map((topic) => [topic.iri, topic])).values()];
}

/** A work can be an output of several projects or roles. */
export function workSources(work: Work): (Project | Role)[] {
  return subjects('ggv:output', work.iri).flatMap(
    (s) => projects().get(s.value) ?? roles().get(s.value) ?? [],
  );
}

// ---------------------------------------------------------------- the person

export interface Account {
  url: string;
  /** The account name, used as the link text. */
  label: string;
  site: string;
  order: number;
}

export interface AccountGroup {
  iri: string;
  name: string;
  description?: string;
  order: number;
  accounts: Account[];
}

export const person = memo(() => ({
  iri: ME,
  name: literal(ME, 'schema:name')!,
  suffix: literal(ME, 'schema:honorificSuffix'),
  jobTitle: literal(ME, 'schema:jobTitle'),
  summary: literal(ME, 'schema:disambiguatingDescription')!,
  description: literal(ME, 'schema:description'),
  image: object(ME, 'schema:image')?.value,
  sameAs: objects(ME, 'schema:sameAs').map((o) => o.value),
}));

export const accountGroups = memo((): AccountGroup[] => {
  const groups = byIri(
    instancesOf('ggv:LinkGroup').map(
      (node): AccountGroup => ({
        iri: node.value,
        name: literal(node, 'schema:name')!,
        description: literal(node, 'schema:description'),
        order: Number(literal(node, 'ggv:linkOrder') ?? 99),
        accounts: [],
      }),
    ),
  );
  for (const node of instancesOf('schema:ProfilePage')) {
    if (object(node, 'schema:mainEntity')?.value !== ME) continue;
    groups.get(object(node, 'ggv:linkGroup')?.value ?? '')?.accounts.push({
      url: node.value,
      label: literal(node, 'schema:name')!,
      site: nameOf(object(node, 'schema:publisher')) ?? new URL(node.value).hostname,
      order: Number(literal(node, 'ggv:linkOrder') ?? 99),
    });
  }
  for (const group of groups.values()) group.accounts.sort((a, b) => a.order - b.order);
  return [...groups.values()].filter((group) => group.accounts.length).sort((a, b) => a.order - b.order);
});

// ---------------------------------------------------------------- lookups by kind

export function entitiesOf(kind: Kind): Entity[] {
  switch (kind) {
    case 'roles':
      return sortedRoles();
    case 'organizations':
      return sortedOrganizations();
    case 'places':
      return sortedPlaces();
    case 'projects':
      return sortedProjects();
    case 'topics':
      return sortedTopics();
  }
}

export const allEntities = () => KINDS.flatMap(entitiesOf);
