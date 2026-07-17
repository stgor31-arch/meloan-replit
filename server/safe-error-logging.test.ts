import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

function serverSources(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return serverSources(path);
    return entry.name.endsWith(".ts") && !entry.name.endsWith(".test.ts")
      ? [path]
      : [];
  });
}

describe("safe server error logging", () => {
  it("never passes raw error, response body, token, or user data objects to console.error", () => {
    const violations: string[] = [];
    const forbidden = new Set(["error", "err", "e", "body", "token", "tokens", "data", "payload", "keys", "auth", "endpoint"]);

    for (const path of serverSources(join(process.cwd(), "server"))) {
      const sourceText = readFileSync(path, "utf8");
      const source = ts.createSourceFile(path, sourceText, ts.ScriptTarget.Latest, true);
      const visit = (node: ts.Node) => {
        if (
          ts.isCallExpression(node) &&
          ts.isPropertyAccessExpression(node.expression) &&
          node.expression.expression.getText(source) === "console" &&
          node.expression.name.text === "error"
        ) {
          const unsafeIdentifiers = node.arguments.flatMap((argument) => {
            const names: string[] = [];
            const collect = (child: ts.Node) => {
              if (ts.isIdentifier(child) && forbidden.has(child.text)) names.push(child.text);
              ts.forEachChild(child, collect);
            };
            collect(argument);
            return names;
          });
          if (node.arguments.length !== 1 || unsafeIdentifiers.length) {
            const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
            violations.push(`${path}:${line} (${unsafeIdentifiers.join(",") || `${node.arguments.length} arguments`})`);
          }
        }
        ts.forEachChild(node, visit);
      };
      visit(source);
    }

    expect(violations).toEqual([]);
  });
});
