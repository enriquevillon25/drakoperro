import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, resolve, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import ts from 'typescript';
import { importViolation, dependencyViolation } from './architecture-rules.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const docs = resolve(root, 'architecture/ddd/v0.2');
const readJson = async (path) => JSON.parse(await readFile(path, 'utf8'));
const moduleMap = await readJson(resolve(docs, 'bounded-contexts.json'));
const contexts = moduleMap.contexts.map((context) => context.slug);
const rules = (await readJson(resolve(docs, 'rules-index.json'))).rules;
const manifests = new Map();
async function files(path) {
  return (
    await Promise.all(
      (await readdir(path, { withFileTypes: true })).flatMap((entry) => {
        if (['node_modules', 'dist', '.expo'].includes(entry.name)) return [];
        const child = resolve(path, entry.name);
        return [entry.isDirectory() ? files(child) : [child]];
      }),
    )
  ).flat();
}

let checkedFiles = 0;
for (const path of [
  ...(await files(resolve(root, 'packages'))),
  ...(await files(resolve(root, 'apps'))),
]) {
  const name = relative(root, path).split(sep).join('/');
  if (!/\.(?:ts|tsx|js|cjs|mjs)$/.test(name) || name.includes('/tests/')) continue;
  const code = await readFile(path, 'utf8');
  const source = ts.createSourceFile(name, code, ts.ScriptTarget.Latest, true);
  const pure = /\/src\/(?:domain|application|contracts|presentation)\//.test(name);
  const domain = name.includes('/src/domain/');
  assert.ok(!/@ts-ignore|@ts-nocheck/.test(code), `Escape de tipos en ${name}`);
  const workspace = /^(?:packages\/(?:contexts|shared)\/[^/]+|apps\/[^/]+)\//.exec(name)?.[0];
  assert.ok(workspace, `Workspace desconocido: ${name}`);
  if (!manifests.has(workspace)) manifests.set(workspace, await readJson(resolve(root, workspace, 'package.json')));
  function check(specifier) {
    assert.equal(dependencyViolation(specifier, manifests.get(workspace)), null, `${name}: dependencia no declarada ${specifier}`);
    const violation = importViolation(name, specifier, contexts);
    assert.equal(violation, null, `${name}: ${specifier} rompe ${violation}`);
  }
  function visit(node) {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier !== undefined &&
      ts.isStringLiteral(node.moduleSpecifier)
    )
      check(node.moduleSpecifier.text);
    if (
      ts.isImportEqualsDeclaration(node) &&
      ts.isExternalModuleReference(node.moduleReference) &&
      node.moduleReference.expression &&
      ts.isStringLiteral(node.moduleReference.expression)
    )
      check(node.moduleReference.expression.text);
    if (
      ts.isImportTypeNode(node) &&
      ts.isLiteralTypeNode(node.argument) &&
      ts.isStringLiteral(node.argument.literal)
    )
      check(node.argument.literal.text);
    if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) && node.expression.text === 'require'))
    ) {
      const argument = node.arguments[0];
      if (argument && ts.isStringLiteralLike(argument)) check(argument.text);
      else assert.ok(!pure, `Importación dinámica indeterminada en ${name}`);
    }
    if (pure) assert.notEqual(node.kind, ts.SyntaxKind.AnyKeyword, `any explícito en ${name}`);
    if (domain && ts.isNewExpression(node))
      assert.notEqual(node.expression.getText(source), 'Date', `Reloj global en ${name}`);
    if (domain && ts.isCallExpression(node))
      assert.ok(
        !['Date.now', 'Math.random'].includes(node.expression.getText(source)),
        `Efecto global en ${name}`,
      );
    ts.forEachChild(node, visit);
  }
  visit(source);
  checkedFiles++;
  for (const match of code.matchAll(/\b(RN-[A-Z]+-\d{2})\b/g)) {
    assert.ok(rules[match[1]], `RN desconocida ${match[1]}`);
  }
}
const assignments = (await readJson(resolve(docs, 'rule-enforcement.json'))).rules;
assert.deepEqual(Object.keys(assignments).sort(), Object.keys(rules).sort());
for (const [id, assignment] of Object.entries(assignments)) {
  assert.equal(assignment.id, id);
  assert.equal(assignment.source, rules[id].source);
  assert.equal(assignment.sourceStatus, rules[id].record.estado ?? rules[id].record.status);
}
assert.equal(
  Object.keys((await readJson(resolve(docs, 'invariants-index.json'))).invariants).length,
  20,
);
const registry = await readJson(resolve(docs, 'sources.json'));
assert.equal(
  createHash('sha256')
    .update(await readFile(resolve(docs, 'source-state-contexts.txt')))
    .digest('hex'),
  registry.localSources.find((source) => source.mutableLiveIndex).sha256,
);
for (const name of ['rules-index.json', 'invariants-index.json']) {
  const expected = registry.localSources.find(source => source.path === `architecture/ddd/v0.1/${name}`);
  assert.ok(expected, `Falta hash fuente de ${name}`);
  assert.equal(createHash('sha256').update(await readFile(resolve(docs, name))).digest('hex'), expected.sha256, `Se alteró evidencia histórica en ${name}`);
}
for (const comparison of registry.sourceComparison) {
  if (!comparison.path.startsWith('output/ESTADO-')) assert.equal(comparison.matches, true);
}
console.log(
  `Arquitectura: ${checkedFiles} archivos, ${contexts.length} contextos, ${Object.keys(rules).length} RN/20 INV preservadas y límites respetados.`,
);
