import { describe, expect, it } from 'vitest';
import { categories, services } from './catalog';
import { searchServices } from './search';

const names = (query: string) => searchServices(services, query).map((s) => s.name);

describe('searchServices', () => {
  it.each([
    ['k8s', 'Kubernetes'],
    ['pg', 'PostgreSQL'],
    ['postgres', 'PostgreSQL'],
    ['nextjs', 'Next.js'],
    ['next.js', 'Next.js'],
    ['c#', 'C#'],
    ['.net', '.NET'],
    ['route53', 'Route 53'],
    ['pub/sub', 'Pub/Sub'],
    ['  Kafka ', 'Apache Kafka'],
    ['azure functions', 'Functions'],
    ['go', 'Go'],
    ['s3', 'S3'],
    ['r', 'React'],
  ])('%s finds %s first', (query, name) => expect(names(query)[0]).toBe(name));

  it('finds every AWS service with "aws"', () => {
    const aws = services.filter((s) => s.category === 'aws').map((s) => s.name);
    expect(names('aws')).toEqual(expect.arrayContaining(aws));
  });

  it('returns nothing for nonsense, and everything for an empty query', () => {
    expect(names('zzzz')).toEqual([]);
    expect(names(' ')).toHaveLength(services.length);
  });
});

it('ships 150 services and 8 generic icons', () => {
  const generic = services.filter((s) => s.category === 'generic');
  expect(generic).toHaveLength(8);
  expect(services.length - generic.length).toBe(150);
  expect(categories).toHaveLength(13);
});
