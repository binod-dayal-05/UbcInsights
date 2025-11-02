import { TRANSFORMATIONS, GROUP, APPLY, APPLYRULE, APPLYTOKEN, KEY, applyTokens } from "./EBNF";
import { validateMKey, validateSKey } from "./filterValidator";

export function validateTransformations(obj: any): obj is TRANSFORMATIONS {
	if (typeof obj !== "object" || obj === null) return false;

	const keys = Object.keys(obj);

	// Must have exactly one top-level key for TRANSFORMATIONS
	if (keys.length !== 1 || keys[0] !== "TRANSFORMATIONS") return false;

	const transformations = obj.TRANSFORMATIONS;

	if (typeof transformations !== "object" || transformations === null) return false;

	if (!("GROUP" in transformations)) return false;
	if (!("APPLY" in transformations)) return false;

	const group = transformations.GROUP;
	const apply = transformations.APPLY;

	if (!validateGroup(group)) return false;
	if (!validateApply(apply)) return false;

	return true;
}

function validateGroup(obj: any): obj is GROUP {
	if (typeof obj !== "object" || obj === null) return false;

	if (!("GROUP" in obj)) return false;

	const group = obj.GROUP;

	if (!Array.isArray(group)) return false;
	if (group.length === 0) return false;

	// Validate each key in the GROUP
	for (const key of group) {
		if (!validateKey(key)) return false;
	}

	return true;
}

function validateApply(obj: any): obj is APPLY {
	if (typeof obj !== "object" || obj === null) return false;

	if (!Array.isArray(obj)) return false;
	if (obj.length === 0) return false;

	for (const rule of obj) {
		if (!validateApplyRule(rule)) return false;
	}

	return true;
}

function validateApplyRule(obj: any): obj is APPLYRULE {
	if (typeof obj !== "object" || obj === null) return false;

	const keys = Object.keys(obj);
	if (keys.length !== 1) return false;

	const applykey = keys[0];
	const rule = obj[applykey];

	if (typeof rule !== "object" || rule === null) return false;

	const applyTokenKeys = Object.keys(rule);
	if (applyTokenKeys.length !== 1) return false;

	const applyToken = applyTokenKeys[0] as APPLYTOKEN;
	const key = rule[applyToken];

	if (!validateApplyToken(applyToken)) return false;

	if (!validateKey(key)) return false;

	return true;
}

function validateApplyToken(token: string): token is APPLYTOKEN {
	return applyTokens.includes(token as APPLYTOKEN);
}

function validateKey(key: string): key is KEY {
	return validateMKey(key) || validateSKey(key);
}
