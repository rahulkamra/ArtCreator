function openResearchLink() {
  if (["#entities","#animator"].includes(location.hash) && p) { go(1); return true; }
  const trace = location.hash.match(/^#history\/([a-f0-9-]{36})$/);
  if (trace) {
    openGenerations("requests/" + trace[1]);
    return true;
  }
  if (location.hash === "#history") {
    openGenerations();
    return true;
  }
  if (location.hash === "#explorer") {
    location.replace("/atlas");
    return true;
  }
  if (location.hash === "#playground") {
    openPlayground();
    return true;
  }
  if (location.hash === "#compare") {
    showCompare();
    return true;
  }
  const [, key, tab] =
    location.hash.match(
      /^#research\/(game-[a-z0-9-]+)\/(characters|vfx|rigs|axes|preview)$/,
    ) || [];
  const i = db.profiles.findIndex((g) => g.key === key);
  if (i < 0) return false;
  openProfiles(i, tab);
  return true;
}
window.addEventListener("hashchange", () => {
  if (db) openResearchLink();
});
