#!/usr/bin/env node
// Checks the module and template rules that oxlint and angular-eslint cannot
// express. Run from the repo root: node .github/scripts/check-boundaries.mjs
//
// Template rules (Examples App templates and inline templates):
//   R1  no two-way [(ngModel)]
//   R2  a control's `name`, with its enclosing ngModelGroup names, equals the
//       Field Path that its [ngModel] binding reads
//   R3  a Child Form Component (its template has ngModelGroup and no <form>
//       ancestor) lists vestFormsViewProviders in viewProviders
// Template rule (library templates):
//   R4  no role="alert" on library templates; field messages use role="status"
// Import rule (non-spec library source):
//   R5  imports only packages that package.json declares as peer or runtime
//       dependencies
// Docs rule (public API):
//   R6  every runtime export of the public API is named in docs/ or a README
//
// The module-boundary rules (consumers import 'ngx-vest-forms' only, utils do
// not import directives or components, no import cycle) live in
// oxlint.config.ts.
//
// Controls whose name, group or binding is dynamic cannot be read statically.
// They are skipped and counted in the output, not guessed.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  BindingType,
  parseTemplate,
  TmplAstElement,
  TmplAstTemplate,
} from '@angular/compiler';
import ts from 'typescript';

export const RULE = {
  twoWay: 'no-two-way-ngmodel',
  fieldPath: 'field-path-matches-binding',
  viewProviders: 'child-form-view-providers',
  libraryAlert: 'library-no-role-alert',
  declaredImport: 'library-declared-imports',
  documentedExport: 'public-export-documented',
};

const MESSAGES = {
  [RULE.twoWay]: (location) =>
    `${location}: [(ngModel)] is not used in the Examples App. Replace it with a one-way [ngModel] binding; the form directive owns the value.`,
  [RULE.libraryAlert]: () =>
    'Library templates must not use role="alert". Use role="status" with aria-live="polite" for field messages. Keep role="alert" for a form-level summary that the app renders itself.',
  [RULE.declaredImport]: (spec) =>
    `Import of "${spec}" is not declared. Add it to peerDependencies or dependencies in packages/ngx-vest-forms/package.json, or import the value from a package the library already declares.`,
};

const SKIP_KEYS = new Set([
  'sourceSpan',
  'startSourceSpan',
  'endSourceSpan',
  'keySpan',
  'nameSpan',
  'valueSpan',
  'i18n',
  'value',
]);

// Reads `root().a?.b` as ['a', 'b'] and rejects anything else (index access,
// calls with arguments, pipes, ternaries).
const PATH_EXPRESSION =
  /^\s*[A-Za-z_$][\w$]*(?:\(\s*\))?((?:\s*\??\.\s*[A-Za-z_$][\w$]*)*)\s*$/;

export function bindingSegments(expression) {
  const match = PATH_EXPRESSION.exec(expression);
  if (!match) return null;
  const segments = match[1].split(/\s*\??\.\s*/).filter(Boolean);
  return segments.length > 0 ? segments : null;
}

/** A key of a static object literal, bare or quoted, followed by `valuePattern`. */
function optionKey(key, valuePattern) {
  return new RegExp(`(?:(?<![\\w$'"])${key}|'${key}'|"${key}")\\s*:${valuePattern}`);
}

function attributeNamed(node, name) {
  const bound = node.inputs?.find((input) => input.name === name);
  if (bound) return { dynamic: true, bound, text: bound.valueSpan?.toString() ?? '' };
  const literal = node.attributes?.find((attr) => attr.name === name);
  if (literal) return { dynamic: false, literal, text: literal.value };
  return undefined;
}

function childNodes(node) {
  const out = [];
  for (const key of Object.keys(node)) {
    if (SKIP_KEYS.has(key)) continue;
    const value = node[key];
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item && typeof item === 'object' && 'sourceSpan' in item) out.push(item);
      }
    } else if (value && typeof value === 'object' && 'sourceSpan' in value) {
      out.push(value);
    }
  }
  return out;
}

/**
 * Analyzes one Angular template. `lineOffset` shifts line numbers for inline
 * templates, which start inside a TypeScript file.
 */
export function analyzeTemplate(source, fileName, lineOffset = 0) {
  const violations = [];
  const stats = {
    controls: 0,
    checked: 0,
    skipped: { dynamicName: 0, dynamicGroup: 0, notAPropertyPath: 0, standalone: 0 },
    hasGroupWithoutForm: false,
    groupLines: [],
  };
  const parsed = parseTemplate(source, fileName, { preserveWhitespaces: false });
  for (const error of parsed.errors ?? []) {
    violations.push({
      rule: 'template-parse',
      line: lineOffset + (error.span?.start.line ?? 0) + 1,
      message: `${fileName}: template does not parse: ${error.msg}`,
    });
  }
  const lineOf = (node) => lineOffset + node.sourceSpan.start.line + 1;

  function visit(node, groups, insideForm) {
    const isElement = node instanceof TmplAstElement;
    const isTemplate = node instanceof TmplAstTemplate;
    if (isElement || isTemplate) {
      const twoWay = (node.inputs ?? []).find(
        (input) => input.name === 'ngModel' && input.type === BindingType.TwoWay,
      );
      if (twoWay) {
        const line = lineOf(node);
        violations.push({
          rule: RULE.twoWay,
          line,
          message: MESSAGES[RULE.twoWay](`${fileName}:${line}`),
        });
      }
    }

    let childGroups = groups;
    const childInsideForm = insideForm || (isElement && node.name === 'form');
    // An explicit <ng-template ngModelGroup> holds a group too. A structural
    // directive (*ngIf) also makes a template node, which copies the
    // element's attributes; the element reads its own group.
    if (isElement || (isTemplate && node.tagName === 'ng-template')) {
      const group = attributeNamed(node, 'ngModelGroup');
      if (group) {
        stats.groupLines.push(lineOf(node));
        if (!insideForm) stats.hasGroupWithoutForm = true;
        childGroups = [...groups, group.dynamic ? { dynamic: true } : { dynamic: false, name: group.text }];
      }
    }
    if (isElement) checkControl(node, groups);
    for (const child of childNodes(node)) {
      visit(child, childGroups, childInsideForm);
    }
  }

  function checkControl(node, groups) {
    const model = attributeNamed(node, 'ngModel');
    if (!model) return;
    stats.controls += 1;
    const line = lineOf(node);
    const options = attributeNamed(node, 'ngModelOptions');
    if (options && optionKey('standalone', '\\s*true\\b').test(options.text)) {
      stats.skipped.standalone += 1;
      return;
    }
    if (!model.dynamic) {
      stats.skipped.notAPropertyPath += 1;
      return;
    }
    // [ngModelOptions]="{ name: '...' }" overrides the name attribute.
    const optionsName = options
      ? optionKey('name', `\\s*(?:'([^']*)'|"([^"]*)"|(\\S))`).exec(options.text)
      : null;
    const name = optionsName
      ? optionsName[3] !== undefined
        ? { dynamic: true }
        : { dynamic: false, text: optionsName[1] ?? optionsName[2] }
      : attributeNamed(node, 'name');
    if (name?.dynamic) {
      stats.skipped.dynamicName += 1;
      return;
    }
    if (groups.some((group) => group.dynamic)) {
      stats.skipped.dynamicGroup += 1;
      return;
    }
    const segments = bindingSegments(model.text);
    if (!segments) {
      stats.skipped.notAPropertyPath += 1;
      return;
    }
    if (!name) {
      violations.push({
        rule: RULE.fieldPath,
        line,
        message: `${fileName}:${line}: this [ngModel] control has no name. Add name="..." equal to its Field Path, which the binding reads as "${segments.join('.')}" (the root call is not part of the path). For a control outside the form, add [ngModelOptions]="{ standalone: true }" instead.`,
      });
      return;
    }
    stats.checked += 1;
    const expected = [...groups.map((group) => group.name), name.text];
    // Element by element: Angular registers a dotted name as one key, so
    // name="address.street" with no group is not the path address.street.
    if (expected.length !== segments.length || expected.some((segment, i) => segment !== segments[i])) {
      violations.push({
        rule: RULE.fieldPath,
        line,
        message: `${fileName}:${line}: the Field Path of this control is "${expected.join('.')}" (ngModelGroup names plus name="${name.text}"), but [ngModel] reads "${segments.join('.')}". Change name or the ngModelGroup so they spell "${segments.join('.')}", or change the binding to match.`,
      });
    }
  }

  for (const node of parsed.nodes) visit(node, [], false);
  return { violations, stats };
}

/**
 * Lists the Angular components in a TypeScript file. Returns the class name,
 * its template (inline text or templateUrl), and the identifiers in
 * viewProviders.
 */
export function findComponents(sourceText, fileName) {
  const sourceFile = ts.createSourceFile(fileName, sourceText, ts.ScriptTarget.Latest, true);
  const components = [];
  const visitTs = (node) => {
    if (ts.isClassDeclaration(node)) {
      const decorator = (ts.canHaveDecorators(node) ? ts.getDecorators(node) : [])?.find(
        (dec) => ts.isCallExpression(dec.expression) && dec.expression.expression.getText() === 'Component',
      );
      if (decorator) {
        const config = decorator.expression.arguments[0];
        const component = {
          className: node.name?.getText() ?? '(anonymous)',
          line: sourceFile.getLineAndCharacterOfPosition(node.getStart()).line + 1,
          template: undefined,
          templateUrl: undefined,
          viewProviders: [],
          hasViewProviders: false,
        };
        if (config && ts.isObjectLiteralExpression(config)) {
          for (const prop of config.properties) {
            if (!ts.isPropertyAssignment(prop)) continue;
            const key = prop.name.getText();
            const value = prop.initializer;
            if (key === 'template' && (ts.isStringLiteral(value) || ts.isNoSubstitutionTemplateLiteral(value))) {
              component.template = {
                text: value.text,
                line: sourceFile.getLineAndCharacterOfPosition(value.getStart()).line + 1,
              };
            }
            if (key === 'templateUrl' && ts.isStringLiteral(value)) component.templateUrl = value.text;
            if (key === 'viewProviders') {
              component.hasViewProviders = true;
              // `[vestFormsViewProviders]`, `[...vestFormsViewProviders]` and the
              // bare identifier all provide the same entries.
              const elements = ts.isArrayLiteralExpression(value) ? value.elements : [value];
              component.viewProviders = elements.map((element) =>
                (ts.isSpreadElement(element) ? element.expression : element).getText(),
              );
            }
          }
        }
        components.push(component);
      }
    }
    ts.forEachChild(node, visitTs);
  };
  visitTs(sourceFile);
  return components;
}

/** Returns every module specifier the file imports, with its line. */
export function importSpecifiers(sourceText, fileName) {
  const sourceFile = ts.createSourceFile(fileName, sourceText, ts.ScriptTarget.Latest, true);
  const found = [];
  const add = (node, literal) => {
    found.push({
      specifier: literal.text,
      line: sourceFile.getLineAndCharacterOfPosition(node.getStart()).line + 1,
    });
  };
  const visitTs = (node) => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
      add(node, node.moduleSpecifier);
    } else if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments[0] &&
      ts.isStringLiteral(node.arguments[0])
    ) {
      add(node, node.arguments[0]);
    }
    ts.forEachChild(node, visitTs);
  };
  visitTs(sourceFile);
  return found;
}

/** Package name of a module specifier, or null for relative and path imports. */
export function packageNameOf(specifier) {
  if (specifier.startsWith('.') || specifier.startsWith('/')) return null;
  const parts = specifier.split('/');
  return specifier.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0];
}

export function undeclaredImports(sourceText, fileName, declared) {
  return importSpecifiers(sourceText, fileName).flatMap(({ specifier, line }) => {
    const pkg = packageNameOf(specifier);
    // The library's own name is not declared either: a self-import resolves to
    // the installed package, not to the workspace source.
    if (pkg === null || declared.has(pkg)) return [];
    return [{ rule: RULE.declaredImport, line, message: `${fileName}:${line}: ${MESSAGES[RULE.declaredImport](specifier)}` }];
  });
}

/** R6. The runtime exports that no doc names as a whole word. */
/**
 * The runtime (non-type) names that an entry point exports, read from its
 * export declarations. A `type` re-export leaves nothing at runtime.
 */
export function runtimeExportNames(sourceText, fileName) {
  const sourceFile = ts.createSourceFile(fileName, sourceText, ts.ScriptTarget.Latest, true);
  const names = [];
  for (const statement of sourceFile.statements) {
    if (ts.isExportDeclaration(statement)) {
      if (statement.isTypeOnly) continue;
      if (!statement.exportClause || !ts.isNamedExports(statement.exportClause)) {
        throw new Error(`${fileName}: \`export *\` hides its names from the docs check. List the exports by name.`);
      }
      for (const element of statement.exportClause.elements) {
        if (!element.isTypeOnly) names.push(element.name.text);
      }
    } else if (
      ts.canHaveModifiers(statement) &&
      ts.getModifiers(statement)?.some((mod) => mod.kind === ts.SyntaxKind.ExportKeyword) &&
      !ts.isInterfaceDeclaration(statement) &&
      !ts.isTypeAliasDeclaration(statement)
    ) {
      if (ts.isVariableStatement(statement)) {
        for (const declaration of statement.declarationList.declarations) names.push(declaration.name.getText());
      } else if (statement.name) {
        names.push(statement.name.getText());
      }
    }
  }
  return names;
}

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function undocumentedExports(exportNames, docsText) {
  return exportNames
    // Not \b: `$` is an identifier character but not a word character.
    .filter((name) => !new RegExp(`(?<![\\w$])${escapeRegExp(name)}(?![\\w$])`).test(docsText))
    .map((name) => ({
      rule: RULE.documentedExport,
      message: `${name} is a public export that no doc names. Describe it in docs/ or in a README under packages/ngx-vest-forms (a utility goes in src/lib/utils/README.md), or remove it from public-api.ts.`,
    }));
}

const EXCLUDED_DIRS = new Set(['node_modules', 'dist', '.angular', '.nx', 'coverage', '.worktrees', '.git']);

/**
 * R3. Each entry is a template with ngModelGroup and no <form>, with the
 * component that owns it (or undefined). The owner must list
 * vestFormsViewProviders.
 */
export function childFormViolations(entries, relPath = (file) => file) {
  return entries.flatMap(({ file, line, owner }) => {
    if (!owner) {
      return [
        {
          rule: RULE.viewProviders,
          line,
          message: `${relPath(file)}:${line}: this template has ngModelGroup and no <form>, but no component uses it. Give the template to a component that lists vestFormsViewProviders, or wrap the group in a <form>.`,
        },
      ];
    }
    const { component } = owner;
    if (component.viewProviders.includes('vestFormsViewProviders')) return [];
    return [
      {
        rule: RULE.viewProviders,
        line: component.line,
        message: `${relPath(owner.file)}:${component.line}: ${component.className} is a Child Form Component (its template has ngModelGroup and no <form>). Add vestFormsViewProviders to its viewProviders, for example viewProviders: [vestFormsViewProviders].`,
      },
    ];
  });
}

/** R4. Every role="alert" on a library template, comments excluded by the parser. */
export function roleAlertViolations(source, fileName, lineOffset = 0) {
  const parsed = parseTemplate(source, fileName, { preserveWhitespaces: false });
  const hits = [];
  const walk = (node) => {
    if (node instanceof TmplAstElement) {
      const attr = node.attributes.find((a) => a.name === 'role' && a.value === 'alert');
      if (attr) hits.push(lineOffset + node.sourceSpan.start.line + 1);
    }
    for (const child of childNodes(node)) walk(child);
  };
  parsed.nodes.forEach(walk);
  return hits.map((line) => ({
    rule: RULE.libraryAlert,
    file: fileName,
    line,
    message: `${fileName}:${line}: ${MESSAGES[RULE.libraryAlert]()}`,
  }));
}

function listFiles(dir, predicate, out = []) {
  for (const entry of readdirSync(dir)) {
    if (EXCLUDED_DIRS.has(entry)) continue;
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) listFiles(full, predicate, out);
    else if (predicate(full)) out.push(full);
  }
  return out;
}

const isSpecLike = (file) =>
  /\.(spec|stories)\.ts$/.test(file) || /[\\/]testing[\\/]/.test(file) || /[\\/]test-setup[^\\/]*\.ts$/.test(file);

function runRepoChecks(root) {
  const rel = (file) => path.relative(root, file).split(path.sep).join('/');
  const problems = [];
  const counts = { templates: 0, controls: 0, checked: 0, components: 0, childForms: 0, libraryFiles: 0, libraryImports: 0, publicExports: 0 };
  const skipped = { dynamicName: 0, dynamicGroup: 0, notAPropertyPath: 0, standalone: 0 };

  const examplesDir = path.join(root, 'apps/examples/src');
  const examplesTs = listFiles(examplesDir, (f) => f.endsWith('.ts') && !f.endsWith('.spec.ts'));
  const examplesHtml = listFiles(examplesDir, (f) => f.endsWith('.html'));

  // The component that owns each template: a templateUrl maps to its file, and
  // an inline template is owned by its own component.
  const ownerByTemplate = new Map();
  const inlineTemplates = [];
  for (const file of examplesTs) {
    for (const component of findComponents(readFileSync(file, 'utf8'), file)) {
      counts.components += 1;
      if (component.templateUrl) {
        ownerByTemplate.set(path.resolve(path.dirname(file), component.templateUrl), { file, component });
      } else if (component.template) {
        inlineTemplates.push({ file, component });
      }
    }
  }

  const childFormTemplates = [];
  const analyzeOne = (file, text, lineOffset, owner) => {
    const { violations, stats } = analyzeTemplate(text, rel(file), lineOffset);
    counts.templates += 1;
    counts.controls += stats.controls;
    counts.checked += stats.checked;
    for (const key of Object.keys(skipped)) skipped[key] += stats.skipped[key];
    problems.push(...violations);
    if (stats.hasGroupWithoutForm) {
      childFormTemplates.push({ file, line: stats.groupLines[0], owner });
    }
  };

  for (const file of examplesHtml) {
    analyzeOne(file, readFileSync(file, 'utf8'), 0, ownerByTemplate.get(file));
  }
  for (const { file, component } of inlineTemplates) {
    analyzeOne(file, component.template.text, component.template.line - 1, { file, component });
  }

  // R3
  counts.childForms = childFormTemplates.length;
  problems.push(...childFormViolations(childFormTemplates, rel));

  // R4: library templates.
  const libDir = path.join(root, 'packages/ngx-vest-forms/src/lib');
  const libHtml = listFiles(libDir, (f) => f.endsWith('.html'));
  const libTsTemplates = listFiles(libDir, (f) => f.endsWith('.ts') && !isSpecLike(f)).flatMap((file) =>
    findComponents(readFileSync(file, 'utf8'), file)
      .filter((component) => component.template)
      .map((component) => ({ file, component })),
  );
  const libAlerts = [
    ...libHtml.flatMap((file) => roleAlertViolations(readFileSync(file, 'utf8'), rel(file), 0)),
    ...libTsTemplates.flatMap(({ file, component }) =>
      roleAlertViolations(component.template.text, rel(file), component.template.line - 1),
    ),
  ];
  problems.push(...libAlerts);

  // R5: declared packages.
  const pkg = JSON.parse(readFileSync(path.join(root, 'packages/ngx-vest-forms/package.json'), 'utf8'));
  const declared = new Set([
    ...Object.keys(pkg.peerDependencies ?? {}),
    ...Object.keys(pkg.dependencies ?? {}),
  ]);
  // The entry points (public-api.ts, internal-public-api.ts) sit above lib/.
  const libTs = listFiles(path.dirname(libDir), (f) => f.endsWith('.ts') && !isSpecLike(f));
  for (const file of libTs) {
    counts.libraryFiles += 1;
    const text = readFileSync(file, 'utf8');
    counts.libraryImports += importSpecifiers(text, file).length;
    problems.push(...undeclaredImports(text, rel(file), declared));
  }

  // R6: public exports named in the docs, read from the entry point itself.
  // Migration guides and ADRs describe the past, so they do not count as
  // documentation of the current API.
  const publicApi = path.join(root, 'packages/ngx-vest-forms/src/public-api.ts');
  const exportNames = runtimeExportNames(readFileSync(publicApi, 'utf8'), publicApi);
  const docFiles = [
    path.join(root, 'README.md'),
    ...listFiles(path.join(root, 'docs'), (f) => f.endsWith('.md') && !/[\\/](migration|adr)[\\/]/.test(f)),
    ...listFiles(path.join(root, 'packages/ngx-vest-forms'), (f) => f.endsWith('.md')),
  ];
  counts.publicExports = exportNames.length;
  problems.push(...undocumentedExports(exportNames, docFiles.map((f) => readFileSync(f, 'utf8')).join('\n')));

  return { problems, counts, skipped };
}

function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  const { problems, counts, skipped } = runRepoChecks(root);
  const skippedTotal = Object.values(skipped).reduce((sum, n) => sum + n, 0);
  console.log(
    `Examples templates: ${counts.templates} templates, ${counts.controls} [ngModel] controls, ${counts.checked} checked against their Field Path.`,
  );
  console.log(
    `  skipped ${skippedTotal}: dynamic name ${skipped.dynamicName}, inside dynamic ngModelGroup ${skipped.dynamicGroup}, binding not a property path ${skipped.notAPropertyPath}, standalone ${skipped.standalone}.`,
  );
  console.log(`Components scanned: ${counts.components}, of which ${counts.childForms} Child Form Components. Library source files checked for imports: ${counts.libraryFiles} (${counts.libraryImports} imports). Public exports checked against the docs: ${counts.publicExports}.`);
  if (problems.length > 0) {
    console.error(`\ncheck-boundaries: ${problems.length} violation(s)`);
    for (const problem of problems) console.error(`  ${problem.message}`);
    process.exitCode = 1;
  } else {
    console.log('check-boundaries: no violations.');
  }
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  main();
}
