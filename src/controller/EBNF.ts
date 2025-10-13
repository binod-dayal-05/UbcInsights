// === QUERY GRAMMAR TYPES ===

export interface QUERY {
	WHERE: FILTER | Record<never, never>;
	OPTIONS: OPTIONS;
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

export type MFIELD = "avg" | "pass" | "fail" | "audit" | "year";
export type SFIELD = "dept" | "id" | "instructor" | "title" | "uuid";

export type SKEY = `"${IDSTRING}_${SFIELD}"`;
export type MKEY = `"${IDSTRING}_${MFIELD}"`;
export type KEY = MKEY | SKEY;

export type FILTER_LIST = NonEmptyArray<FILTER>;

// === OPTIONS GRAMMAR ===

export interface OPTIONS {
	COLUMNS: KEY[];
	ORDER?: KEY;
}

// === UTILS ===

type SingleKeyObject<K extends string, V> = {
	[P in K]: { [key in P]: V };
}[K];

export type NonEmptyArray<T> = [T, ...T[]];

// === CONSTANTS ===

export const mkeys = ["avg", "pass", "fail", "audit", "year"];
export const skeys = ["dept", "id", "instructor", "title", "uuid"];
