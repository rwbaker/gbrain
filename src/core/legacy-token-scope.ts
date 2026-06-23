/**
 * Derive a legacy bearer token's source scope from its stored
 * `access_tokens.permissions.source_id` grant.
 *
 * ARRAY = federated read grant, exposed through `allowedSources` with the
 * first granted source as the scalar write floor. STRING = scalar source.
 * Missing, empty, or garbage values fail closed to the historical `default`
 * floor and NEVER widen to all sources.
 */
export function parseLegacyTokenScope(rawSource: unknown): { sourceId: string; allowedSources?: string[] } {
  // TIM-51: single-source brains (one vault, no per-token source grant) bind
  // the historical 'default' floor to GBRAIN_LEGACY_DEFAULT_SOURCE when set, so
  // a legacy bearer (e.g. the gbrain MCP client token) resolves to the real
  // source (e.g. 'timelycare-vault') instead of the empty synthetic 'default'
  // — the partial-success failure mode where reads silently return nothing.
  // Explicit string/array grants are ALWAYS honored as-is and never overridden;
  // when the env var is unset, defaultFloor is 'default' (identical to before).
  const defaultFloor = (process.env.GBRAIN_LEGACY_DEFAULT_SOURCE || 'default').trim() || 'default';
  if (Array.isArray(rawSource)) {
    const allowedSources = (rawSource as unknown[]).filter(s => typeof s === 'string' && s.length > 0) as string[];
    if (allowedSources.length > 0) {
      return { sourceId: allowedSources[0], allowedSources };
    }
    return { sourceId: defaultFloor };
  }
  if (typeof rawSource === 'string' && rawSource.length > 0) {
    return { sourceId: rawSource };
  }
  return { sourceId: defaultFloor };
}
