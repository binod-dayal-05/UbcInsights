import { FILTER } from "./EBNF";

export function applyFilter(filter: FILTER, item: any): boolean {
	if ("AND" in filter) {
		const subFilters = filter.AND!;
		return subFilters.every((sub) => applyFilter(sub, item));
	}
	if ("OR" in filter) {
		const subFilters = filter.OR!;
		return subFilters.some((sub) => applyFilter(sub, item));
	}
	if ("LT" in filter) {
		const mcomp = filter.LT!;
		return applyMComparison(mcomp, item, (a, b) => a < b);
	}
	if ("GT" in filter) {
		const mcomp = filter.GT!;
		return applyMComparison(mcomp, item, (a, b) => a > b);
	}
	if ("EQ" in filter) {
		const mcomp = filter.EQ!;
		return applyMComparison(mcomp, item, (a, b) => a === b);
	}
	if ("IS" in filter) {
		const scomp = filter.IS!;
		return applySComparison(scomp, item);
	}
	if ("NOT" in filter) {
		return !applyFilter(filter.NOT!, item);
	}

	return false;
}

function applyMComparison(mcomp: any, item: any, comparator: (a: number, b: number) => boolean): boolean {
	const mkey = Object.keys(mcomp)[0];
	const value = mcomp[mkey];

	const match = mkey.match(/^([^_]+)_(.+)$/);
	if (!match) return false;

	const field = match[2];

	return comparator(item[field], value);
}

function applySComparison(scomp: any, item: any): boolean {
	const skey = Object.keys(scomp)[0];
	const pattern = scomp[skey];

	// Extract field name from key (e.g., "courses_dept" -> "dept")
	const match = skey.match(/^([^_]+)_(.+)$/);
	if (!match) return false;

	const field = match[2];

	const strVal = item[field];

	// Handle wildcard * at start/end of pattern
	// Escape special regex characters except *
	const escapedPattern = pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
	const regexPattern = "^" + escapedPattern.replace(/\*/g, ".*") + "$";
	const regex = new RegExp(regexPattern);

	return regex.test(strVal);
}
