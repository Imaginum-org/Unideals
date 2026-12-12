import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { TabBar } from "../../../user/components/account/AccountKit.jsx";
import { useUser } from "../../../../context/useUserContext.jsx";
import { getNightStatus } from "../../api/nightMartApi.js";
import { NIGHT_NAME } from "../../copy/nightMart.copy.js";
import NightMartIcon from "../NightMartIcon.jsx";

/**
 * My listings / Orders: Marketplace or Night Deals (`?section=night`).
 * The Night Deals side only shows on campuses that have it.
 */
let enabledCache = null; // one status check per visit is plenty here

export const useNightSection = () => {
  const [params, setParams] = useSearchParams();
  const { isLoggedIn } = useUser();
  const [enabled, setEnabled] = useState(enabledCache);

  useEffect(() => {
    if (!isLoggedIn || enabledCache !== null) return undefined;
    let alive = true;
    getNightStatus()
      .then((s) => {
        enabledCache = Boolean(s?.enabled);
        if (alive) setEnabled(enabledCache);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [isLoggedIn]);

  const asked = params.get("section") === "night";
  const available = Boolean(enabled) || asked;
  const section = asked ? "night" : "market";
  const setSection = (next) => {
    const p = new URLSearchParams(params);
    if (next === "night") p.set("section", "night");
    else p.delete("section");
    setParams(p, { replace: true });
  };
  return { section, setSection, available };
};

export default function NightSectionSwitch({ value, onChange, className }) {
  return (
    <TabBar
      className={className}
      ariaLabel="Marketplace or Night Deals"
      stretch
      value={value}
      onChange={onChange}
      tabs={[
        { value: "market", label: "Marketplace" },
        {
          value: "night",
          label: (
            <span className="inline-flex items-center gap-1.5">
              <NightMartIcon duo className="h-4 w-4 text-[var(--accent-text)]" />
              {NIGHT_NAME}
            </span>
          ),
        },
      ]}
    />
  );
}
