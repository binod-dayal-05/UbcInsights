import { QUERY, mkeys, skeys } from "./EBNF";
import { validateFilter } from "./filterValidator";
import { validateTransformations } from "./transformationValidator";
import { InsightError } from "./IInsightFacade";

export function validateQuery(query: any): query is QUERY {
	if (typeof query !== "object" || query === null) return false;

	// Check required keys
	if (!("WHERE" in query)) return false;
	if (!("OPTIONS" in query)) return false;

	// WHERE must be FILTER or empty object
	if (!validateFilter(query.WHERE) && !(typeof query.WHERE === "object" && Object.keys(query.WHERE).length === 0)) {
		return false;
	}

	// OPTIONS validation
	if (!validateOptions(query.OPTIONS)) return false;

	// Extract dataset IDs from WHERE and COLUMNS
	const datasetIds = new Set<string>();

	// Get dataset IDs from WHERE
	extractDatasetIdsFromFilter(query.WHERE, datasetIds);

	// Get dataset IDs from COLUMNS
	for (const col of query.OPTIONS.COLUMNS) {
		const id = extractDatasetIdFromKey(col);
		if (id) datasetIds.add(id);
	}

	// Get dataset ID from ORDER if present
	if (query.OPTIONS.ORDER) {
		const id = extractDatasetIdFromKey(query.OPTIONS.ORDER);
		datasetIds.add(id);
	}

	if ("TRANSFORMATIONS" in query) {
		if (!validateTransformations(query.TRANSFORMATIONS)) {
			return false;
		}
	}

	// Must reference exactly one dataset
	if (datasetIds.size !== 1) return false;

	return true;
}

function validateOptions(options: any): boolean {
	if (typeof options !== "object" || options === null) return false;

	if (!("COLUMNS" in options)) return false;

	if (!Array.isArray(options.COLUMNS)) return false;
	if (options.COLUMNS.length === 0) return false;

	for (const col of options.COLUMNS) {
		if (typeof col !== "string") return false;
		if (!validateKey(col)) return false;
	}

	if (options.ORDER !== undefined) {
		if (typeof options.ORDER !== "string") return false;
		if (!validateKey(options.ORDER)) return false;

		// ORDER must be in COLUMNS
		if (!options.COLUMNS.includes(options.ORDER)) return false;
	}

	return true;
}

function validateKey(key: string): boolean {
	// Key should match pattern: idstring_field
	const match = key.match(/^([^_]+)_(.+)$/);
	if (!match) return false;

	const [, idstring, field] = match;

	// idstring should not be empty or whitespace only
	if (!idstring || /^\s*$/.test(idstring)) return false;

	// field must be valid mfield or sfield
	if (!mkeys.includes(field) && !skeys.includes(field)) return false;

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
