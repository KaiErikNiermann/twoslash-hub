// A stand-in backend for the command protocol: a hover on every word, saying
// which word it is. Marker words make it fail in each way the hub must report.
import { readFileSync } from "node:fs";

const request = JSON.parse(readFileSync(0, "utf8"));
const { code } = request;
if (request.protocol !== 1) {
  process.stderr.write(`unknown protocol ${request.protocol}\n`);
  process.exit(2);
}
if (code.includes("FAIL_EXIT")) {
  process.stderr.write("asked to fail\n");
  process.exit(3);
}
if (code.includes("FAIL_JSON")) {
  process.stdout.write("not json");
  process.exit(0);
}
if (code.includes("FAIL_NODE")) {
  process.stdout.write(JSON.stringify({ nodes: [{ type: "hover", start: -1, length: 2, text: "x" }] }));
  process.exit(0);
}
if (code.includes("FAIL_SLOW")) {
  const until = Date.now() + 5000;
  while (Date.now() < until) {
    // Busy on purpose: the hub's timeout must stop it.
  }
}
const nodes = [];
for (const match of code.matchAll(/[A-Za-z_]\w*/g)) {
  nodes.push({ type: "hover", start: match.index, length: match[0].length, text: `word ${match[0]}`, docs: `lang ${request.lang}` });
}
if (code.includes("oops")) {
  const at = code.indexOf("oops");
  nodes.push({ type: "error", start: at, length: 4, text: "oops is not allowed", level: "warning", code: 7 });
}
process.stdout.write(JSON.stringify({ nodes }));
