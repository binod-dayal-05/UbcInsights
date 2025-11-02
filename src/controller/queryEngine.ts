import { QUERY } from "./EBNF";
import { applyFilter } from "./filterEngine";
import { ResultTooLargeError } from "./IInsightFacade";
import { applyTransformations } from "./transformationEngine";

export function executeQuery(query: QUERY, dataset: any[]): any[] {
	// Apply WHERE filter
	let results = [];

	if (Object.keys(query.WHERE).length === 0) {
		results = dataset; // No filter → all entries
	} else {
		results = dataset.filter((item) => applyFilter(query.WHERE, item));
	}

	// Check result size before proceeding
	if (results.length > 5000) {
		throw new ResultTooLargeError("Query result exceeds 5000 rows");
	}

	// Select columns
	const columns = query.OPTIONS.COLUMNS;

	let projected = results.map((item) => {
		const projectedItem: any = {};
		for (const col of columns) {
			// Extract the field name from the key (e.g., "courses_avg" -> "avg")
			const match = col.match(/^([^_]+)_(.+)$/);
			if (match) {
				const field = match[2];
				if (field in item) {
					projectedItem[col] = item[field];
				}
			}
		}
		return projectedItem;
	});

	if (query.TRANSFORMATIONS) {
		projected = applyTransformations(query.TRANSFORMATIONS, projected);
	}

	if (query.OPTIONS.ORDER) {
		const orderKey = query.OPTIONS.ORDER;

		if (typeof orderKey === "string") {
			projected.sort((a, b) => {
				const aVal = a[orderKey];
				const bVal = b[orderKey];

				if (aVal < bVal) return -1;
				if (aVal > bVal) return 1;
				return 0;
			});
		} else {
			const { dir, keys } = orderKey;
			const isAscending = dir === "UP";

			const field = Array.isArray(keys) ? keys[0] : keys;

			projected.sort((a, b) => {
				const aVal = a[field];
				const bVal = b[field];

				if (aVal < bVal) return isAscending ? -1 : 1;
				if (aVal > bVal) return isAscending ? 1 : -1;
				return 0;
			});
		}
	}

	return projected;
}
