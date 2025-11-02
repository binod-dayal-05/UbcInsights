import { TRANSFORMATIONS, GROUP, APPLY, APPLYRULE, APPLYTOKEN } from "./EBNF";
import Decimal from "decimal.js";

// Main function to apply transformations
export function applyTransformations(transformations: TRANSFORMATIONS, items: any[]): any[] {
	const group = transformations.GROUP;
	const apply = transformations.APPLY;

	// Step 1: Apply GROUP to group the items
	const groupedItems = applyGroup(group, items);

	// Step 2: Apply APPLY rules (aggregations) to each group
	const transformedItems = groupedItems.map((group) => applyApplyRules(apply, group));

	return transformedItems;
}

function applyGroup(group: GROUP, items: any[]): any[] {
	const groupKeys = group.GROUP;
	const grouped = new Map<string, any[]>();

	for (const item of items) {
		const groupKey = groupKeys.map((key) => item[key]).join("_");

		if (!grouped.has(groupKey)) {
			grouped.set(groupKey, []);
		}

		grouped.get(groupKey)!.push(item);
	}

	return Array.from(grouped.values());
}

function applyApplyRules(apply: APPLY, item: any): any {
	return apply.map((rule: APPLYRULE) => {
		const applykey = Object.keys(rule)[0];
		const applyToken = Object.keys(rule[applykey])[0] as APPLYTOKEN;

		const key = rule[applykey][applyToken];
		const value = item[key];

		switch (applyToken) {
			case "MAX":
				return { [applykey]: Math.max(value) };
			case "MIN":
				return { [applykey]: Math.min(value) };
			case "AVG":
				let total = new Decimal(0);

				item.forEach((entry: any) => {
					total = total.add(new Decimal(entry[key]));
				});

				const numRows = item.length;
				const avg = total.toNumber() / numRows;

				return { [applykey]: Number(avg.toFixed(2)) };
			case "COUNT":
				const distinctValues = new Set<any>();

				item.forEach((entry: any) => {
					if (entry[key] !== null && entry[key] !== undefined) {
						distinctValues.add(entry[key]);
					}
				});

				return { [applykey]: distinctValues.size };
			case "SUM":
				let sum = new Decimal(0);

				item.forEach((entry: any) => {
					sum = sum.add(new Decimal(entry[key]));
				});

				return { [applykey]: sum.toFixed(2) };
			default:
		}
	});
}
