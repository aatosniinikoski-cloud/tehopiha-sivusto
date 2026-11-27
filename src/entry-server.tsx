import { renderToString } from 'react-dom/server';
import { App } from './main';
import { company, projects, services } from './config';

export function renderHome(canonical: string, initialYear: number) {
  const organization = canonical + '#organization';
  const areaServed = { '@type': 'AdministrativeArea', name: 'Nurmijärvi' };
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': organization,
        name: company.officialName,
        alternateName: company.displayName,
        url: canonical,
        logo: new URL(company.logo, canonical).href,
        identifier: { '@type': 'PropertyValue', propertyID: 'Y-tunnus', value: company.businessId },
        telephone: company.phoneHref,
        email: company.email,
        areaServed,
        sameAs: ['https://www.google.com/maps?cid=8239896311746801003'],
      },
      ...services.map(service => ({
        '@type': 'Service',
        name: service.title,
        description: service.description,
        provider: { '@id': organization },
        areaServed,
      })),
    ],
  };

  return {
    markup: renderToString(<App initialYear={initialYear} />),
    schema,
    expectedBodyText: [company.officialName, company.locality, company.phone, company.email,
      ...services.flatMap(service => [service.title, service.description]), ...projects.map(project => project.title)],
  };
}
