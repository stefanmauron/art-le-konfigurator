import { clone, own, teamFields } from "./shared.js";
/** Include legacy fields and typed contributions, so all persisted references are visited. */
export const executionRecords = (entry) => [
  entry,
  ...(entry.contributions || []),
];
export function teamUnit(b, t) {
  const u = { team: clone(t) };
  if (own(b.v3.configs, t.id + "::flow"))
    u.configs = clone(b.v3.configs[t.id + "::flow"]);
  for (const f of teamFields)
    if (own(b.v3[f], t.id)) u[f] = clone(b.v3[f][t.id]);
  for (const f of ["profiles", "teams"])
    if (own(b.v3.flowCriteria?.[f], t.id))
      u["flow:" + f] = clone(b.v3.flowCriteria[f][t.id]);
  return u;
}
export function freshId(id, used) {
  let n = id + "--merge-b",
    i = 2;
  while (used.has(n)) n = id + "--merge-b-" + i++;
  used.add(n);
  return n;
}
export function renameTeam(b, old, next) {
  const t = b.v2.teams.find((t) => t.id === old);
  t.id = next;
  for (const c of Object.values(b.v3.configs))
    for (const e of Object.values(c.entries))
      for (const x of executionRecords(e))
        if (x.unitType === "team" && x.unitId === old) x.unitId = next;
  for (const f of teamFields) move(b.v3[f], old, next);
  for (const f of ["profiles", "teams"])
    move(b.v3.flowCriteria?.[f], old, next);
  move(b.v3.configs, old + "::flow", next + "::flow");
  if (b.v2.selected === old) b.v2.selected = next;
  if (b.v3.team === old) b.v3.team = next;
}
export function move(map, old, next) {
  if (old === next) return;
  if (own(map, old)) {
    map[next] = map[old];
    delete map[old];
  }
}
export function renameCatalog(b, field, old, next) {
  const d = b.v3,
    item = d[field].find((x) => x.id === old);
  item.id = next;
  for (const c of Object.values(d.configs))
    for (const e of Object.values(c.entries))
      for (const x of executionRecords(e)) {
        if (
          field === "providerRecords" &&
          x.unitType === "provider" &&
          x.unitId === old
        )
          x.unitId = next;
        if (field === "services" && x.service === old) x.service = next;
      }
  if (field === "products") {
    for (const t of b.v2.teams)
      t.productIds = t.productIds.map((id) => (id === old ? next : id));
    if (d.product === old) d.product = next;
  }
  if (field === "services") {
    move(d.legacyArchive?.retiredServiceFields, old, next);
    for (const a of d.activities) if (a.service === old) a.service = next;
  }
  if (field === "designCriteria")
    for (const r of Object.values(d.teamDesignAssessments || {}))
      move(r, old, next);
}
export function renameName(b, field, id, name) {
  const items = field === "teams" ? b.v2.teams : b.v3[field],
    item = items.find((x) => x.id === id),
    old = item.name;
  item.name = name;
  if (field === "activities")
    for (const c of Object.values(b.v3.configs)) move(c.entries, old, name);
  if (field === "providerRecords") {
    b.v3.providers = b.v3.providers.map((n) => (n === old ? name : n));
    for (const s of b.v3.services) if (s.provider === old) s.provider = name;
    for (const c of Object.values(b.v3.configs))
      for (const e of Object.values(c.entries)) if (e.org === old) e.org = name;
  }
}
export function affected(b, field, item) {
  return b.v2.teams.flatMap((t) => {
    const c = b.v3.configs[t.id + "::flow"];
    const uses = Object.entries(c?.entries || {})
      .filter(([name, e]) =>
        field === "services"
          ? executionRecords(e).some((record) => record.service === item.id)
          : field === "activities"
            ? name === item.name
            : field === "products"
              ? t.productIds.includes(item.id)
              : true,
      )
      .map(([name]) => name);
    return uses.length
      ? [{ team: t.name, teamId: t.id, activities: uses }]
      : [];
  });
}
