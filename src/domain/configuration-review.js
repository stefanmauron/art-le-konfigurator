import { hasQualityValue as valid } from "./review-values.js";
/** Pure configuration metrics, separate from their DOM representation. */
export function reviewConfiguration(
  d,
  teamsData,
  { models, interfaceReview, methodValidation },
) {
  const acts = d.activities || [],
    services = d.services || [],
    teams = teamsData.teams || [],
    issues = [];
  const activeTeams = teams.filter(
    (x) =>
      (x.productIds || []).length ||
      Object.keys(d.configs || {}).some(
        (k) => k.startsWith(x.id + "::") && !k.endsWith("::flow"),
      ),
  );
  const rows = activeTeams.map((team) => {
    const c =
      d.configs?.[team.id + "::flow"] ||
      Object.entries(d.configs || {}).find(([k]) =>
        k.startsWith(team.id + "::"),
      )?.[1] ||
      {};
    let assigned = 0,
      org = 0,
      roles = 0,
      interfaces = 0;
    for (const a of acts) {
      const e = c.entries?.[a.name];
      if (!e) {
        org++;
        continue;
      }
      assigned++;
      if (!valid(models.effective(d, e).org)) org++;
      if (
        models.effective(d, e).org !== "Nicht erforderlich" &&
        !valid(e.business) &&
        !valid(e.technical) &&
        !valid(e.operations)
      )
        roles++;
      let hasOpenInterface = false;
      for (const contribution of e.contributions || [e]) {
        if (!contribution.service && !e.contributions) continue;
        const svc = models.resolveService(d, contribution.service);
        const check = interfaceReview.evaluate(svc, contribution);
        if (
          (contribution.service && (!svc || !check.provider)) ||
          !check.embedding ||
          !check.interaction
        )
          hasOpenInterface = true;
      }
      if (hasOpenInterface) interfaces++;
    }
    return { name: team.name, assigned, org, roles, interfaces };
  });
  for (const issue of methodValidation.validate(d)) issues.push(issue);
  return { acts, teams, rows, issues, activeTeams };
}
