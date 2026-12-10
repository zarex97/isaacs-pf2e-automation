/**
 * Check the item trackers (the Inventor's and the generic ones they cite) while writing them:
 *
 *     node build/check-item-trackers.mjs            # every one present
 *     node build/check-item-trackers.mjs --all      # …and fail on a missing tracker or an unlisted Inventor item
 *
 * `npm test` runs the same checks with --all. Tags are checked by the pattern checks in `npm test`.
 */
import { checkAll } from "./lib/item-trackers.mjs";

const { problems, summary } = checkAll({ requireAll: process.argv.includes("--all") });
for (const [name, { clauses, counts }] of Object.entries(summary)) {
    console.log(`${name.padEnd(32)} ${String(clauses).padStart(4)} clauses  ${Object.entries(counts).filter(([, n]) => n).map(([m, n]) => `${m} ${n}`).join("  ")}`);
}
if (problems.length) {
    console.log(`\n${problems.length} problem(s):`);
    for (const p of problems) console.log(`  - ${p}`);
    process.exitCode = 1;
} else console.log("\nNo problems.");
