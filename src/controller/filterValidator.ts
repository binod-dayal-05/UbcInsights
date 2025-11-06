import {
	FILTER,
	LOGICCOMPARISON,
	MCOMPARISON,
	SCOMPARISON,
	NEGATION,
	LOGIC,
	MCOMPARATOR,
	mkeys,
	skeys,
	sectionsMKeys,
	roomsMKeys,
	sectionsSKeys,
	roomsSKeys,
} from "./EBNF";
import { InsightDatasetKind } from "./IInsightFacade";

export function validateFilter(obj: any, kind?: InsightDatasetKind): obj is FILTER {
	if (typeof obj !== "object" || obj === null) return false;

	const keys = Object.keys(obj);

	// Must have exactly one top-level key (e.g., LT, IS, AND, NOT, etc.)
	if (keys.length !== 1) return false;

	if (validateLogicComparison(obj, kind)) return true;
	if (validateMComparison(obj, kind)) return true;
	if (validateSComparison(obj, kind)) return true;
	if (validateNegation(obj, kind)) return true;

	return false;
}

function validateLogicComparison(obj: any, kind?: InsightDatasetKind): obj is LOGICCOMPARISON {
	if (typeof obj !== "object" || obj === null) return false;

	const logicKeys: LOGIC[] = ["AND", "OR"];

	// Must have exactly one key from logicKeys
	const keys = Object.keys(obj).filter((k) => logicKeys.includes(k as LOGIC));
	if (keys.length !== 1) return false;

	const logic = keys[0] as LOGIC;

	const filters = obj[logic];
	if (!Array.isArray(filters) || filters.length === 0) return false;

	for (const filter of filters) {
		if (!validateFilter(filter, kind)) return false;
	}

	return true;
}

function validateMComparison(obj: any, kind?: InsightDatasetKind): obj is MCOMPARISON {
	if (typeof obj !== "object" || obj === null) return false;

	const comparators: MCOMPARATOR[] = ["LT", "GT", "EQ"];

	// Must have exactly one comparator key
	const keys = Object.keys(obj).filter((k) => comparators.includes(k as MCOMPARATOR));
	if (keys.length !== 1) return false;

	const comparator = keys[0] as MCOMPARATOR;
	const mcomp = obj[comparator];

	if (typeof mcomp !== "object" || mcomp === null) return false;

	// Must have exactly one mkey key
	const mkeysList = Object.keys(mcomp);
	if (mkeysList.length !== 1) return false;

	const mkey = mkeysList[0];
	const val = mcomp[mkey];

	if (typeof val !== "number") return false;

	// Validate mkey format: idstring_mfield
	if (!validateMKey(mkey, kind)) return false;

	return true;
}

function validateSComparison(obj: any, kind?: InsightDatasetKind): obj is SCOMPARISON {
	if (typeof obj !== "object" || obj === null) return false;

	if (!("IS" in obj)) return false;

	const isObj = obj.IS;

	if (typeof isObj !== "object" || isObj === null) return false;

	const keys = Object.keys(isObj);

	if (keys.length !== 1) return false;

	const key = keys[0];
	const val = isObj[key];

	if (typeof val !== "string") return false;

	// Validate skey format: idstring_sfield
	if (!validateSKey(key, kind)) return false;

	// Validate wildcard format
	if (!validateWildcard(val)) return false;

	return true;
}

function validateNegation(obj: any, kind?: InsightDatasetKind): obj is NEGATION {
	if (typeof obj !== "object" || obj === null) return false;

	if (!("NOT" in obj)) return false;

	const keys = Object.keys(obj);
	if (keys.length !== 1) return false;

	return validateFilter(obj.NOT, kind);
}

export function validateMKey(key: string, kind?: InsightDatasetKind): boolean {
	const match = key.match(/^([^_]+)_(.+)$/);
	if (!match) return false;

	const [, idstring, field] = match;

	// idstring should not be empty or whitespace only
	if (!idstring || /^\s*$/.test(idstring)) return false;

	// field must be valid mfield
	if (kind === InsightDatasetKind.Sections) {
		return sectionsMKeys.includes(field as any);
	}
	if (kind === InsightDatasetKind.Rooms) {
		return roomsMKeys.includes(field as any);
	}
	return mkeys.includes(field);
}

export function validateSKey(key: string, kind?: InsightDatasetKind): boolean {
	const match = key.match(/^([^_]+)_(.+)$/);
	if (!match) return false;

	const [, idstring, field] = match;

	// idstring should not be empty or whitespace only
	if (!idstring || /^\s*$/.test(idstring)) return false;

	// field must be valid sfield
	if (kind === InsightDatasetKind.Sections) {
		return sectionsSKeys.includes(field as any);
	}
	if (kind === InsightDatasetKind.Rooms) {
		return roomsSKeys.includes(field as any);
	}
	return skeys.includes(field);
}

function validateWildcard(value: string): boolean {
	// Wildcard * can only appear at start and/or end, not in the middle
	const firstStar = value.indexOf("*");
	const lastStar = value.lastIndexOf("*");

	if (firstStar === -1) return true; // No wildcards is valid

	// If wildcards exist, they must be at positions 0 and/or length-1
	if (firstStar !== 0 && firstStar !== value.length - 1) return false;
	if (lastStar !== 0 && lastStar !== value.length - 1) return false;

	// Check if there are wildcards in the middle
	for (let i = 1; i < value.length - 1; i++) {
		if (value[i] === "*") return false;
	}

	return true;
}
