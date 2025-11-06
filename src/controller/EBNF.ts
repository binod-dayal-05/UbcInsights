// === QUERY GRAMMAR TYPES ===

export interface QUERY {
	WHERE: FILTER | Record<never, never>;
	OPTIONS: OPTIONS;
	TRANSFORMATIONS?: TRANSFORMATIONS;
}

// === FILTER GRAMMAR ===

export type FILTER = LOGICCOMPARISON | MCOMPARISON | SCOMPARISON | NEGATION;

export type LOGIC = "AND" | "OR";
export type MCOMPARATOR = "LT" | "GT" | "EQ";

export type LOGICCOMPARISON = Partial<{
	[key in LOGIC]: FILTER_LIST;
}>;

export type MCOMPARISON = {
	[c in MCOMPARATOR]: SingleKeyObject<MKEY, number>;
}[MCOMPARATOR];

export type SCOMPARISON = {
	IS: SingleKeyObject<SKEY, string>;
};

export interface NEGATION {
	NOT: FILTER;
}

// === KEYS AND FIELDS ===

export type IDSTRING = string;

export type MFIELD = "avg" | "pass" | "fail" | "audit" | "year" | "lat" | "lon" | "seats";
export type SFIELD =
	| "dept"
	| "id"
	| "instructor"
	| "title"
	| "uuid"
	| "fullname"
	| "shortname"
	| "number"
	| "name"
	| "address"
	| "type"
	| "furniture"
	| "href";

export type SKEY = `"${IDSTRING}_${SFIELD}"`;
export type MKEY = `"${IDSTRING}_${MFIELD}"`;
export type KEY = MKEY | SKEY;

export type FILTER_LIST = NonEmptyArray<FILTER>;
export type KEY_LIST = NonEmptyArray<KEY>;

// === OPTIONS GRAMMAR ===

export interface OPTIONS {
	COLUMNS: KEY[];
	ORDER?: SORT;
}

export type SORT =
	| {
			dir: DIRECTION;
			keys: KEY_LIST;
	  }
	| KEY;

export type DIRECTION = "UP" | "DOWN";

// === TRANSFORMATIONS GRAMMAR ===

export interface TRANSFORMATIONS {
	GROUP: KEY_LIST;
	APPLY: APPLY;
}

export type APPLY = NonEmptyArray<APPLYRULE>;

export type APPLYRULE = {
	[applykey: string]: {
		[t in APPLYTOKEN]: KEY;
	};
};

export type APPLYTOKEN = "MAX" | "MIN" | "AVG" | "COUNT" | "SUM";

// === UTILS ===

type SingleKeyObject<K extends string, V> = {
	[P in K]: { [key in P]: V };
}[K];

export type NonEmptyArray<T> = [T, ...T[]];

// === CONSTANTS ===

export const mkeys = ["avg", "pass", "fail", "audit", "year", "lat", "lon", "seats"]; // union of both kinds (legacy)
// Per-kind key lists
export const sectionsMKeys = ["avg", "pass", "fail", "audit", "year"] as const;
export const roomsMKeys = ["lat", "lon", "seats"] as const;
export const skeys = [
	// union of both kinds (legacy)
	"dept",
	"id",
	"instructor",
	"title",
	"uuid",
	"fullname",
	"shortname",
	"number",
	"name",
	"address",
	"type",
	"furniture",
	"href",
];
// Per-kind SKEY lists
export const sectionsSKeys = ["dept", "id", "instructor", "title", "uuid"] as const;
export const roomsSKeys = ["fullname", "shortname", "number", "name", "address", "type", "furniture", "href"] as const;
export const applyTokens = ["MAX", "MIN", "SUM", "COUNT", "AVG"];
