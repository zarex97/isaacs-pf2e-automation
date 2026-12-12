import { t } from "../i18n.mjs";
import { LIB_ID } from "../id.mjs";
import { configOf } from "../lib/config-of.mjs";
import { familiarOf } from "../riders/companion.mjs";

/**
 * Speaking with the familiar's kin (`familiarLanguage`, 1.9.0). *Familiar's Language*: "You can ask questions of, receive
 * answers from, and use the Diplomacy skill with creatures of the same family of animals as your familiar … If your
 * familiar ever changes to a different creature, you can't use this ability for 1 week while you absorb your new
 * familiar's language."
 *
 * `familiarLanguage: { suspendDays }` on the feat. As it arrives the GM is whispered whose kin the witch can speak with (the
 * familiar's own name and its kind are the GM's to read). When the familiar is replaced by another creature, the witch
 * carries an effect saying so for `suspendDays` days of world time, and the GM is told.
 */

const SEEN = "familiarLanguageSeen";

const holder = (actor) => actor?.items?.find?.((item) => configOf(item, "familiarLanguage")) ?? null;
const gms = () => game.users.filter((user) => user.isGM).map((user) => user.id);

export const FamiliarLanguage = {
    registerHooks() {
        Hooks.on("createItem", async (item, _options, userId) => {
            if (userId !== game.user?.id || !configOf(item, "familiarLanguage")) return;
            const master = item.actor;
            const familiar = familiarOf(master);
            if (familiar) await master.setFlag(LIB_ID, SEEN, familiar.id);
            await ChatMessage.create({ whisper: gms(), speaker: ChatMessage.getSpeaker({ actor: master }), content: `<p>${t(familiar ? "FamiliarLanguage.Speaks" : "FamiliarLanguage.NoFamiliar", { actor: master.name, familiar: familiar?.name ?? "" })}</p>` });
        });
        Hooks.on("createActor", async (familiar) => {
            if (game.users?.activeGM?.id !== game.user?.id || familiar.type !== "familiar") return;
            const master = game.actors.get(familiar.system?.master?.id ?? "");
            const feat = holder(master);
            if (!feat) return;
            const seen = master.getFlag(LIB_ID, SEEN);
            await master.setFlag(LIB_ID, SEEN, familiar.id);
            if (!seen || seen === familiar.id) return;
            const days = Number(configOf(feat, "familiarLanguage")?.suspendDays) || 7;
            await master.createEmbeddedDocuments("Item", [{
                type: "effect", name: t("FamiliarLanguage.Absorbing", { name: feat.name }), img: feat.img,
                system: { duration: { value: days, unit: "days", expiry: "turn-start", sustained: false }, tokenIcon: { show: true }, rules: [] },
            }]);
            await ChatMessage.create({ whisper: gms(), speaker: ChatMessage.getSpeaker({ actor: master }), content: `<p>${t("FamiliarLanguage.Changed", { actor: master.name, familiar: familiar.name, days })}</p>` });
        });
    },
};
