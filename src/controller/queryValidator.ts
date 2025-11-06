import { QUERY, mkeys, skeys } from "./EBNF";
import { validateFilter } from "./filterValidator";
import { validateTransformations } from "./transformationValidator";
import { InsightError } from "./IInsightFacade";

import { InsightDatasetKind } from "./IInsightFacade";

export function validateQuery(query: any, kind?: InsightDatasetKind): query is QUERY {
	if (typeof query !== "object" || query === null) return false;

	// Check required keys
	if (!("WHERE" in query)) return false;
	if (!("OPTIONS" in query)) return false;

	// Reject any extra top-level keys beyond WHERE, OPTIONS, and optional TRANSFORMATIONS
	const allowedTopLevel = new Set(["WHERE", "OPTIONS", "TRANSFORMATIONS"]);
	for (const k of Object.keys(query)) {
		if (!allowedTopLevel.has(k)) return false;
	}

	// WHERE must be FILTER or empty object
	if (
		!validateFilter(query.WHERE, kind) &&
		!(typeof query.WHERE === "object" && Object.keys(query.WHERE).length === 0)
	) {
		return false;
	}

	// TRANSFORMATIONS validation (if present)
	if ("TRANSFORMATIONS" in query) {
		if (!validateTransformations(query.TRANSFORMATIONS)) {
			return false;
		}
	}

	// OPTIONS validation (depends on TRANSFORMATIONS context)
	if (!validateOptions(query.OPTIONS, query.TRANSFORMATIONS)) return false;

	// Extract dataset IDs from WHERE, TRANSFORMATIONS, COLUMNS/ORDER (dataset keys only)
	const datasetIds = new Set<string>();

	// Get dataset IDs from WHERE
	extractDatasetIdsFromFilter(query.WHERE, datasetIds);

	// From TRANSFORMATIONS (GROUP keys and APPLY inner KEYs)
	if (query.TRANSFORMATIONS) {
		for (const g of query.TRANSFORMATIONS.GROUP) {
			const id = safeExtractDatasetIdFromAnyKey(g);
			if (id) datasetIds.add(id);
		}
		for (const rule of query.TRANSFORMATIONS.APPLY) {
			const applyKey = Object.keys(rule)[0];
			const inner = rule[applyKey];
			const token = Object.keys(inner)[0];
			const k = inner[token];
			const id = safeExtractDatasetIdFromAnyKey(k);
			if (id) datasetIds.add(id);
		}
	}

	// Get dataset IDs from COLUMNS (ignore applykeys)
	for (const col of query.OPTIONS.COLUMNS) {
		const id = safeExtractDatasetIdFromAnyKey(col);
		if (id) datasetIds.add(id);
	}

	// Get dataset IDs from ORDER if present (string or object), ignore applykeys
	if (query.OPTIONS.ORDER) {
		const ord = query.OPTIONS.ORDER;
		if (typeof ord === "string") {
			const id = safeExtractDatasetIdFromAnyKey(ord);
			if (id) datasetIds.add(id);
		} else {
			for (const k of ord.keys) {
				const id = safeExtractDatasetIdFromAnyKey(k);
				if (id) datasetIds.add(id);
			}
		}
	}

	// Must reference exactly one dataset
	if (datasetIds.size !== 1) return false;

	return true;
}

function validateOptions(options: any, transformations?: any): boolean {
	if (typeof options !== "object" || options === null) return false;

	// OPTIONS must only contain allowed keys: COLUMNS (required) and ORDER (optional)
	const allowedOptionKeys = new Set(["COLUMNS", "ORDER"]);
	for (const key of Object.keys(options)) {
		if (!allowedOptionKeys.has(key)) return false; // reject unknown keys like SORT
	}

	if (!("COLUMNS" in options)) return false;

	if (!Array.isArray(options.COLUMNS)) return false;
	if (options.COLUMNS.length === 0) return false;

	const columns: string[] = options.COLUMNS;

	if (!transformations) {
		// No TRANSFORMATIONS: all columns must be dataset keys
		for (const col of columns) {
			if (typeof col !== "string") return false;
			if (!isDatasetKey(col)) return false;
		}
	} else {
		// With TRANSFORMATIONS: columns must be subset of GROUP keys or applykeys
		const groupKeys = new Set<string>(transformations.GROUP);
		const applyKeys = new Set<string>(collectApplyKeys(transformations));

		for (const col of columns) {
			if (typeof col !== "string") return false;
			if (applyKeys.has(col)) continue;
			// dataset key is allowed only if part of GROUP
			if (isDatasetKey(col) && groupKeys.has(col)) continue;
			return false;
		}
	}

	// ORDER validation
	if (options.ORDER !== undefined) {
		const order = options.ORDER;
		if (typeof order === "string") {
			// must be one of the columns
			if (!columns.includes(order)) return false;
			// If no transformations, also ensure it is a dataset key; if with transformations it can be applykey or dataset GROUP key
			if (!transformations && !isDatasetKey(order)) return false;
		} else {
			// object form { dir: DIRECTION, keys: KEY_LIST }
			if (typeof order !== "object" || order === null) return false;
			if (!("dir" in order) || !("keys" in order)) return false;
			// Reject any extra keys in ORDER beyond 'dir' and 'keys'
			const allowedOrderKeys = new Set(["dir", "keys"]);
			for (const ok of Object.keys(order)) {
				if (!allowedOrderKeys.has(ok)) return false;
			}
			if (!(order.dir === "UP" || order.dir === "DOWN")) return false;
			if (!Array.isArray(order.keys) || order.keys.length === 0) return false;
			for (const k of order.keys) {
				if (typeof k !== "string") return false;
				// Each ORDER key must be present in COLUMNS
				if (!columns.includes(k)) return false;
			}
		}
	}

	return true;
}

export function extractDatasetIdFromKey(key: string): string {
	// Key format: "courses_avg" or similar (with or without quotes)
	const match = key.match(/^"?([^_"]+)_/);
	if (!match || !match[1]) {
		throw new InsightError(`Invalid key format in COLUMNS: ${key}`);
	}
	return match[1];
}

function extractDatasetIdsFromFilter(filter: any, datasetIds: Set<string>): void {
	if (typeof filter !== "object" || filter === null) return;
	if (Object.keys(filter).length === 0) return;

	if ("AND" in filter || "OR" in filter) {
		const key = "AND" in filter ? "AND" : "OR";
		const filters = filter[key];
		if (Array.isArray(filters)) {
			for (const f of filters) {
				extractDatasetIdsFromFilter(f, datasetIds);
			}
		}
	} else if ("NOT" in filter) {
		extractDatasetIdsFromFilter(filter.NOT, datasetIds);
	} else if ("LT" in filter || "GT" in filter || "EQ" in filter) {
		const key = "LT" in filter ? "LT" : "GT" in filter ? "GT" : "EQ";
		const mcomp = filter[key];
		if (typeof mcomp === "object" && mcomp !== null) {
			const mkey = Object.keys(mcomp)[0];
			if (mkey) {
				const id = extractDatasetIdFromKey(mkey);
				if (id) datasetIds.add(id);
			}
		}
	} else if ("IS" in filter) {
		const scomp = filter.IS;
		if (typeof scomp === "object" && scomp !== null) {
			const skey = Object.keys(scomp)[0];
			if (skey) {
				const id = extractDatasetIdFromKey(skey);
				if (id) datasetIds.add(id);
			}
		}
	}
}

function isDatasetKey(key: string): boolean {
	if (typeof key !== "string") return false;
	const match = key.match(/^([^_]+)_(.+)$/);
	if (!match) return false;
	const field = match[2];
	return mkeys.includes(field) || skeys.includes(field);
}

function collectApplyKeys(transformations: any): string[] {
	const keys: string[] = [];
	if (!transformations || !Array.isArray(transformations.APPLY)) return keys;
	for (const rule of transformations.APPLY) {
		const applyKey = Object.keys(rule)[0];
		if (applyKey) keys.push(applyKey);
	}
	return keys;
}

function safeExtractDatasetIdFromAnyKey(anyKey: any): string | null {
	if (typeof anyKey !== "string") return null;
	if (!isDatasetKey(anyKey)) return null; // ignore applykeys
	try {
		return extractDatasetIdFromKey(anyKey);
	} catch {
		return null;
	}
}
