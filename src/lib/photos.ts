import fs from "fs";
import path from "path";

export const photoList = () =>
  fs.readdirSync(path.join(process.cwd(), "public/img")).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).map((f) => `/img/${f}`);
