import type { TSESLint, TSESTree } from '@typescript-eslint/utils';
import { ESLintUtils } from '@typescript-eslint/utils';

import { readPath } from './read_field.ts';

const createRule = ESLintUtils.RuleCreator(() => 'docs/lint-policy.md');

const ruleOptions: [] = [];
type ClassJob =
  | { op: 'eval'; node: TSESTree.Node | null }
  | { op: 'concat' }
  | { op: 'product' }
  | { op: 'template'; quasis: string[]; count: number };

function combineClasses({
  job,
  values,
  jobs,
}: {
  job: ClassJob;
  values: string[][];
  jobs: ClassJob[];
}): { jobs: ClassJob[]; values: string[][] } | null {
  if (job.op === 'concat' || job.op === 'product') {
    const right = values.at(-1) ?? [];
    const left = values.at(-2) ?? [];
    const combined =
      job.op === 'concat' ? left.concat(right) : left.flatMap((part) => right.map((value) => part + value));
    const rest = values.slice(0, -2);

    return { jobs, values: rest.concat([combined]) };
  }
  if (job.op !== 'template') {
    return null;
  }
  const count = job.count;
  const parts = count === 0 ? [] : values.slice(-count);
  const quasis = job.quasis;
  const folded = parts.reduce(
    (current: string[], expressionValues, index) => {
      const suffix = quasis[index + 1] ?? '';

      return current.flatMap((part) => expressionValues.map((value) => part + value + suffix));
    },
    [quasis[0] ?? ''],
  );
  const rest = count === 0 ? values : values.slice(0, -count);

  return { jobs, values: rest.concat([folded]) };
}

function expandClass({
  current,
  jobs,
  values,
}: {
  current: TSESTree.Node | null;
  jobs: ClassJob[];
  values: string[][];
}): { jobs: ClassJob[]; values: string[][] } {
  if (current === null) {
    return { jobs, values: values.concat([[]]) };
  }
  if (current.type === 'Literal' && ['string', 'number', 'boolean'].includes(typeof current.value)) {
    return { jobs, values: values.concat([[String(current.value)]]) };
  }
  if (current.type === 'JSXExpressionContainer') {
    return { jobs: [{ op: 'eval', node: current.expression }, ...jobs], values };
  }
  if (current.type === 'ConditionalExpression') {
    return {
      jobs: [
        { op: 'eval', node: current.consequent },
        { op: 'eval', node: current.alternate },
        { op: 'concat' },
        ...jobs,
      ],
      values,
    };
  }
  if (current.type === 'TemplateLiteral') {
    const quasis2 = current.quasis;
    const quasis = quasis2.map((entry) => readPath({ value: entry, first: 'value', second: 'cooked' }) ?? '');
    const expressions = current.expressions;
    const expressionJobs: ClassJob[] = expressions.map((expression) => ({ op: 'eval', node: expression }));
    const templateJob: ClassJob = { op: 'template', quasis, count: expressionJobs.length };

    return { jobs: [...expressionJobs, templateJob, ...jobs], values };
  }
  if (current.type === 'BinaryExpression' && current.operator === '+') {
    return {
      jobs: [{ op: 'eval', node: current.left }, { op: 'eval', node: current.right }, { op: 'product' }, ...jobs],
      values,
    };
  }

  return { jobs, values: values.concat([[]]) };
}

function stepClasses(state: { jobs: ClassJob[]; values: string[][] }): { jobs: ClassJob[]; values: string[][] } {
  const queued = state.jobs;
  const values = state.values;
  const job = queued[0];
  if (job === undefined) {
    return state;
  }
  const jobs = queued.slice(1);
  const combined = combineClasses({ job, values, jobs });
  if (combined !== null) {
    return combined;
  }
  if (job.op !== 'eval') {
    return { jobs, values };
  }

  return expandClass({ current: job.node, jobs, values });
}

function readClasses(node: TSESTree.Node | null): string[] {
  const steps = Array.from({ length: 128 });
  const finished = steps.reduce(stepClasses, { jobs: [{ op: 'eval', node }], values: [] });
  const values = finished.values;

  return values[0] ?? [];
}

export const presentationRules = {
  'static-tailwind': createRule({
    name: 'static-tailwind',
    meta: {
      docs: { description: 'Enforce the documented authored-code convention.' },
      type: 'suggestion',
      schema: [],
      messages: {
        margin: 'Use parent gap or padding instead of margins, including responsive and negative margins.',
        spacing: 'Use even-numbered Tailwind spacing increments.',
        redundant:
          'Remove a provably redundant default-breakpoint class with the same static utility and no intervening overlapping override.',
      },
      defaultOptions: ruleOptions,
    },
    create(context) {
      return {
        JSXAttribute(node) {
          const name2 = node.name;
          const name3 = node.name;
          if (name2.type !== 'JSXIdentifier' || name3.name !== 'className') {
            return;
          }
          readClasses(node.value).forEach((classes) => {
            reportClassIssues({ context, node, classes });
          });
        },
      };
    },
  }),
  'used-react-props': createRule({
    name: 'used-react-props',
    meta: {
      docs: { description: 'Enforce the documented authored-code convention.' },
      type: 'suggestion',
      schema: [],
      messages: { unused: 'Remove the unused authored React prop field {{name}} or read it in the component.' },
      defaultOptions: ruleOptions,
    },
    create(context) {
      return {
        'FunctionDeclaration, FunctionExpression, ArrowFunctionExpression'(
          node: TSESTree.FunctionDeclaration | TSESTree.FunctionExpression | TSESTree.ArrowFunctionExpression,
        ) {
          reportUnusedProps({ context, node });
        },
      };
    },
  }),
  'no-imperative-handle': createRule({
    name: 'no-imperative-handle',
    meta: {
      docs: { description: 'Reject useImperativeHandle.' },
      type: 'problem',
      schema: [],
      messages: { handle: 'Refactor the component and use state instead of useImperativeHandle.' },
      defaultOptions: ruleOptions,
    },
    create(context) {
      return {
        CallExpression(node: TSESTree.CallExpression) {
          if (hookName(node) === 'useImperativeHandle') {
            context.report({ node, messageId: 'handle' });
          }
        },
      };
    },
  }),
  'dom-ref': createRule({
    name: 'dom-ref',
    meta: {
      docs: { description: 'Allow useRef only for a DOM element.' },
      type: 'problem',
      schema: [],
      messages: { ref: 'useRef is only for a DOM element. Pass the ref to JSX or type it as an element.' },
      defaultOptions: ruleOptions,
    },
    create(context) {
      return {
        CallExpression(node: TSESTree.CallExpression) {
          reportUseRef({ context, node });
        },
      };
    },
  }),
  'mutation-state': createRule({
    name: 'mutation-state',
    meta: {
      docs: { description: 'Reject a useState flag for an in-progress action.' },
      type: 'suggestion',
      schema: [],
      messages: { mutation: 'Use a React Query mutation instead of this useState flag.' },
      defaultOptions: ruleOptions,
    },
    create(context) {
      return {
        VariableDeclarator(node: TSESTree.VariableDeclarator) {
          reportPendingFlag({ context, node });
        },
      };
    },
  }),
};

type ClassContext = TSESLint.RuleContext<'margin' | 'spacing' | 'redundant', []>;
type PropContext = TSESLint.RuleContext<'unused', []>;
type ComponentNode = TSESTree.FunctionDeclaration | TSESTree.FunctionExpression | TSESTree.ArrowFunctionExpression;
type ParserServices = ReturnType<typeof ESLintUtils.getParserServices>;
interface ResponsiveEntry {
  token: string;
  utility: string;
  rank: number;
}

function displayUtilities(): readonly string[] {
  return [
    'block',
    'inline',
    'inline-block',
    'flex',
    'inline-flex',
    'grid',
    'inline-grid',
    'hidden',
    'contents',
    'flow-root',
    'table',
    'inline-table',
    'table-row',
    'table-cell',
    'table-caption',
    'table-row-group',
    'table-column',
    'table-column-group',
    'table-header-group',
    'table-footer-group',
    'list-item',
  ];
}

function spacingEffects(spacing: RegExpExecArray): string[] {
  const directions: Partial<Record<string, string[]>> = {
    '': ['t', 'r', 'b', 'l', 's', 'e'],
    x: ['r', 'l', 's', 'e'],
    y: ['t', 'b'],
    t: ['t'],
    r: ['r'],
    b: ['b'],
    l: ['l'],
    s: ['s', 'r', 'l'],
    e: ['e', 'r', 'l'],
  };

  return (directions[spacing.at(2) ?? ''] ?? []).map((direction) => `${spacing.at(1) ?? ''}-${direction}`);
}

function effectsFor(utility: string): string[] {
  const spacing = /^(p|m)([trblxyse]?)-/.exec(utility);
  if (spacing) {
    return spacingEffects(spacing);
  }
  if (/^gap-/.test(utility)) {
    return utility.startsWith('gap-x-') ? ['gap-x'] : utility.startsWith('gap-y-') ? ['gap-y'] : ['gap-x', 'gap-y'];
  }
  if (displayUtilities().includes(utility)) {
    return ['display'];
  }
  if (utility.startsWith('size-')) {
    return ['w', 'h'];
  }
  if (utility === 'container') {
    return ['w', 'max-w'];
  }
  if (/^flex-(row|col)(-reverse)?$/.test(utility)) {
    return ['flex-direction'];
  }
  if (/^flex-/.test(utility)) {
    return ['flex-grow', 'flex-shrink', 'flex-basis'];
  }
  // Unknown utilities may overlap supported effects; they disable redundancy proofs.
  const prefix = /^(w|min-w|max-w|h|min-h|max-h|grid-cols|items|justify)-/.exec(utility)?.[1];

  return prefix !== undefined ? [prefix] : [];
}

function reportSpacing({
  context,
  node,
  tokens,
}: {
  context: ClassContext;
  node: TSESTree.JSXAttribute;
  tokens: string[];
}) {
  tokens.forEach((token) => {
    const utility = token.split(':').at(-1)?.replace(/^!|!$/g, '') ?? '';
    if (/^-?m[trblxyse]?-/.test(utility)) {
      context.report({ node, messageId: 'margin' });
    }
    const value = /^-?(?:gap(?:-[xy])?|[mp][trblxyse]?)-(\d+(?:\.\d+)?)$/.exec(utility)?.[1];
    if (value !== undefined && Number(value) % 2 !== 0) {
      context.report({ node, messageId: 'spacing' });
    }
  });
}

function responsiveEntries(tokens: string[]): ResponsiveEntry[] {
  return tokens
    .map((token) => {
      const breakpoints = ['', 'sm', 'md', 'lg', 'xl', '2xl'];
      const parts = token.split(':');
      const breakpoint = parts.length === 1 ? '' : parts.length === 2 ? (parts[0] ?? '') : 'unsupported';

      return { token, utility: parts.at(-1) ?? '', rank: breakpoints.indexOf(breakpoint) };
    })
    .filter((entry) => entry.rank >= 0)
    .sort((left, right) => left.rank - right.rank);
}

function sharesEffect({ utility, effects }: { utility: string; effects: string[] }) {
  return effectsFor(utility).some((effect) => effects.includes(effect));
}

function isRedundant({
  entry,
  index,
  responsive,
}: {
  entry: ResponsiveEntry;
  index: number;
  responsive: ResponsiveEntry[];
}) {
  const utility2 = entry.utility;
  const utility3 = entry.utility;
  if (entry.rank === 0 || utility2.includes('[') || utility3.includes('!')) {
    return false;
  }
  const effects = effectsFor(entry.utility);
  if (effects.length === 0) {
    return false;
  }
  const previous = responsive
    .slice(0, index)
    .filter((candidate) => candidate.rank < entry.rank && sharesEffect({ utility: candidate.utility, effects }));
  const latest = previous.at(-1);

  return (
    latest?.utility === entry.utility &&
    !previous.some((candidate) => candidate.rank === latest.rank && candidate.utility !== latest.utility) &&
    !responsive.some(
      (candidate) =>
        candidate.rank === entry.rank && candidate !== entry && sharesEffect({ utility: candidate.utility, effects }),
    )
  );
}

function reportRedundant({
  context,
  node,
  tokens,
}: {
  context: ClassContext;
  node: TSESTree.JSXAttribute;
  tokens: string[];
}) {
  const responsive = responsiveEntries(tokens);
  if (
    responsive.length !== tokens.length ||
    tokens.some((token) => token.includes('[') || token.includes('!')) ||
    responsive.some((entry) => effectsFor(entry.utility).length === 0)
  ) {
    return;
  }
  responsive.forEach((entry, index) => {
    if (isRedundant({ entry, index, responsive })) {
      context.report({ node, messageId: 'redundant' });
    }
  });
}

function reportClassIssues({
  context,
  node,
  classes,
}: {
  context: ClassContext;
  node: TSESTree.JSXAttribute;
  classes: string;
}) {
  const tokens = classes.trim().split(/\s+/);
  reportSpacing({ context, node, tokens });
  reportRedundant({ context, node, tokens });
}

function readComponentName(node: ComponentNode): string | null {
  if (node.type === 'FunctionDeclaration') {
    const id2 = node.id;

    return id2?.name ?? null;
  }
  const parent2 = node.parent;
  if (parent2.type !== 'VariableDeclarator') {
    return null;
  }
  const id3 = parent2.id;

  return id3.type === 'Identifier' ? id3.name : null;
}

function presentationFields({ parameter, services }: { parameter: TSESTree.Node; services: ParserServices }) {
  const program2 = services.program;
  if (program2 === null) {
    return [];
  }
  const checker = program2.getTypeChecker();
  const esTreeNodeToTSNodeMap2 = services.esTreeNodeToTSNodeMap;
  const type = checker.getTypeAtLocation(esTreeNodeToTSNodeMap2.get(parameter));

  return type.getProperties().filter((field) => {
    const declarations2 = field.declarations;

    return (
      declarations2?.some((declaration) => {
        const fileName = declaration.getSourceFile().fileName;

        return /\/src\/presentation\//.test(fileName);
      }) === true
    );
  });
}

function reportUnusedNames({
  context,
  node,
  names,
  fields,
}: {
  context: PropContext;
  node: TSESTree.Node;
  names: string[];
  fields: ReturnType<typeof presentationFields>;
}) {
  fields
    .filter((field) => !names.includes(field.name))
    .forEach((field) => {
      context.report({ node, messageId: 'unused', data: { name: field.name } });
    });
}

function reportUnusedPattern({
  context,
  parameter,
  fields,
}: {
  context: PropContext;
  parameter: TSESTree.ObjectPattern;
  fields: ReturnType<typeof presentationFields>;
}) {
  const properties2 = parameter.properties;
  if (properties2.some((property) => property.type === 'RestElement')) {
    return;
  }
  const properties3 = parameter.properties;
  const used = properties3.flatMap((property) => {
    if (property.type !== 'Property') {
      return [];
    }
    const key2 = property.key;

    return key2.type === 'Identifier' ? [key2.name] : [];
  });
  reportUnusedNames({ context, node: parameter, names: used, fields });
}

function reportUnusedBinding({
  context,
  node,
  parameter,
  fields,
}: {
  context: PropContext;
  node: ComponentNode;
  parameter: TSESTree.Identifier;
  fields: ReturnType<typeof presentationFields>;
}) {
  const sourceCode2 = context.sourceCode;
  const variable = sourceCode2.getDeclaredVariables(node).find((binding) => binding.name === parameter.name);
  const references2 = variable?.references;
  const references = references2?.filter((reference) => reference.isRead()) ?? [];
  // Escaping/spreading the whole props object makes individual reads unprovable.
  if (
    references.some((reference) => {
      const identifier2 = reference.identifier;
      const parent5 = identifier2.parent;

      return parent5.type !== 'MemberExpression' || parent5.computed;
    })
  ) {
    return;
  }
  const used = references.flatMap((reference) => {
    const identifier4 = reference.identifier;
    const parent7 = identifier4.parent;
    if (parent7.type !== 'MemberExpression') {
      return [];
    }
    const property = parent7.property;

    return property.type === 'Identifier' ? [property.name] : [];
  });
  reportUnusedNames({ context, node: parameter, names: used, fields });
}

function reportUnusedProps({ context, node }: { context: PropContext; node: ComponentNode }) {
  const services = ESLintUtils.getParserServices(context);
  const name = readComponentName(node);
  const params2 = node.params;
  if (name === null || !/^[A-Z]/.test(name) || params2.length !== 1) {
    return;
  }
  const params3 = node.params;
  const parameter = params3.at(0);
  if (!parameter) {
    return;
  }
  const fields = presentationFields({ parameter, services });
  if (parameter.type === 'ObjectPattern') {
    reportUnusedPattern({ context, parameter, fields });
  } else if (parameter.type === 'Identifier') {
    reportUnusedBinding({ context, node, parameter, fields });
  }
}

type RefContext = TSESLint.RuleContext<'ref', []>;
type MutationContext = TSESLint.RuleContext<'mutation', []>;

function unwrapChain(node: TSESTree.Node): TSESTree.Node {
  if (node.type === 'ChainExpression') {
    return node.expression;
  }

  return node;
}

function hookName(node: TSESTree.CallExpression): string | null {
  const callee = unwrapChain(node.callee);
  if (callee.type === 'Identifier') {
    return callee.name;
  }
  if (callee.type !== 'MemberExpression' || callee.computed) {
    return null;
  }
  const object = callee.object;
  const property = callee.property;
  if (object.type !== 'Identifier' || object.name !== 'React' || property.type !== 'Identifier') {
    return null;
  }

  return property.name;
}

function isElementName(node: TSESTree.Node): boolean {
  if (node.type !== 'TSTypeReference') {
    return false;
  }
  const typeName = node.typeName;
  const elementName = /^(?:HTML[A-Za-z0-9]*Element|SVG[A-Za-z0-9]*Element|Element)$/;

  return typeName.type === 'Identifier' && elementName.test(typeName.name);
}

function isNullishKeyword(node: TSESTree.Node): boolean {
  return node.type === 'TSNullKeyword' || node.type === 'TSUndefinedKeyword';
}

function isDomType(node: TSESTree.Node): boolean {
  if (isElementName(node)) {
    return true;
  }
  if (node.type !== 'TSUnionType') {
    return false;
  }
  const types = node.types;
  const isElementOrNull = (part: TSESTree.Node): boolean => isElementName(part) || isNullishKeyword(part);

  return types.some(isElementName) && types.every(isElementOrNull);
}

function firstTypeArgument(node: TSESTree.CallExpression): TSESTree.Node | null {
  const typeArguments = node.typeArguments;
  if (typeArguments === undefined) {
    return null;
  }
  const params = typeArguments.params;

  return params.at(0) ?? null;
}

function jsxAttributeName(node: TSESTree.JSXAttribute): string | null {
  const name = node.name;

  return name.type === 'JSXIdentifier' ? name.name : null;
}

function isRefValue(node: TSESTree.Node): boolean {
  const parent = node.parent;
  if (parent === undefined || parent.type !== 'JSXExpressionContainer') {
    return false;
  }
  const attribute = parent.parent;
  if (attribute.type !== 'JSXAttribute') {
    return false;
  }

  return jsxAttributeName(attribute) === 'ref';
}

function bindingReferences({
  sourceCode,
  declarator,
}: {
  sourceCode: TSESLint.SourceCode;
  declarator: TSESTree.VariableDeclarator;
}): readonly TSESLint.Scope.Reference[] {
  const id = declarator.id;
  if (id.type !== 'Identifier') {
    return [];
  }
  const declaration = declarator.parent;
  const variables = sourceCode.getDeclaredVariables(declaration);
  const variable = variables.find((entry) => entry.name === id.name);
  const references = variable?.references;

  return references ?? [];
}

function isRefBinding({
  sourceCode,
  node,
}: {
  sourceCode: TSESLint.SourceCode;
  node: TSESTree.CallExpression;
}): boolean {
  if (isRefValue(node)) {
    return true;
  }
  const parent = node.parent;
  if (parent.type !== 'VariableDeclarator') {
    return false;
  }

  return bindingReferences({ sourceCode, declarator: parent }).some((reference) => isRefValue(reference.identifier));
}

function reportUseRef({ context, node }: { context: RefContext; node: TSESTree.CallExpression }): void {
  if (hookName(node) !== 'useRef') {
    return;
  }
  const typeArgument = firstTypeArgument(node);
  if (typeArgument !== null && isDomType(typeArgument)) {
    return;
  }
  const sourceCode = context.sourceCode;
  if (isRefBinding({ sourceCode, node })) {
    return;
  }
  context.report({ node, messageId: 'ref' });
}

function patternName(node: TSESTree.Node | null): string | null {
  if (node === null) {
    return null;
  }
  if (node.type === 'Identifier') {
    return node.name;
  }
  if (node.type !== 'AssignmentPattern') {
    return null;
  }
  const left = node.left;

  return left.type === 'Identifier' ? left.name : null;
}

function reportPendingFlag({ context, node }: { context: MutationContext; node: TSESTree.VariableDeclarator }): void {
  const pendingFlag = /^is[A-Z].*ing$/;
  const init = node.init;
  if (init === null || init.type !== 'CallExpression' || hookName(init) !== 'useState') {
    return;
  }
  const id = node.id;
  if (id.type !== 'ArrayPattern') {
    return;
  }
  const elements = id.elements;
  const name = patternName(elements.at(0) ?? null);
  if (name !== null && pendingFlag.test(name)) {
    context.report({ node, messageId: 'mutation' });
  }
}
