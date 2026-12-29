/**
 * React 19 已移除/不再支持 API 的静态防线。
 *
 * 递归扫描 packages 下各包的 src 目录里的 .ts/.tsx 文件，使用 TypeScript AST
 * 避免把注释、字符串或本地兼容别名误判为遗留用法。
 *
 * 运行：node scripts/check-react19-legacy.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PACKAGES_DIR = path.join(ROOT, 'packages');

const RULES = Object.freeze({
  reactDomRenderOrHydrate: 'ReactDOM.render/hydrate',
  unmountComponentAtNode: 'unmountComponentAtNode',
  reactDomFindDOMNode: 'react-dom findDOMNode',
  reactDomTestUtils: 'react-dom/test-utils import',
  reactFactoryOrPropTypes: 'React.createFactory/PropTypes',
  legacyContextTypes: 'childContextTypes/contextTypes',
  legacyElementTypeof: "$$typeof === Symbol.for('react.element')",
  jsxStringRef: 'JSX string ref'
});

const REMOVED_REACT_DOM_IMPORTS = new Map([
  ['render', RULES.reactDomRenderOrHydrate],
  ['hydrate', RULES.reactDomRenderOrHydrate],
  ['unmountComponentAtNode', RULES.unmountComponentAtNode],
  ['findDOMNode', RULES.reactDomFindDOMNode]
]);

function collectSourceFiles() {
  const files = [];
  for (const entry of fs.readdirSync(PACKAGES_DIR, {withFileTypes: true})) {
    if (!entry.isDirectory()) {
      continue;
    }
    const srcDir = path.join(PACKAGES_DIR, entry.name, 'src');
    let stat;
    try {
      stat = fs.statSync(srcDir);
    } catch (e) {
      continue;
    }
    if (stat.isDirectory()) {
      walkSourceFiles(srcDir, files);
    }
  }
  return files.sort();
}

function walkSourceFiles(dir, files) {
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkSourceFiles(fullPath, files);
    } else if (entry.isFile() && /\.(?:ts|tsx)$/.test(entry.name)) {
      files.push(fullPath);
    }
  }
}

function unwrapExpression(node) {
  while (
    ts.isParenthesizedExpression(node) ||
    ts.isAsExpression(node) ||
    ts.isTypeAssertionExpression(node) ||
    ts.isNonNullExpression(node) ||
    ts.isSatisfiesExpression(node)
  ) {
    node = node.expression;
  }
  return node;
}

function getIdentifierName(node) {
  node = unwrapExpression(node);
  return ts.isIdentifier(node) ? node.text : null;
}

function getMemberAccess(node) {
  node = unwrapExpression(node);
  if (ts.isPropertyAccessExpression(node)) {
    return {object: node.expression, name: node.name.text};
  }
  if (ts.isElementAccessExpression(node) && node.argumentExpression) {
    const argument = unwrapExpression(node.argumentExpression);
    if (ts.isStringLiteral(argument)) {
      return {object: node.expression, name: argument.text};
    }
  }
  return null;
}

function getStringLiteralText(node) {
  node = unwrapExpression(node);
  return ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)
    ? node.text
    : null;
}

function isTestUtilsModuleLoad(node) {
  if (!ts.isCallExpression(node) || node.arguments.length === 0) {
    return false;
  }
  if (getStringLiteralText(node.arguments[0]) !== 'react-dom/test-utils') {
    return false;
  }
  if (node.expression.kind === ts.SyntaxKind.ImportKeyword) {
    return true;
  }
  return ts.isIdentifier(node.expression) && node.expression.text === 'require';
}

function isDollarTypeofExpression(node) {
  node = unwrapExpression(node);
  if (ts.isIdentifier(node) && node.text === '$$typeof') {
    return true;
  }
  const member = getMemberAccess(node);
  return Boolean(member && member.name === '$$typeof');
}

function isReactElementTypeofSymbol(node) {
  node = unwrapExpression(node);
  if (!ts.isCallExpression(node) || node.arguments.length === 0) {
    return false;
  }
  const member = getMemberAccess(node.expression);
  if (
    !member ||
    member.name !== 'for' ||
    getIdentifierName(member.object) !== 'Symbol'
  ) {
    return false;
  }
  return getStringLiteralText(node.arguments[0]) === 'react.element';
}

function scanSourceFile(filePath, findings) {
  const sourceText = fs.readFileSync(filePath, 'utf8');
  const scriptKind = filePath.endsWith('.tsx')
    ? ts.ScriptKind.TSX
    : ts.ScriptKind.TS;
  const sourceFile = ts.createSourceFile(
    filePath,
    sourceText,
    ts.ScriptTarget.Latest,
    true,
    scriptKind
  );
  const seenFindings = new Set();
  const relativeFile = path.relative(ROOT, filePath).split(path.sep).join('/');
  const reactDomObjects = new Set(['ReactDOM']);

  function record(node, rule) {
    const position = sourceFile.getLineAndCharacterOfPosition(
      node.getStart(sourceFile)
    );
    const line = position.line + 1;
    const key = `${relativeFile}:${line}:${rule}`;
    if (!seenFindings.has(key)) {
      seenFindings.add(key);
      findings.push({file: relativeFile, line, rule});
    }
  }

  for (const statement of sourceFile.statements) {
    if (!ts.isImportDeclaration(statement)) {
      continue;
    }
    const moduleName = getStringLiteralText(statement.moduleSpecifier);
    if (moduleName === 'react-dom') {
      const clause = statement.importClause;
      if (!clause) {
        continue;
      }
      if (clause.name) {
        reactDomObjects.add(clause.name.text);
      }
      if (clause.namedBindings) {
        if (ts.isNamespaceImport(clause.namedBindings)) {
          reactDomObjects.add(clause.namedBindings.name.text);
        } else {
          for (const specifier of clause.namedBindings.elements) {
            const importedName = (
              specifier.propertyName || specifier.name
            ).text;
            const rule = REMOVED_REACT_DOM_IMPORTS.get(importedName);
            if (rule) {
              record(specifier, rule);
            }
          }
        }
      }
    } else if (moduleName === 'react-dom/test-utils') {
      record(statement, RULES.reactDomTestUtils);
    }
  }

  function visit(node) {
    if (
      ts.isExportDeclaration(node) &&
      node.moduleSpecifier &&
      getStringLiteralText(node.moduleSpecifier) === 'react-dom/test-utils'
    ) {
      record(node, RULES.reactDomTestUtils);
    }

    if (isTestUtilsModuleLoad(node)) {
      record(node, RULES.reactDomTestUtils);
    }

    if (ts.isCallExpression(node)) {
      const member = getMemberAccess(node.expression);
      if (member) {
        const objectName = getIdentifierName(member.object);
        if (reactDomObjects.has(objectName)) {
          if (member.name === 'render' || member.name === 'hydrate') {
            record(node, RULES.reactDomRenderOrHydrate);
          } else if (member.name === 'findDOMNode') {
            record(node, RULES.reactDomFindDOMNode);
          }
        }
        if (objectName === 'React' && member.name === 'createFactory') {
          record(node, RULES.reactFactoryOrPropTypes);
        }
      }
    }

    const member = getMemberAccess(node);
    if (member) {
      const objectName = getIdentifierName(member.object);
      if (objectName === 'React' && member.name === 'PropTypes') {
        record(node, RULES.reactFactoryOrPropTypes);
      }
    }

    if (ts.isIdentifier(node)) {
      if (node.text === 'unmountComponentAtNode') {
        record(node, RULES.unmountComponentAtNode);
      } else if (
        node.text === 'childContextTypes' ||
        node.text === 'contextTypes'
      ) {
        record(node, RULES.legacyContextTypes);
      }
    }

    if (
      ts.isBinaryExpression(node) &&
      node.operatorToken.kind === ts.SyntaxKind.EqualsEqualsEqualsToken &&
      ((isDollarTypeofExpression(node.left) &&
        isReactElementTypeofSymbol(node.right)) ||
        (isReactElementTypeofSymbol(node.left) &&
          isDollarTypeofExpression(node.right)))
    ) {
      record(node, RULES.legacyElementTypeof);
    }

    if (
      ts.isJsxAttribute(node) &&
      node.name.getText(sourceFile) === 'ref' &&
      node.initializer &&
      ts.isStringLiteral(node.initializer)
    ) {
      record(node, RULES.jsxStringRef);
    }

    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
}

function main() {
  const files = collectSourceFiles();
  const findings = [];
  for (const file of files) {
    scanSourceFile(file, findings);
  }
  findings.sort(
    (a, b) =>
      a.file.localeCompare(b.file) ||
      a.line - b.line ||
      a.rule.localeCompare(b.rule)
  );

  if (findings.length === 0) {
    console.log(`React 19 legacy API check OK (${files.length} files)`);
    return;
  }

  console.error(
    `React 19 legacy API check failed: ${findings.length} finding(s)`
  );
  for (const finding of findings) {
    console.error(`${finding.file}:${finding.line} ${finding.rule}`);
  }
  process.exitCode = 1;
}

main();
