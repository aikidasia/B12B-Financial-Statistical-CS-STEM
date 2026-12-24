import type { Challenge, DataRow, DataTable, TableId } from './types';

export const TABLES: Record<TableId, DataTable> = {
  species_sightings: {
    id: 'species_sightings',
    title: 'Species Sightings',
    shortName: 'sightings',
    accentColor: '#06B6D4',
    primaryKey: 'sighting_id',
    foreignKey: 'park_id',
    columns: ['sighting_id', 'species', 'park_id', 'status', 'count', 'predator_flag'],
    rows: [
      { sighting_id: 'S-01', species: 'Snow Leopard', park_id: 'P-01', status: 'Endangered', count: 6, predator_flag: true },
      { sighting_id: 'S-02', species: 'Red Wolf', park_id: 'P-02', status: 'Endangered', count: 9, predator_flag: true },
      { sighting_id: 'S-03', species: 'River Otter', park_id: 'P-02', status: 'Vulnerable', count: 14, predator_flag: false },
      { sighting_id: 'S-04', species: 'Desert Tortoise', park_id: 'P-03', status: 'Endangered', count: 4, predator_flag: false },
      { sighting_id: 'S-05', species: 'Golden Eagle', park_id: 'P-01', status: 'Vulnerable', count: 7, predator_flag: true },
      { sighting_id: 'S-06', species: 'Grizzly Bear', park_id: 'P-04', status: 'Endangered', count: 11, predator_flag: true },
      { sighting_id: 'S-07', species: 'Marsh Crane', park_id: 'P-05', status: 'Endangered', count: 8, predator_flag: false },
      { sighting_id: 'S-08', species: 'Kit Fox', park_id: 'P-03', status: 'Stable', count: 12, predator_flag: true },
      { sighting_id: 'S-09', species: 'Mountain Lynx', park_id: 'P-04', status: 'Vulnerable', count: 5, predator_flag: true },
      { sighting_id: 'S-10', species: 'Mule Deer', park_id: 'P-01', status: 'Stable', count: 19, predator_flag: false },
    ],
  },
  parks_boundaries: {
    id: 'parks_boundaries',
    title: 'Parks & Boundaries',
    shortName: 'parks',
    accentColor: '#10B981',
    primaryKey: 'park_id',
    columns: ['park_id', 'park_name', 'biome', 'area_km2', 'protected_level'],
    rows: [
      { park_id: 'P-01', park_name: 'Alpine Crest', biome: 'Alpine', area_km2: 1420, protected_level: 'Strict' },
      { park_id: 'P-02', park_name: 'Cedar Valley', biome: 'Forest', area_km2: 980, protected_level: 'Strict' },
      { park_id: 'P-03', park_name: 'Red Mesa', biome: 'Desert', area_km2: 1650, protected_level: 'Buffer' },
      { park_id: 'P-04', park_name: 'Timber Ridge', biome: 'Forest', area_km2: 1210, protected_level: 'Strict' },
      { park_id: 'P-05', park_name: 'Willow Marsh', biome: 'Wetland', area_km2: 640, protected_level: 'Core' },
    ],
  },
  predator_logs: {
    id: 'predator_logs',
    title: 'Predator Tracking Logs',
    shortName: 'predator_logs',
    accentColor: '#F59E0B',
    primaryKey: 'log_id',
    foreignKey: 'park_id',
    columns: ['log_id', 'park_id', 'zone_sector', 'conflict_risk', 'incidents'],
    rows: [
      { log_id: 'L-101', park_id: 'P-01', zone_sector: 'North Pass', conflict_risk: 'High', incidents: 5 },
      { log_id: 'L-102', park_id: 'P-02', zone_sector: 'East Border', conflict_risk: 'High', incidents: 8 },
      { log_id: 'L-103', park_id: 'P-03', zone_sector: 'South Dune', conflict_risk: 'Low', incidents: 1 },
      { log_id: 'L-104', park_id: 'P-04', zone_sector: 'West Creek', conflict_risk: 'High', incidents: 11 },
      { log_id: 'L-105', park_id: 'P-05', zone_sector: 'Delta Rim', conflict_risk: 'Low', incidents: 2 },
    ],
  },
};

function hasExactRows(
  rows: DataRow[],
  expected: Array<Record<string, string | number | boolean>>,
  checkOrder = false
): boolean {
  if (rows.length !== expected.length) return false;
  const serialize = (r: Record<string, string | number | boolean>) =>
    Object.keys(r)
      .sort()
      .map((k) => `${k}:${String(r[k])}`)
      .join('|');
  const actualList = rows.map((r) => {
    const picked: Record<string, string | number | boolean> = {};
    for (const key of Object.keys(expected[0] ?? {})) {
      picked[key] = r[key];
    }
    return serialize(picked);
  });
  const expectedList = expected.map(serialize);
  if (checkOrder) {
    return actualList.every((v, i) => v === expectedList[i]);
  }
  const aSorted = [...actualList].sort();
  const eSorted = [...expectedList].sort();
  return aSorted.every((v, i) => v === eSorted[i]);
}

export const CHALLENGES: Challenge[] = [
  {
    id: 'c1-endangered-watch',
    number: 1,
    title: 'Endangered Watch',
    badge: 'Filter & Sort',
    question:
      'Find all Endangered species sightings with count >= 5, sorted from highest to lowest count, displaying species, status, and count.',
    objectiveSummary: 'WHERE status = Endangered AND count >= 5 -> ORDER BY count DESC -> SELECT species, status, count',
    baseTable: 'species_sightings',
    availableTables: ['species_sightings', 'parks_boundaries'],
    blocks: [
      {
        id: 'c1_where_endangered',
        category: 'WHERE',
        label: "WHERE status = 'Endangered'",
        sublabel: 'Keep Endangered rows',
        combinator: 'WHERE',
        column: 'status',
        operator: '=',
        value: 'Endangered',
      },
      {
        id: 'c1_and_count5',
        category: 'WHERE',
        label: 'AND count >= 5',
        sublabel: 'Minimum cluster of 5',
        combinator: 'AND',
        column: 'count',
        operator: '>=',
        value: 5,
      },
      {
        id: 'c1_order_desc',
        category: 'ORDER',
        label: 'ORDER BY count DESC',
        sublabel: 'Highest sightings first',
        orderByColumn: 'count',
        orderDir: 'DESC',
      },
      {
        id: 'c1_select_cols',
        category: 'SELECT',
        label: 'SELECT species, status, count',
        sublabel: 'Project 3 report columns',
        selectColumns: ['species', 'status', 'count'],
      },
      {
        id: 'c1_distractor_stable',
        category: 'WHERE',
        label: "WHERE status = 'Stable'",
        sublabel: 'Keep Stable rows',
        combinator: 'WHERE',
        column: 'status',
        operator: '=',
        value: 'Stable',
        isDistractor: true,
      },
    ],
    requiredCategories: ['WHERE', 'ORDER', 'SELECT'],
    targetColumns: ['species', 'status', 'count'],
    targetRowCount: 4,
    validateResult: (rows, columns) => {
      if (columns.length !== 3) return false;
      if (!columns.includes('species') || !columns.includes('status') || !columns.includes('count')) {
        return false;
      }
      return hasExactRows(
        rows,
        [
          { species: 'Grizzly Bear', status: 'Endangered', count: 11 },
          { species: 'Red Wolf', status: 'Endangered', count: 9 },
          { species: 'Marsh Crane', status: 'Endangered', count: 8 },
          { species: 'Snow Leopard', status: 'Endangered', count: 6 },
        ],
        true
      );
    },
    chart: {
      type: 'bar',
      title: 'Priority Endangered Clusters',
      subtitle: 'Verified sightings with 5+ individuals',
      labelColumn: 'species',
      valueColumn: 'count',
      unit: 'individuals',
      insight: 'Grizzly Bear (11) and Red Wolf (9) represent the largest priority clusters requiring immediate ranger patrol coverage.',
    },
    stampLabel: 'VERIFIED',
    conservationNote: 'Field census confirmed 34 individuals across 4 high-priority endangered populations.',
  },
  {
    id: 'c2-biome-sanctuary',
    number: 2,
    title: 'Biome Sanctuary Audit',
    badge: 'JOIN & NOT Logic',
    question:
      'Join Species Sightings with Parks & Boundaries on park_id, exclude Desert parks (biome != Desert), and sum total sightings per park_name.',
    objectiveSummary: 'JOIN parks ON park_id -> WHERE NOT biome = Desert -> GROUP BY park_name (SUM count)',
    baseTable: 'species_sightings',
    availableTables: ['species_sightings', 'parks_boundaries'],
    blocks: [
      {
        id: 'c2_join_parks',
        category: 'JOIN',
        label: 'JOIN parks ON park_id',
        sublabel: 'Bridge Sightings + Parks',
        joinTable: 'parks_boundaries',
        joinKey: 'park_id',
      },
      {
        id: 'c2_where_not_desert',
        category: 'WHERE',
        label: "WHERE NOT biome = 'Desert'",
        sublabel: 'Exclude arid desert parks',
        combinator: 'WHERE',
        negate: true,
        column: 'biome',
        operator: '=',
        value: 'Desert',
        requiredTable: 'parks_boundaries',
      },
      {
        id: 'c2_group_park',
        category: 'GROUP',
        label: 'GROUP BY park_name',
        sublabel: 'SUM(count) as total_count',
        groupByColumn: 'park_name',
        aggFunc: 'SUM',
        aggColumn: 'count',
        aggAlias: 'total_count',
        requiredTable: 'parks_boundaries',
      },
      {
        id: 'c2_order_total',
        category: 'ORDER',
        label: 'ORDER BY total_count DESC',
        sublabel: 'Top sanctuaries first',
        orderByColumn: 'total_count',
        orderDir: 'DESC',
      },
      {
        id: 'c2_distractor_desert',
        category: 'WHERE',
        label: "WHERE biome = 'Desert'",
        sublabel: 'Only desert parks',
        combinator: 'WHERE',
        column: 'biome',
        operator: '=',
        value: 'Desert',
        requiredTable: 'parks_boundaries',
        isDistractor: true,
      },
    ],
    requiredCategories: ['JOIN', 'WHERE', 'GROUP'],
    targetColumns: ['park_name', 'total_count'],
    targetRowCount: 4,
    validateResult: (rows, columns, joinedTables) => {
      if (!joinedTables.includes('parks_boundaries')) return false;
      if (!columns.includes('park_name') || !columns.includes('total_count')) return false;
      return hasExactRows(
        rows,
        [
          { park_name: 'Alpine Crest', total_count: 32 },
          { park_name: 'Cedar Valley', total_count: 23 },
          { park_name: 'Timber Ridge', total_count: 16 },
          { park_name: 'Willow Marsh', total_count: 8 },
        ],
        false
      );
    },
    chart: {
      type: 'bar',
      title: 'Non-Desert Sanctuary Sightings',
      subtitle: 'Total wildlife individuals aggregated by park',
      labelColumn: 'park_name',
      valueColumn: 'total_count',
      unit: 'sightings',
      insight: 'Alpine Crest leads non-desert reserves with 32 recorded sightings, followed by Cedar Valley (23).',
    },
    stampLabel: 'APPROVED',
    conservationNote: 'Table join cleanly mapped park boundaries to 79 sightings across 4 temperate and wetland reserves.',
  },
  {
    id: 'c3-at-risk-corridors',
    number: 3,
    title: 'At-Risk Wildlife Corridors',
    badge: 'OR Logic & Biome Grouping',
    question:
      'Join Sightings with Parks, keep rows that are Endangered OR Vulnerable, group by biome (SUM count), and sort by total_count DESC.',
    objectiveSummary: 'JOIN parks -> WHERE status = Endangered OR status = Vulnerable -> GROUP BY biome -> ORDER BY total_count DESC',
    baseTable: 'species_sightings',
    availableTables: ['species_sightings', 'parks_boundaries'],
    blocks: [
      {
        id: 'c3_join_parks',
        category: 'JOIN',
        label: 'JOIN parks ON park_id',
        sublabel: 'Link biome metadata',
        joinTable: 'parks_boundaries',
        joinKey: 'park_id',
      },
      {
        id: 'c3_where_endangered',
        category: 'WHERE',
        label: "WHERE status = 'Endangered'",
        sublabel: 'Match Endangered species',
        combinator: 'WHERE',
        column: 'status',
        operator: '=',
        value: 'Endangered',
      },
      {
        id: 'c3_or_vulnerable',
        category: 'WHERE',
        label: "OR status = 'Vulnerable'",
        sublabel: 'Union with Vulnerable',
        combinator: 'OR',
        column: 'status',
        operator: '=',
        value: 'Vulnerable',
      },
      {
        id: 'c3_group_biome',
        category: 'GROUP',
        label: 'GROUP BY biome',
        sublabel: 'SUM(count) as total_count',
        groupByColumn: 'biome',
        aggFunc: 'SUM',
        aggColumn: 'count',
        aggAlias: 'total_count',
        requiredTable: 'parks_boundaries',
      },
      {
        id: 'c3_order_desc',
        category: 'ORDER',
        label: 'ORDER BY total_count DESC',
        sublabel: 'Highest risk biome first',
        orderByColumn: 'total_count',
        orderDir: 'DESC',
      },
      {
        id: 'c3_distractor_and',
        category: 'WHERE',
        label: "AND status = 'Vulnerable'",
        sublabel: 'Impossible intersection',
        combinator: 'AND',
        column: 'status',
        operator: '=',
        value: 'Vulnerable',
        isDistractor: true,
      },
    ],
    requiredCategories: ['JOIN', 'WHERE', 'GROUP', 'ORDER'],
    targetColumns: ['biome', 'total_count'],
    targetRowCount: 4,
    validateResult: (rows, columns, joinedTables) => {
      if (!joinedTables.includes('parks_boundaries')) return false;
      if (!columns.includes('biome') || !columns.includes('total_count')) return false;
      return hasExactRows(
        rows,
        [
          { biome: 'Forest', total_count: 39 },
          { biome: 'Alpine', total_count: 13 },
          { biome: 'Wetland', total_count: 8 },
          { biome: 'Desert', total_count: 4 },
        ],
        true
      );
    },
    chart: {
      type: 'donut',
      title: 'At-Risk Wildlife by Biome',
      subtitle: 'Endangered + Vulnerable population share',
      labelColumn: 'biome',
      valueColumn: 'total_count',
      unit: 'individuals',
      insight: 'Forest corridors hold 60.9% (39 of 64) of all at-risk wildlife sightings, making forest connectivity top priority.',
    },
    stampLabel: 'VERIFIED',
    conservationNote: 'OR-predicate corridor analysis pinpointed 64 at-risk animals across 4 distinct biomes.',
  },
  {
    id: 'c4-predator-conflicts',
    number: 4,
    title: 'Predator Territory Conflicts',
    badge: '3-Table JOIN Finale',
    question:
      'Join Parks & Boundaries and Predator Tracking Logs on park_id, filter for predator_flag = true AND conflict_risk = High, group by park_name (SUM incidents), and sort highest first.',
    objectiveSummary: 'JOIN parks -> JOIN predator_logs -> WHERE predator_flag = true AND conflict_risk = High -> GROUP BY park_name -> ORDER BY total_incidents DESC',
    baseTable: 'species_sightings',
    availableTables: ['species_sightings', 'parks_boundaries', 'predator_logs'],
    blocks: [
      {
        id: 'c4_join_parks',
        category: 'JOIN',
        label: 'JOIN parks ON park_id',
        sublabel: 'Merge park boundaries',
        joinTable: 'parks_boundaries',
        joinKey: 'park_id',
      },
      {
        id: 'c4_join_predators',
        category: 'JOIN',
        label: 'JOIN predator_logs ON park_id',
        sublabel: 'Merge tracking incidents',
        joinTable: 'predator_logs',
        joinKey: 'park_id',
      },
      {
        id: 'c4_where_predator',
        category: 'WHERE',
        label: 'WHERE predator_flag = true',
        sublabel: 'Apex predators only',
        combinator: 'WHERE',
        column: 'predator_flag',
        operator: '=',
        value: true,
      },
      {
        id: 'c4_and_high_risk',
        category: 'WHERE',
        label: "AND conflict_risk = 'High'",
        sublabel: 'High-alert boundary zones',
        combinator: 'AND',
        column: 'conflict_risk',
        operator: '=',
        value: 'High',
        requiredTable: 'predator_logs',
      },
      {
        id: 'c4_group_park_incidents',
        category: 'GROUP',
        label: 'GROUP BY park_name',
        sublabel: 'SUM(incidents) as total_incidents',
        groupByColumn: 'park_name',
        aggFunc: 'SUM',
        aggColumn: 'incidents',
        aggAlias: 'total_incidents',
        requiredTable: 'parks_boundaries',
      },
      {
        id: 'c4_order_incidents',
        category: 'ORDER',
        label: 'ORDER BY total_incidents DESC',
        sublabel: 'Most critical zones first',
        orderByColumn: 'total_incidents',
        orderDir: 'DESC',
      },
      {
        id: 'c4_distractor_low',
        category: 'WHERE',
        label: "AND conflict_risk = 'Low'",
        sublabel: 'Low-risk buffer zones',
        combinator: 'AND',
        column: 'conflict_risk',
        operator: '=',
        value: 'Low',
        requiredTable: 'predator_logs',
        isDistractor: true,
      },
    ],
    requiredCategories: ['JOIN', 'WHERE', 'GROUP', 'ORDER'],
    targetColumns: ['park_name', 'total_incidents'],
    targetRowCount: 3,
    validateResult: (rows, columns, joinedTables) => {
      if (!joinedTables.includes('parks_boundaries') || !joinedTables.includes('predator_logs')) {
        return false;
      }
      if (!columns.includes('park_name') || !columns.includes('total_incidents')) return false;
      return hasExactRows(
        rows,
        [
          { park_name: 'Timber Ridge', total_incidents: 22 },
          { park_name: 'Alpine Crest', total_incidents: 10 },
          { park_name: 'Cedar Valley', total_incidents: 8 },
        ],
        true
      );
    },
    chart: {
      type: 'bar',
      title: 'Predator Territory Conflict Hotspots',
      subtitle: 'High-risk boundary incident load by park',
      labelColumn: 'park_name',
      valueColumn: 'total_incidents',
      unit: 'incident-links',
      insight: 'Timber Ridge (22) shows the highest predator-boundary overlap, triggering immediate wildlife crossing deployment.',
    },
    stampLabel: 'APPROVED',
    conservationNote: 'Multi-table conflict audit complete! Ranger corridors & boundary beacons dispatched to 3 hotspot reserves.',
  },
];
