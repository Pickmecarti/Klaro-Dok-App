import { useState, type FormEvent } from "react";

import { update, type KlaroState } from "@/lib/klaro/store";

import { Big, Field, useT } from "./ui";

export function FamilySettings({
  profile,
}: {
  profile: NonNullable<KlaroState["profile"]>;
}) {
  const { t } = useT();
  const [saved, setSaved] = useState(false);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const family = String(data.get("family")).trim();
    update((s) => ({
      profile: s.profile && {
        ...s.profile,
        familyContact: family,
        familyAlert: family !== "" && data.get("alert") === "on",
      },
    }));
    setSaved(true);
  };
  return (
    <form
      onSubmit={submit}
      className="space-y-4 rounded-3xl border bg-card p-5"
    >
      <h2 className="text-2xl font-bold">{t("familyAlertTitle")}</h2>
      <Field
        label={t("familyNumber")}
        name="family"
        type="tel"
        defaultValue={profile.familyContact}
      />
      <label className="flex items-start gap-3 text-lg font-bold">
        <input
          type="checkbox"
          name="alert"
          defaultChecked={profile.familyAlert}
          className="mt-1 size-6 shrink-0 accent-primary"
        />
        <span>
          {t("alertAsk")}
          <span className="block text-base font-normal">
            {t("alertAskHelp")}
          </span>
        </span>
      </label>
      {saved && (
        <p role="status" className="text-lg font-bold text-primary">
          {t("familySaved")}
        </p>
      )}
      <Big variant="secondary" type="submit">
        {t("save")}
      </Big>
    </form>
  );
}
