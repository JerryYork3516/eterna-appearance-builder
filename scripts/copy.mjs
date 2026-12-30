import { copyFile } from "node:fs/promises";
for (const file of ["index.html", "style.css", "mark.svg"])
  await copyFile("app/" + file, "dist/" + file);
