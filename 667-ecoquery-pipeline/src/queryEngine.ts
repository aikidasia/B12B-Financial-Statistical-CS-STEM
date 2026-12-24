import { TABLES } from './data';
import type {
  CellValue,
  Challenge,
  CompareOp,
  DataRow,
  PipelineEvaluation,
  PipelineStepResult,
  QueryBlock,
  SafetyNetError,
  TableId,
} from './types';

function compareValues(actual: CellValue | undefined, op: CompareOp, target: CellValue): boolean {
  if (actual === undefined) return false;
  switch (op) {
    case '=':
      return actual === target;
    case '!=':
      return actual !== target;
    case '>=':
      return Number(actual) >= Number(target);
    case '<=':
      return Number(actual) <= Number(target);
    case '>':
      return Number(actual) > Number(target);
    case '<':
      return Number(actual) < Number(target);
  }
}

function testPredicate(row: DataRow, block: QueryBlock): boolean {
  if (!block.column || !block.operator || block.value === undefined) return true;
  const raw = compareValues(row[block.column], block.operator, block.value);
  return block.negate ? !raw : raw;
}

function buildSuggestedOrder(blocks: QueryBlock[]): string[] | undefined {
  const rank = (b: QueryBlock): number => {
    if (b.category === 'JOIN') return 1;
    if (b.category === 'WHERE') return b.combinator === 'WHERE' ? 2 : 3;
    if (b.category === 'GROUP') return 4;
    if (b.category === 'ORDER') return 5;
    if (b.category === 'SELECT') return 6;
    return 7;
  };
  const sorted = [...blocks].sort((a, b) => rank(a) - rank(b));
  const same = sorted.every((b, i) => b.id === blocks[i].id);
  return same ? undefined : sorted.map((b) => b.id);
}

export function evaluatePipeline(challenge: Challenge, blocks: QueryBlock[]): PipelineEvaluation {
  const baseTable = TABLES[challenge.baseTable];
  let currentRows: DataRow[] = baseTable.rows.map((r) => ({ ...r }));
  let currentColumns: string[] = [...baseTable.columns];
  const joinedTables: TableId[] = [challenge.baseTable];
  const steps: PipelineStepResult[] = [];
  let error: SafetyNetError | null = null;
  let hasGrouped = false;
  let hasProjected = false;

  // For OR combinator support, we keep the pre-WHERE working set when consecutive WHERE blocks appear
  let preWhereRows: DataRow[] | null = null;
  let activeWhereChain: QueryBlock[] = [];

  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    const inputCount = currentRows.length;

    // Reset WHERE chain if we leave WHERE category
    if (block.category !== 'WHERE') {
      preWhereRows = null;
      activeWhereChain = [];
    }

    if (block.category === 'JOIN') {
      const targetId = block.joinTable;
      const key = block.joinKey ?? 'park_id';
      if (!targetId) continue;

      if (hasGrouped) {
        error = {
          blockIndex: i,
          blockId: block.id,
          title: 'Join After Grouping',
          message: `Cannot run "${block.label}" after GROUP BY because individual join keys were already aggregated.`,
          fixHint: 'Move JOIN blocks to the start of the pipeline before GROUP BY.',
          canAutoReorder: true,
          suggestedOrder: buildSuggestedOrder(blocks),
        };
        steps.push({ block, inputCount, outputCount: inputCount, columns: [...currentColumns], error });
        break;
      }

      if (joinedTables.includes(targetId)) {
        error = {
          blockIndex: i,
          blockId: block.id,
          title: 'Duplicate Table Join',
          message: `Table "${TABLES[targetId].title}" is already joined in this pipeline.`,
          fixHint: 'Remove the duplicate JOIN block.',
        };
        steps.push({ block, inputCount, outputCount: inputCount, columns: [...currentColumns], error });
        break;
      }

      if (!currentColumns.includes(key)) {
        error = {
          blockIndex: i,
          blockId: block.id,
          title: 'Missing Join Key',
          message: `Column "${key}" is missing because an earlier SELECT block removed it.`,
          fixHint: 'Place SELECT at the end of the pipeline so join keys remain available.',
          canAutoReorder: true,
          suggestedOrder: buildSuggestedOrder(blocks),
        };
        steps.push({ block, inputCount, outputCount: inputCount, columns: [...currentColumns], error });
        break;
      }

      const rightTable = TABLES[targetId];
      const mergedRows: DataRow[] = [];
      for (const leftRow of currentRows) {
        for (const rightRow of rightTable.rows) {
          if (leftRow[key] === rightRow[key]) {
            mergedRows.push({ ...leftRow, ...rightRow });
          }
        }
      }
      currentRows = mergedRows;
      for (const col of rightTable.columns) {
        if (!currentColumns.includes(col)) {
          currentColumns.push(col);
        }
      }
      joinedTables.push(targetId);
      steps.push({ block, inputCount, outputCount: currentRows.length, columns: [...currentColumns] });
      continue;
    }

    if (block.category === 'WHERE') {
      const col = block.column ?? '';
      if (block.requiredTable && !joinedTables.includes(block.requiredTable)) {
        const needed = TABLES[block.requiredTable];
        error = {
          blockIndex: i,
          blockId: block.id,
          title: `Unjoined Column: ${col}`,
          message: `Column "${col}" belongs to "${needed.title}", which hasn't been joined yet!`,
          fixHint: `Snap "JOIN ${needed.shortName} ON park_id" before "${block.label}".`,
          canAutoReorder: blocks.some((b) => b.category === 'JOIN' && b.joinTable === block.requiredTable),
          suggestedOrder: buildSuggestedOrder(blocks),
        };
        steps.push({ block, inputCount, outputCount: inputCount, columns: [...currentColumns], error });
        break;
      }

      if (!currentColumns.includes(col)) {
        error = {
          blockIndex: i,
          blockId: block.id,
          title: `Column Not Available: ${col}`,
          message: hasGrouped
            ? `Column "${col}" was collapsed by GROUP BY. Row filters must run before grouping.`
            : hasProjected
              ? `Column "${col}" was dropped by an earlier SELECT block.`
              : `Column "${col}" does not exist in the active table stream.`,
          fixHint: 'Move WHERE filters before GROUP BY and SELECT.',
          canAutoReorder: true,
          suggestedOrder: buildSuggestedOrder(blocks),
        };
        steps.push({ block, inputCount, outputCount: inputCount, columns: [...currentColumns], error });
        break;
      }

      if ((block.combinator === 'AND' || block.combinator === 'OR') && activeWhereChain.length === 0) {
        error = {
          blockIndex: i,
          blockId: block.id,
          title: `${block.combinator} Without Base Filter`,
          message: `"${block.label}" combines with a preceding WHERE filter, but no WHERE block came before it.`,
          fixHint: 'Place a WHERE block first, then snap AND / OR right after it.',
          canAutoReorder: blocks.some((b) => b.category === 'WHERE' && b.combinator === 'WHERE'),
          suggestedOrder: buildSuggestedOrder(blocks),
        };
        steps.push({ block, inputCount, outputCount: inputCount, columns: [...currentColumns], error });
        break;
      }

      if (preWhereRows === null) {
        preWhereRows = currentRows;
      }
      activeWhereChain.push(block);

      // Evaluate left-to-right boolean chain on preWhereRows
      currentRows = preWhereRows.filter((row) => {
        let acc = testPredicate(row, activeWhereChain[0]);
        for (let w = 1; w < activeWhereChain.length; w++) {
          const wb = activeWhereChain[w];
          const res = testPredicate(row, wb);
          if (wb.combinator === 'OR') {
            acc = acc || res;
          } else {
            acc = acc && res;
          }
        }
        return acc;
      });

      if (currentRows.length === 0 && activeWhereChain.length >= 2) {
        error = {
          blockIndex: i,
          blockId: block.id,
          title: 'Zero Rows Matched (Contradictory Filter)',
          message: `"${block.label}" narrowed the dataset to 0 rows. Check if you need OR instead of AND, or a different value!`,
          fixHint: 'Undo this filter block and try a compatible predicate.',
        };
        steps.push({ block, inputCount, outputCount: 0, columns: [...currentColumns], error });
        break;
      }

      steps.push({ block, inputCount, outputCount: currentRows.length, columns: [...currentColumns] });
      continue;
    }

    if (block.category === 'GROUP') {
      const groupCol = block.groupByColumn ?? '';
      const aggCol = block.aggColumn ?? 'count';
      const aggAlias = block.aggAlias ?? 'total_count';

      if (hasGrouped) {
        error = {
          blockIndex: i,
          blockId: block.id,
          title: 'Duplicate GROUP BY',
          message: 'This pipeline already grouped the data stream once.',
          fixHint: 'Keep only one GROUP BY block per query.',
        };
        steps.push({ block, inputCount, outputCount: inputCount, columns: [...currentColumns], error });
        break;
      }

      if (block.requiredTable && !joinedTables.includes(block.requiredTable)) {
        const needed = TABLES[block.requiredTable];
        error = {
          blockIndex: i,
          blockId: block.id,
          title: `Unjoined Group Column: ${groupCol}`,
          message: `Cannot group by "${groupCol}" before joining "${needed.title}".`,
          fixHint: `Snap "JOIN ${needed.shortName} ON park_id" first.`,
          canAutoReorder: blocks.some((b) => b.category === 'JOIN' && b.joinTable === block.requiredTable),
          suggestedOrder: buildSuggestedOrder(blocks),
        };
        steps.push({ block, inputCount, outputCount: inputCount, columns: [...currentColumns], error });
        break;
      }

      if (!currentColumns.includes(groupCol) || (block.aggFunc === 'SUM' && !currentColumns.includes(aggCol))) {
        const missing = !currentColumns.includes(groupCol) ? groupCol : aggCol;
        error = {
          blockIndex: i,
          blockId: block.id,
          title: `Missing Column: ${missing}`,
          message: `GROUP BY requires "${missing}", which isn't present in the stream yet.`,
          fixHint: 'Ensure the required table is joined before GROUP BY.',
          canAutoReorder: true,
          suggestedOrder: buildSuggestedOrder(blocks),
        };
        steps.push({ block, inputCount, outputCount: inputCount, columns: [...currentColumns], error });
        break;
      }

      const buckets = new Map<string, { keyVal: CellValue; acc: number; rows: number }>();
      for (const row of currentRows) {
        const keyVal = row[groupCol];
        const mapKey = String(keyVal);
        const existing = buckets.get(mapKey);
        const addVal = block.aggFunc === 'COUNT' ? 1 : Number(row[aggCol] ?? 0);
        if (existing) {
          existing.acc += addVal;
          existing.rows += 1;
        } else {
          buckets.set(mapKey, { keyVal, acc: addVal, rows: 1 });
        }
      }

      currentRows = Array.from(buckets.values()).map((entry) => ({
        [groupCol]: entry.keyVal,
        [aggAlias]: entry.acc,
      }));
      currentColumns = [groupCol, aggAlias];
      hasGrouped = true;
      steps.push({ block, inputCount, outputCount: currentRows.length, columns: [...currentColumns] });
      continue;
    }

    if (block.category === 'ORDER') {
      const sortCol = block.orderByColumn ?? '';
      if (!currentColumns.includes(sortCol)) {
        error = {
          blockIndex: i,
          blockId: block.id,
          title: `Cannot Sort by "${sortCol}" Yet`,
          message: `"${sortCol}" doesn't exist yet at this stage of the pipeline.`,
          fixHint: sortCol.startsWith('total_')
            ? 'Snap GROUP BY before ORDER BY so the aggregated total column is created first.'
            : 'Make sure the column is joined and not removed before sorting.',
          canAutoReorder: true,
          suggestedOrder: buildSuggestedOrder(blocks),
        };
        steps.push({ block, inputCount, outputCount: inputCount, columns: [...currentColumns], error });
        break;
      }

      const dir = block.orderDir === 'ASC' ? 1 : -1;
      currentRows = [...currentRows].sort((a, b) => {
        const av = a[sortCol];
        const bv = b[sortCol];
        if (typeof av === 'number' && typeof bv === 'number') {
          return (av - bv) * dir;
        }
        return String(av).localeCompare(String(bv)) * dir;
      });
      steps.push({ block, inputCount, outputCount: currentRows.length, columns: [...currentColumns] });
      continue;
    }

    if (block.category === 'SELECT') {
      const cols = block.selectColumns ?? [];
      const missingCol = cols.find((c) => !currentColumns.includes(c));
      if (missingCol) {
        error = {
          blockIndex: i,
          blockId: block.id,
          title: `Missing Select Column: ${missingCol}`,
          message: `SELECT cannot project "${missingCol}" because it is not in the active stream.`,
          fixHint: 'Place SELECT at the end of the pipeline after JOIN / GROUP BY.',
          canAutoReorder: true,
          suggestedOrder: buildSuggestedOrder(blocks),
        };
        steps.push({ block, inputCount, outputCount: inputCount, columns: [...currentColumns], error });
        break;
      }

      currentRows = currentRows.map((row) => {
        const projected: DataRow = {};
        for (const col of cols) {
          projected[col] = row[col];
        }
        return projected;
      });
      currentColumns = [...cols];
      hasProjected = true;
      steps.push({ block, inputCount, outputCount: currentRows.length, columns: [...currentColumns] });
      continue;
    }
  }

  const matchesTarget =
    error === null &&
    blocks.length > 0 &&
    challenge.validateResult(currentRows, currentColumns, joinedTables);

  let progressHint = 'Drag or click query blocks below to build your pipeline.';
  if (error) {
    progressHint = `Pipeline paused: ${error.title}`;
  } else if (matchesTarget) {
    progressHint = 'Target query verified! Open your Conservation Report Card.';
  } else if (blocks.length > 0) {
    const missingCats = challenge.requiredCategories.filter(
      (cat) => !blocks.some((b) => b.category === cat)
    );
    if (missingCats.length > 0) {
      progressHint = `Pipeline active (${currentRows.length} rows) — still need: ${missingCats.join(', ')}`;
    } else {
      progressHint = `Pipeline active (${currentRows.length} rows) — check filter values or sort order against the goal.`;
    }
  }

  return {
    rows: currentRows,
    columns: currentColumns,
    joinedTables,
    steps,
    error,
    totalSourceRows: baseTable.rows.length,
    matchesTarget,
    progressHint,
  };
}
