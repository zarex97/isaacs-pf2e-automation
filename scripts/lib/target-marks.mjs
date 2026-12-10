import { CheckPipeline } from "./check-pipeline.mjs";

/**
 * A mark on a creature heard by a check that names no target (1.8.0). *Krasovnatype*: "you gain a +1 item bonus to
 * Recall Knowledge checks about the creature". pf2e's Recall Knowledge carries no target, so the `target:mark:<slug>`
 * a TokenMark gives is never in its options. When a check's context has no target and its roller has one creature
 * targeted, the marks the roller holds on that creature's token are added — and pf2e's own re-test of predicates
 * lets a modifier keyed on them through.
 */

/** The `target:mark:<slug>` options the roller's TokenMarks put on a token. Pure over plain data. */
export function marksOn(rules, tokenUuid) {
    return (rules ?? []).filter((rule) => rule?.key === "TokenMark" && rule.uuid === tokenUuid && rule.slug).map((rule) => `target:mark:${rule.slug}`);
}

export const TargetMarks = {
    register() {
        CheckPipeline.before("marks of the one creature targeted", 38, (check, context) => {
            if (!context || context.target?.token || context.target?.actor) return;
            const targets = [...(game.user?.targets ?? [])];
            if (targets.length !== 1) return;
            const actor = context.actor ?? check?.actor;
            const rules = [...(actor?.items ?? [])].flatMap((item) => item.system?.rules ?? []);
            const marks = marksOn(rules, targets[0].document?.uuid);
            if (marks.length === 0) return;
            const options = context.options instanceof Set ? new Set(context.options) : new Set(context.options ?? []);
            for (const mark of marks) options.add(mark);
            return { ...context, options: context.options instanceof Set ? options : [...options] };
        });
    },
};
