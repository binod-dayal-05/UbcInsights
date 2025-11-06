import { TRANSFORMATIONS, APPLY, APPLYRULE, APPLYTOKEN, KEY, applyTokens, KEY_LIST } from "./EBNF";
import { validateMKey, validateSKey } from "./filterValidator";

export function validateTransformations(obj: any): obj is TRANSFORMATIONS {
	if (typeof obj !== "object" || obj === null) return false;

	// Expect a TRANSFORMATIONS object directly with GROUP and APPLY properties
	if (!("GROUP" in obj)) return false;
	if (!("APPLY" in obj)) return false;

	// Reject any extra keys beyond GROUP and APPLY
	const allowedKeys = new Set(["GROUP", "APPLY"]);
	for (const k of Object.keys(obj)) {
		if (!allowedKeys.has(k)) return false;
	}

	const group = obj.GROUP;
	const apply = obj.APPLY;

	if (!validateGroup(group)) return false;
	if (!validateApply(apply)) return false;

	return true;
}

function validateGroup(obj: any): obj is KEY_LIST {
	// GROUP must be a non-empty array of valid keys
	if (!Array.isArray(obj)) return false;
	if (obj.length === 0) return false;

	for (const key of obj) {
		if (!validateKey(key)) return false;
	}
	return true;
}

function validateApply(obj: any): obj is APPLY {
	if (typeof obj !== "object" || obj === null) return false;

	if (!Array.isArray(obj)) return false;
	// APPLY may be empty per spec (APPLYRULE_LIST is optional)
	if (obj.length === 0) return true;

	const seenApplyKeys = new Set<string>();
	for (const rule of obj) {
		if (!validateApplyRule(rule)) return false;
		const applyKey = Object.keys(rule)[0];
		if (seenApplyKeys.has(applyKey)) return false; // applykey must be unique
		seenApplyKeys.add(applyKey);
	}

	return true;
}

function validateApplyRule(obj: any): obj is APPLYRULE {
	if (typeof obj !== "object" || obj === null) return false;

	const keys = Object.keys(obj);
	if (keys.length !== 1) return false;

	const applykey = keys[0];
	// applykey must be non-empty and must not contain underscore per grammar applykey ::= [^_]+
	if (typeof applykey !== "string" || applykey.length === 0) return false;
	if (applykey.includes("_")) return false;

	const rule = obj[applykey];

	if (typeof rule !== "object" || rule === null) return false;

	const applyTokenKeys = Object.keys(rule);
	if (applyTokenKeys.length !== 1) return false;

	const applyToken = applyTokenKeys[0] as APPLYTOKEN;
	const key = rule[applyToken];

	if (!validateApplyToken(applyToken)) return false;

	if (!validateKey(key)) return false;

	// Enforce numeric-only keys for MAX/MIN/AVG/SUM; COUNT allowed for any key
	if (applyToken !== "COUNT") {
		// numeric-only
		if (!validateMKey(key)) return false;
	}

	return true;
}

function validateApplyToken(token: string): token is APPLYTOKEN {
	return applyTokens.includes(token as APPLYTOKEN);
}

function validateKey(key: string): key is KEY {
	// Guard against non-string inputs to prevent runtime errors downstream
	if (typeof key !== "string") return false;
	return validateMKey(key) || validateSKey(key);
}
