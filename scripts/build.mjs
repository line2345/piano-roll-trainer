import { copyFile, mkdir } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const output = new URL("dist/", root);
await mkdir(output, { recursive: true });
const files = ["index.html", "app.css", "app.mjs", "dom.mjs", "reference.mjs", "theory.mjs", "mark.svg"];
await Promise.all(files.map(name => copyFile(new URL(name, root), new URL(name, output))));
