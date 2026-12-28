import { posix } from 'node:path';
import { builtinModules } from 'node:module';

const contextSource = (path) => /^packages\/contexts\/([^/]+)\/src\//.exec(path);
const contextLayer = (path) =>
  /^packages\/contexts\/([^/]+)\/src\/(domain|application|infrastructure|presentation|contracts)\//.exec(path);
const workspacePrefix = (path) =>
  /^(?:packages\/(?:contexts|shared)\/[^/]+|apps\/[^/]+)\//.exec(path)?.[0];
const builtins = new Set(builtinModules);
const isBuiltin = (specifier) => specifier.startsWith('node:') || builtins.has(specifier);
const clientSource = (path) => /^(?:packages\/shared\/[^/]+|apps\/(?:web|mobile))\/src\//.test(path);

/** Dependencias hacia dentro; los paths son relativos a la raíz con separador '/'. */
export function importViolation(origin, specifier, contextNames) {
  const owner = contextSource(origin)?.[1] ?? null;
  const source = contextLayer(origin);
  if (owner !== null && !contextNames.includes(owner)) return 'unknown-context';
  if (owner !== null && source === null) return 'unknown-context-layer';
  const layer = source?.[2] ?? null;

  if (specifier.startsWith('.')) {
    const target = posix.normalize(posix.join(posix.dirname(origin), specifier));
    const prefix = workspacePrefix(origin);
    if (prefix !== undefined && !target.startsWith(prefix)) return 'relative-cross-package';
    if (source !== null) {
      const destination = contextLayer(target);
      if (destination === null || destination[1] !== owner) return 'outside-context';
      const allowed = {
        domain: ['domain'],
        contracts: ['contracts'],
        application: ['application', 'domain', 'contracts'],
        infrastructure: ['infrastructure', 'application', 'domain', 'contracts'],
        presentation: ['presentation', 'application', 'contracts'],
      };
      if (!allowed[layer].includes(destination[2])) return 'outward-layer-dependency';
    }
    return null;
  }

  if (layer === 'domain' || layer === 'contracts') return 'impure-domain-or-contract';
  if (clientSource(origin) && isBuiltin(specifier)) return 'server-api-in-frontend';
  const target = /^@drako\/([^/]+)(?:\/(.*))?$/.exec(specifier);
  if (target !== null) {
    const [, name, entry = ''] = target;
    if (owner !== null) {
      if (name === owner) return 'use-local-layer-import';
      return contextNames.includes(name) && entry === 'contracts' ? null : 'private-context-dependency';
    }
    if (origin.startsWith('packages/shared/ui/')) return 'ui-must-not-depend-on-app-or-domain';
    if (contextNames.includes(name)) {
      if (['contracts', 'presentation'].includes(entry)) return null;
      // Solo un host de confianza futuro puede componer casos de uso/adaptadores.
      if (!clientSource(origin) && origin.includes('/composition/') && ['application', 'infrastructure'].includes(entry)) return null;
      return 'private-context-dependency';
    }
    return ['ui', 'frontend'].includes(name) ? null : 'unknown-workspace';
  }
  if (layer === 'application' || layer === 'presentation') return 'framework-in-inner-layer';
  return null;
}

/** Detecta imports que funcionan por hoisting pero no están declarados en su workspace. */
export function dependencyViolation(specifier, manifest) {
  if (specifier.startsWith('.') || isBuiltin(specifier)) return null;
  const parts = specifier.split('/');
  const packageName = specifier.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0];
  const declared = { ...manifest.dependencies, ...manifest.devDependencies, ...manifest.peerDependencies };
  return Object.hasOwn(declared, packageName) ? null : 'undeclared-dependency';
}
