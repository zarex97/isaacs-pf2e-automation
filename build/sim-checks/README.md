# Per-class Simulator checks

Each class batch of the Simulator expansion (ADR 0012) adds its ordering checks here as its own module, so batches
written in parallel never edit the same file. `build/test-sim.mjs` imports every `*.mjs` in this folder and calls
its default export:

```js
export default async function ({ check, runBuild, seat }) {
    // seat("ranger") is the URL of sim/classes/ranger.mjs; runBuild is sim/matrix.mjs's.
    const precision = (await runBuild({ seatModule: seat("ranger"), subclass: "precision", levels: [10], cells: ["boss-moderate"], trials: 300 }))[0];
    const flurry = (await runBuild({ seatModule: seat("ranger"), subclass: "flurry", levels: [10], cells: ["boss-moderate"], trials: 300 }))[0];
    check("ranger: a precision ranger out-damages a flurry ranger against a lone boss at 10",
        precision.test.seats.seat4.effectiveDamage.mean > flurry.test.seats.seat4.effectiveDamage.mean, true);
}
```

An ordering check states a result the community guides agree on. A batch that breaks an earlier one does not merge.
