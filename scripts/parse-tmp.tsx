const ts = require('typescript');
const fs = require('fs');
const code = fs.readFileSync('src/components/visualizer/visualizer-page.tsx', 'utf8');
const sf = ts.createSourceFile('test.tsx', code, ts.ScriptTarget.ES2020, true, ts.ScriptKind.TSX);
const diags = sf.parseDiagnostics;
for (const d of diags) {
  const { line, character } = sf.getLineAndCharacterOfPosition(d.start);
  console.log(`Line ${line + 1}, col ${character + 1}: ${ts.flattenDiagnosticMessageText(d.messageText, ' ')}`);
}
