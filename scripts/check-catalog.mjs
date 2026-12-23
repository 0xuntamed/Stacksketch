// Checks the service catalog. Run with: npm run check:catalog
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/**
 * Returns a list of problems. An empty list means the catalog is valid.
 * `files` are the logo paths that exist, such as "logos/react.svg".
 */
export function checkCatalog({ categories, services, files }) {
  const problems = [];
  const report = (id, message) => problems.push(`${id}: ${message}`);

  const categoryIds = new Set();
  for (const { id, name } of categories) {
    if (categoryIds.has(id)) report(id, 'duplicate category id');
    if (!name) report(id, 'the category has no name');
    categoryIds.add(id);
  }

  const available = new Set(files);
  const used = new Set();
  const serviceIds = new Set();
  for (const service of services) {
    const id = service.id || '(no id)';
    if (serviceIds.has(id)) report(id, 'duplicate id');
    serviceIds.add(id);
    if (!KEBAB.test(id)) report(id, 'the id must be kebab-case');
    if (!service.name) report(id, 'no name');
    if (!Array.isArray(service.aliases)) report(id, 'aliases must be a list');
    if (!/^https:\/\//.test(service.website ?? '')) report(id, 'website must start with https://');
    if (!categoryIds.has(service.category)) report(id, `unknown category "${service.category}"`);
    if (!service.logo?.light) report(id, 'no logo');
    for (const file of Object.values(service.logo ?? {})) {
      used.add(file);
      if (!available.has(file)) report(id, `missing logo file public/${file}`);
    }
  }
  for (const file of files) {
    if (!used.has(file)) report(`public/${file}`, 'no service uses this file');
  }
  return problems;
}

function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const read = (file) => JSON.parse(readFileSync(path.join(root, 'src/catalog', file), 'utf8'));
  const logos = path.join(root, 'public/logos');
  const categories = read('categories.json');
  const services = read('services.json');
  const files = existsSync(logos) ? readdirSync(logos).map((f) => `logos/${f}`) : [];
  const problems = checkCatalog({ categories, services, files });
  if (problems.length > 0) {
    console.error(`The catalog has ${problems.length} problem(s):`);
    for (const problem of problems) console.error(`  - ${problem}`);
    process.exit(1);
  }
  console.log(
    `The catalog is valid: ${services.length} services in ${categories.length} categories.`,
  );
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
