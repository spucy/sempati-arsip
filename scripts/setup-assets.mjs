import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const targetDir = path.join(root, "public", "assets");
const storageDirs = [
  path.join(root, "storage", "jra-documents"),
  path.join(root, "storage", "backups"),
];

fs.mkdirSync(targetDir, { recursive: true });
for (const dir of storageDirs) {
  fs.mkdirSync(dir, { recursive: true });
}

const copies = [
  {
    src: path.join(root, "Logo", "Bright Blue Bird Logo with Golden Swoosh.png"),
    dest: path.join(targetDir, "logo-icon.png"),
  },
  {
    src: path.join(
      root,
      "Logo+Nama SEMPATI",
      "SEMPATI Corporate Logo with Blue Bird Emblem.png"
    ),
    dest: path.join(targetDir, "logo-full.png"),
  },
];

for (const item of copies) {
  if (!fs.existsSync(item.src)) {
    console.warn(`[setup-assets] Sumber aset tidak ditemukan: ${item.src}`);
    continue;
  }
  fs.copyFileSync(item.src, item.dest);
}

console.log("[setup-assets] Aset logo SEMPATI dan direktori storage siap.");
