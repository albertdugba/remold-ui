import { readdirSync, readFileSync } from "node:fs";
import ts from "typescript";

// Walk the folders with Node rather than shelling out, so the check runs anywhere, CI included.
const files = ["components", "app"]
  .flatMap((folder) => readdirSync(new URL(`../${folder}`, import.meta.url), { recursive: true }).map((path) => `${folder}/${path}`))
  .filter((file) => /\.(tsx|jsx)$/.test(file))
  .filter((file) => !file.includes("/generated/"))
  .sort();

const nativeControls = new Set(["a", "button", "input", "select", "summary", "textarea"]);
const compositeRoles = new Set(["option"]);
const violations = [];

for (const file of files) {
  const source = ts.createSourceFile(file, readFileSync(new URL(`../${file}`, import.meta.url), "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);

  const visit = (node) => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText(source);
      const element = tag.split(".").at(-1);
      const attributes = node.attributes.properties;
      const has = (name) => attributes.some((attribute) => ts.isJsxAttribute(attribute) && attribute.name.text === name);
      const value = (name) => {
        const attribute = attributes.find((item) => ts.isJsxAttribute(item) && item.name.text === name);
        return attribute?.initializer?.getText(source);
      };

      const isIntrinsic = /^[a-z]+$/.test(tag) || /^motion\.[a-z]+$/.test(tag);
      if (has("onClick") && isIntrinsic && element && !nativeControls.has(element)) {
        const role = value("role")?.replaceAll(/["']/g, "");
        const supportsKeyboard = has("onKeyDown") && has("tabIndex");
        if (!compositeRoles.has(role ?? "") && !supportsKeyboard) {
          const { line, character } = source.getLineAndCharacterOfPosition(node.getStart(source));
          violations.push(`${file}:${line + 1}:${character + 1} <${tag}> has onClick but no native keyboard semantics.`);
        }
      }
    }
    ts.forEachChild(node, visit);
  };

  visit(source);
}

if (violations.length) {
  console.error("Keyboard accessibility check failed:\n" + violations.join("\n"));
  process.exitCode = 1;
}
