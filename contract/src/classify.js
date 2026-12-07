// Update record classification (CONTRACT.md sections 2 to 4). Pure functions, no I/O.

function matchesKey(name, key) {
  return key.endsWith('_') ? name.startsWith(key) : name === key || name.startsWith(`${key}_`);
}

export function createClassifier(taxonomy) {
  const entries = [];
  taxonomy.genres.forEach((genre) => {
    genre.classes.forEach((key) => entries.push({ key, genreId: genre.id }));
    genre.prefixes.forEach((key) => entries.push({ key, genreId: genre.id }));
  });
  // Longest key first, so sys_script_include_ beats sys_script_ and sys_ux_lib_asset beats sys_ux_.
  entries.sort((left, right) => right.key.length - left.key.length);
  const ignoredKeys = [...taxonomy.ignored.classes, ...taxonomy.ignored.prefixes];

  function isIgnored(updateName) {
    return ignoredKeys.some((key) => matchesKey(updateName, key));
  }

  // Returns a genre id, or null when the record is noise that must not be counted at all.
  function classifyName(updateName) {
    if (isIgnored(updateName)) return null;
    const hit = entries.find((entry) => matchesKey(updateName, entry.key));
    return hit ? hit.genreId : 'experimental';
  }

  function classifyScope(scopeName) {
    const scope = scopeName || 'global';
    const hit = taxonomy.places.find(
      (place) => place.equals.includes(scope) || place.startsWith.some((prefix) => scope.startsWith(prefix))
    );
    return hit ? hit.id : 'other';
  }

  function activityBucketFor(recordDays) {
    const hit = taxonomy.activityBuckets.find((bucket) => recordDays >= bucket.min && (bucket.max === null || recordDays <= bucket.max));
    return hit ? hit.id : null;
  }

  return { classifyName, classifyScope, isIgnored, activityBucketFor };
}
