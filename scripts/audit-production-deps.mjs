import { spawnSync } from "node:child_process";

const approvedAdvisories = new Set([
  "https://github.com/advisories/GHSA-mh99-v99m-4gvg",
  "https://github.com/advisories/GHSA-qx2v-qp2m-jg93",
  "https://github.com/advisories/GHSA-6g55-p6wh-862q",
  "https://github.com/advisories/GHSA-r28c-9q8g-f849",
  "https://github.com/advisories/GHSA-w5hq-g745-h8pq",
]);

const audit = spawnSync("npm", ["audit", "--omit=dev", "--json"], {
  encoding: "utf8",
  maxBuffer: 10 * 1024 * 1024,
});

if (!audit.stdout.trim()) {
  console.error(audit.stderr.trim() || "npm audit did not return JSON.");
  process.exit(1);
}

let report;
try {
  report = JSON.parse(audit.stdout);
} catch {
  console.error("npm audit returned invalid JSON.");
  process.exit(1);
}

if (report.error) {
  console.error(
    `npm audit failed: ${report.error.summary ?? report.error.message ?? "unknown error"}`,
  );
  process.exit(1);
}

const discoveredAdvisories = new Map();
for (const vulnerability of Object.values(report.vulnerabilities ?? {})) {
  for (const source of vulnerability.via ?? []) {
    if (typeof source === "object" && source.url) {
      discoveredAdvisories.set(source.url, source);
    }
  }
}

const unapproved = [...discoveredAdvisories.values()].filter(
  ({ url }) => !approvedAdvisories.has(url),
);
const counts = report.metadata?.vulnerabilities ?? {};

if ((counts.critical ?? 0) > 0 || unapproved.length > 0) {
  console.error("Production dependency audit found unapproved advisories:");
  for (const advisory of unapproved) {
    console.error(`- [${advisory.severity}] ${advisory.title} (${advisory.url})`);
  }
  if ((counts.critical ?? 0) > 0) {
    console.error(`- ${counts.critical} critical vulnerability path(s)`);
  }
  process.exit(1);
}

if (audit.status !== 0 && discoveredAdvisories.size === 0) {
  console.error(audit.stderr.trim() || "npm audit failed without advisory details.");
  process.exit(1);
}

console.log(
  `Dependency policy passed: ${discoveredAdvisories.size} known Expo SDK 54 toolchain advisories; ` +
    `${counts.critical ?? 0} critical, ${counts.high ?? 0} high, ` +
    `${counts.moderate ?? 0} moderate paths.`,
);
