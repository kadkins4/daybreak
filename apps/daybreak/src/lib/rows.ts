import type { SyncRow, SyncState } from "@daybreak/core";
import { useCallback, useMemo } from "react";

import { useTable } from "./sync";
import { fromColumns, toColumns, type TableName } from "./tables";

export interface RowStore<T extends { id: string }> {
  status: SyncState["status"];
  rows: T[];
  /** Add a row, or replace one with the same id. */
  save: (...rows: T[]) => void;
  remove: (id: string) => void;
  /** How many changes are waiting for a connection. Zero while online. */
  waiting: number;
}

/** A small table of whole rows. `columns` maps each field to its column. */
export function useRowStore<T extends { id: string }>(
  table: TableName,
  columns: Record<keyof T & string, string>
): RowStore<T> {
  const toItem = useCallback(
    (row: SyncRow) => fromColumns(row, columns) as T,
    [columns]
  );
  const { status, waiting, items, sync } = useTable(table, toItem);
  return useMemo(
    () => ({
      status,
      waiting,
      rows: Object.values(items),
      save(...rows) {
        for (const row of rows) sync.save(row.id, toColumns(row, columns));
      },
      remove: sync.remove,
    }),
    [status, waiting, items, sync, columns]
  );
}
