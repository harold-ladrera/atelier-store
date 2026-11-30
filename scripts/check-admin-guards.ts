// Static check that every admin server entry point verifies the admin role:
//   npm run check:admin
//
// Under src/app/admin and src/lib/admin:
//   - page/layout/template/default files must call requireAdmin() somewhere
//     (usually in the data component inside their Suspense boundary);
//   - every exported function of a Route Handler (route.ts), of a "use server"
//     module, and of any module that imports the database must start with
//     `await requireAdmin()` (the db client, not schema/type imports);
//   - every inline "use server" function must call it straight after the directive.
//
// It's a guard rail, not a proof: it checks the call is there, not what the
// code does afterwards. Exits non-zero and lists each offender.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import ts from "typescript";

const root = process.cwd();
const scopes = ["src/app/admin", "src/lib/admin"];
const segmentFiles = /^(page|layout|template|default)\.(tsx|ts|jsx|js)$/;
const routeFile = /^route\.(ts|js)$/;
// The database client itself; schema-only imports (`@/db/schema`, `@/db/errors`) don't read data.
const dbImport = /^(@\/db|@\/db\/index|(\.{1,2}\/)+(.*\/)?db(\/index)?)$/;

function walk(dir: string): string[] {
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return []; // Scope doesn't exist yet.
  }
  return entries.flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return walk(path);
    return /\.(tsx?|jsx?)$/.test(name) ? [path] : [];
  });
}

type FunctionNode = ts.FunctionDeclaration | ts.FunctionExpression | ts.ArrowFunction | ts.MethodDeclaration;

const isFunction = (node: ts.Node): node is FunctionNode =>
  ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node) || ts.isMethodDeclaration(node);

const isDirective = (s: ts.Statement, text: string) =>
  ts.isExpressionStatement(s) && ts.isStringLiteral(s.expression) && s.expression.text === text;

const hasDirective = (statements: readonly ts.Statement[], text: string) => {
  for (const s of statements) {
    if (!ts.isExpressionStatement(s) || !ts.isStringLiteral(s.expression)) return false;
    if (s.expression.text === text) return true;
  }
  return false;
};

/** `await requireAdmin()`, possibly assigned: `const { user } = await requireAdmin()`. */
function isGuard(s: ts.Statement | undefined): boolean {
  if (!s) return false;
  const isCall = (e: ts.Expression | undefined) =>
    !!e &&
    ts.isAwaitExpression(e) &&
    ts.isCallExpression(e.expression) &&
    ts.isIdentifier(e.expression.expression) &&
    e.expression.expression.text === "requireAdmin";
  if (ts.isExpressionStatement(s)) return isCall(s.expression);
  if (ts.isVariableStatement(s)) return s.declarationList.declarations.some((d) => isCall(d.initializer));
  return false;
}

/** First statement after any directive prologue is the guard. */
function startsWithGuard(fn: FunctionNode): boolean {
  if (!fn.body || !ts.isBlock(fn.body)) return false;
  const body = fn.body.statements.filter((s) => !(ts.isExpressionStatement(s) && ts.isStringLiteral(s.expression)));
  return isGuard(body[0]);
}

/** The function an exported binding refers to, unwrapping `cache(async () => …)` and similar. */
function functionOf(expr: ts.Expression | undefined): FunctionNode | undefined {
  if (!expr) return undefined;
  if (isFunction(expr)) return expr;
  if (ts.isCallExpression(expr)) return functionOf(expr.arguments[expr.arguments.length - 1]);
  if (ts.isParenthesizedExpression(expr) || ts.isAsExpression(expr) || ts.isSatisfiesExpression(expr)) {
    return functionOf(expr.expression);
  }
  return undefined;
}

const hasExport = (node: ts.Node) =>
  ts.canHaveModifiers(node) && (ts.getModifiers(node) ?? []).some((m) => m.kind === ts.SyntaxKind.ExportKeyword);

/** Every exported function in the module, by name. Non-function exports are reported as `null`. */
function exportedFunctions(sf: ts.SourceFile): Map<string, FunctionNode | null> {
  const locals = new Map<string, FunctionNode | null>();
  const exported = new Map<string, FunctionNode | null>();

  for (const s of sf.statements) {
    if (ts.isFunctionDeclaration(s) && s.name) {
      locals.set(s.name.text, s);
      if (hasExport(s)) exported.set(s.name.text, s);
    } else if (ts.isFunctionDeclaration(s) && hasExport(s)) {
      exported.set("default", s);
    } else if (ts.isVariableStatement(s)) {
      for (const d of s.declarationList.declarations) {
        if (!ts.isIdentifier(d.name)) continue;
        const fn = functionOf(d.initializer) ?? null;
        locals.set(d.name.text, fn);
        if (hasExport(s)) exported.set(d.name.text, fn);
      }
    } else if (ts.isExportAssignment(s)) {
      exported.set("default", functionOf(s.expression) ?? (ts.isIdentifier(s.expression) ? (locals.get(s.expression.text) ?? null) : null));
    } else if (ts.isExportDeclaration(s) && !s.isTypeOnly && s.exportClause && ts.isNamedExports(s.exportClause)) {
      for (const el of s.exportClause.elements) {
        if (el.isTypeOnly) continue;
        exported.set(el.name.text, s.moduleSpecifier ? null : (locals.get((el.propertyName ?? el.name).text) ?? null));
      }
    }
  }
  return exported;
}

function callsRequireAdmin(sf: ts.SourceFile): boolean {
  let found = false;
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "requireAdmin") found = true;
    if (!found) ts.forEachChild(node, visit);
  };
  visit(sf);
  return found;
}

const problems: string[] = [];
let checked = 0;

for (const file of scopes.flatMap((s) => walk(join(root, s)))) {
  const rel = relative(root, file).split(sep).join("/");
  const name = rel.slice(rel.lastIndexOf("/") + 1);
  const sf = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);
  const loc = (node: ts.Node) => `${rel}:${sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1}`;

  const isServerModule = hasDirective(sf.statements, "use server");
  const importsDb = sf.statements.some(
    (s) => ts.isImportDeclaration(s) && !s.importClause?.isTypeOnly && ts.isStringLiteral(s.moduleSpecifier) && dbImport.test(s.moduleSpecifier.text),
  );

  if (segmentFiles.test(name)) {
    checked++;
    if (!callsRequireAdmin(sf)) problems.push(`${rel}: route segment never calls requireAdmin()`);
  }

  if (routeFile.test(name) || isServerModule || importsDb) {
    const kind = routeFile.test(name) ? "Route Handler" : isServerModule ? "Server Action" : "admin data function";
    for (const [exportName, fn] of exportedFunctions(sf)) {
      checked++;
      if (!fn) {
        // "use server" modules may only export async functions; anything else can't be verified.
        if (isServerModule || routeFile.test(name)) problems.push(`${rel}: export "${exportName}" is not a function this check can verify`);
        continue;
      }
      if (!startsWithGuard(fn)) problems.push(`${loc(fn)}: ${kind} "${exportName}" must start with \`await requireAdmin()\``);
    }
  }

  // Inline Server Actions: `async function save() { "use server"; … }`.
  const visit = (node: ts.Node) => {
    if (isFunction(node) && node.body && ts.isBlock(node.body) && node.body.statements.some((s) => isDirective(s, "use server"))) {
      checked++;
      if (!startsWithGuard(node)) problems.push(`${loc(node)}: inline Server Action must start with \`await requireAdmin()\``);
    }
    ts.forEachChild(node, visit);
  };
  if (!isServerModule) visit(sf);
}

if (problems.length > 0) {
  console.error(`Admin guard check failed (${problems.length}):\n${problems.map((p) => `  - ${p}`).join("\n")}`);
  process.exit(1);
}
console.log(`Admin guard check passed (${checked} entry points under ${scopes.join(", ")}).`);
