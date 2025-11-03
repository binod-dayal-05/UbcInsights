import { TRANSFORMATIONS, APPLY, APPLYTOKEN, KEY_LIST } from "./EBNF";
import Decimal from "decimal.js";

type GroupBucket = {
	items: any[];
	groupKeyValues: Record<string, string | number>;
};

// Main function to apply transformations
export function applyTransformations(transformations: TRANSFORMATIONS, items: any[]): any[] {
	const groupKeys = transformations.GROUP;
	const applyRules = transformations.APPLY;

	// Step 1: group items by GROUP keys
	const groupedBuckets = applyGroup(groupKeys, items);

	// Step 2: compute APPLY aggregations for each group and emit rows that include
	// all GROUP keys (as AnyKeys) and all applykeys
	const transformedItems = groupedBuckets.map((bucket) => applyApplyRules(applyRules, bucket));

	return transformedItems;
}

function applyGroup(groupKeys: KEY_LIST, items: any[]): GroupBucket[] {
	const grouped = new Map<string, GroupBucket>();

	for (const item of items) {
		// Build the composite key and remember the actual GROUP key values
		const keyParts: string[] = [];
		const groupKeyValues: Record<string, string | number> = {};

		for (const k of groupKeys) {
			const [_, field] = k.split("_");
			const value = item[field];
			keyParts.push(String(value));
			groupKeyValues[k] = value;
		}

		const compositeKey = keyParts.join("__|__");

		if (!grouped.has(compositeKey)) {
			grouped.set(compositeKey, { items: [], groupKeyValues });
		}

		grouped.get(compositeKey)!.items.push(item);
	}

	return Array.from(grouped.values());
}

function applyApplyRules(apply: APPLY, bucket: GroupBucket): any {
	// Start with GROUP key values
	const result: Record<string, string | number> = { ...bucket.groupKeyValues };

	for (const applyRule of apply) {
		const applyKey = Object.keys(applyRule)[0];
		const applyObj = applyRule[applyKey];
		const applyToken = Object.keys(applyObj)[0] as APPLYTOKEN;
		const anyKey = applyObj[applyToken];

		// anyKey can be a dataset AnyKey (e.g., "sections_avg")
		const [, field] = (anyKey as string).split("_");

		switch (applyToken) {
			case "MAX":
				result[applyKey] = applyMax(bucket.items, field);
				break;
			case "MIN":
				result[applyKey] = applyMin(bucket.items, field);
				break;
			case "AVG":
				result[applyKey] = applyAvg(bucket.items, field);
				break;
			case "COUNT":
				result[applyKey] = applyCount(bucket.items, field);
				break;
			case "SUM":
				result[applyKey] = applySum(bucket.items, field);
				break;
			default:
				throw new Error(`Unsupported apply token: ${applyToken}`);
		}
	}

	return result;
}

// Helper functions for each aggregation type

function applyMax(group: any[], field: string): number {
	let max = Number.NEGATIVE_INFINITY;
	for (const item of group) {
		const value = Number(item[field]);
		if (value > max) max = value;
	}
	return max;
}

function applyMin(group: any[], field: string): number {
	let min = Number.POSITIVE_INFINITY;
	for (const item of group) {
		const value = Number(item[field]);
		if (value < min) min = value;
	}
	return min;
}

function applyAvg(group: any[], field: string): number {
	let total = new Decimal(0);
	for (const item of group) {
		const v = new Decimal(Number(item[field]));
		total = total.add(v);
	}
	const avg = total.dividedBy(group.length);
	return Number(avg.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toString());
}

function applyCount(group: any[], field: string): number {
	const unique = new Set<any>();
	for (const item of group) unique.add(item[field]);
	return unique.size;
}

function applySum(group: any[], field: string): number {
	let total = new Decimal(0);
	for (const item of group) total = total.add(new Decimal(Number(item[field])));
	return Number(total.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toString());
}
