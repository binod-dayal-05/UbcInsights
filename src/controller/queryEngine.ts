import { QUERY } from "./EBNF";
import { applyFilter } from "./filterEngine";
import { ResultTooLargeError } from "./IInsightFacade";
import { applyTransformations } from "./transformationEngine";

export function executeQuery(query: QUERY, dataset: any[]): any[] {
	// Apply WHERE filter
	let results: any[] = [];

	if (Object.keys(query.WHERE).length === 0) {
		results = dataset; // No filter → all entries
	} else {
		results = dataset.filter((item) => applyFilter(query.WHERE, item));
	}

	// If TRANSFORMATIONS present, apply them BEFORE projection as per spec
	let working: any[] = results;
	if (query.TRANSFORMATIONS) {
		working = applyTransformations(query.TRANSFORMATIONS, results);
	}

	// Project to requested columns
	const columns = query.OPTIONS.COLUMNS;
	const projected = working.map((item) => {
		const out: any = {};
		for (const col of columns) {
			if (col in item) {
				// already present (GROUP key as AnyKey or applykey)
				out[col] = item[col];
				continue;
			}
			// Try mapping dataset field name to AnyKey (for non-transformation queries)
			const match = col.match(/^([^_]+)_(.+)$/);
			if (match) {
				const field = match[2];
				if (field in item) {
					out[col] = item[field];
				}
			}
		}
		return out;
	});

	// ORDER processing
	if (query.OPTIONS.ORDER) {
		const order = query.OPTIONS.ORDER;
		if (typeof order === "string") {
			projected.sort((a, b) => compareValues(a[order], b[order]));
		} else {
			const dir = order.dir;
			const keys = order.keys;
			const factor = dir === "DOWN" ? -1 : 1;
			projected.sort((a, b) => {
				for (const k of keys) {
					const cmp = compareValues(a[k], b[k]);
					if (cmp !== 0) return cmp * factor;
				}
				return 0;
			});
		}
	}

	// Check result size before proceeding
	if (projected.length > 5000) {
		throw new ResultTooLargeError("Query result exceeds 5000 rows");
	}

	return projected;
}

function compareValues(a: any, b: any): number {
	if (a < b) return -1;
	if (a > b) return 1;
	return 0;
}
