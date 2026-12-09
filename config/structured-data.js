/** Schema.org JSON-LD for each page type. */
export function structuredData(ctx, site) {
  const { type, url, title, heading, description, image, date, section } = ctx;
  const base = site.url;
  const org = {
    '@type': 'EducationalOrganization',
    '@id': `${base}/#organization`,
    name: site.name,
    url: `${base}/`,
    logo: { '@type': 'ImageObject', url: `${base}/apple-touch-icon.png`, width: 180, height: 180 },
    founder: { '@type': 'Person', name: site.author.name, url: `${base}/about/` },
    sameAs: [site.author.linkedin, site.author.github],
  };
  const website = {
    '@type': 'WebSite',
    '@id': `${base}/#website`,
    name: site.name,
    alternateName: 'Preparation Zone',
    url: `${base}/`,
    description: site.description,
    inLanguage: site.language,
    publisher: { '@id': `${base}/#organization` },
  };
  const crumb = (position, name, item) => ({ '@type': 'ListItem', position, name, ...(item ? { item } : {}) });

  let graph;
  switch (type) {
    case 'home':
      graph = [website, org];
      break;
    case 'article': {
      const crumbs = [crumb(1, 'Home', `${base}/`)];
      if (section) crumbs.push(crumb(2, section.title, base + section.url));
      crumbs.push(crumb(crumbs.length + 1, heading || title));
      graph = [
        {
          '@type': 'TechArticle',
          '@id': `${url}#article`,
          headline: heading || title,
          name: title,
          description,
          url,
          mainEntityOfPage: url,
          image,
          dateModified: new Date(date).toISOString(),
          inLanguage: site.language,
          articleSection: section ? section.title : undefined,
          proficiencyLevel: 'Intermediate',
          author: { '@type': 'Person', name: site.author.name, url: `${base}/about/` },
          publisher: { '@id': `${base}/#organization` },
          isPartOf: { '@id': `${base}/#website` },
        },
        { '@type': 'BreadcrumbList', itemListElement: crumbs },
        org,
      ];
      break;
    }
    case 'section': {
      const items = section.groups.flatMap((g) => g.items);
      graph = [
        {
          '@type': 'CollectionPage',
          '@id': `${url}#page`,
          name: title,
          description,
          url,
          isPartOf: { '@id': `${base}/#website` },
          mainEntity: {
            '@type': 'ItemList',
            numberOfItems: items.length,
            itemListElement: items.map((i, n) => ({ '@type': 'ListItem', position: n + 1, url: base + i.url, name: i.title })),
          },
        },
        { '@type': 'BreadcrumbList', itemListElement: [crumb(1, 'Home', `${base}/`), crumb(2, section.title)] },
        org,
      ];
      break;
    }
    case 'profile':
      graph = [
        {
          '@type': 'ProfilePage',
          url,
          mainEntity: {
            '@type': 'Person',
            name: site.author.name,
            jobTitle: 'Senior Software Engineer',
            url,
            sameAs: [site.author.linkedin, site.author.github],
            knowsAbout: ['Java', 'Spring Boot', 'Microservices', 'System Design', 'Distributed Systems', 'AWS'],
          },
        },
      ];
      break;
    default:
      return '';
  }
  const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
  return `<script type="application/ld+json">${json}</script>`;
}
