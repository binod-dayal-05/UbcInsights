import {
	IInsightFacade,
	InsightDatasetKind,
	InsightResult,
	ResultTooLargeError,
	InsightError,
	NotFoundError,
} from "../../src/controller/IInsightFacade";
import InsightFacade from "../../src/controller/InsightFacade";
import { clearDisk, getContentFromArchives, loadTestQuery } from "../TestUtil";

import { expect, use } from "chai";
import chaiAsPromised from "chai-as-promised";

use(chaiAsPromised);

export interface ITestQuery {
	title?: string;
	input: unknown;
	errorExpected: boolean;
	expected: any;
}

describe("InsightFacade", function () {
	let facade: IInsightFacade;

	// Declare datasets used in tests. You should add more datasets like this!
	let sections: string;
	let rooms: string;

	before(async function () {
		// This block runs once and loads the datasets.
		sections = await getContentFromArchives("pair.zip");
		rooms = await getContentFromArchives("campus.zip");
	});

	describe("AddDatasetRooms", function () {
		beforeEach(async function () {
			await clearDisk();
			facade = new InsightFacade();
		});

		it("should successfully add a rooms dataset", async function () {
			const result = await facade.addDataset("ubc", rooms, InsightDatasetKind.Rooms);
			expect(result).to.have.members(["ubc"]);
		});

		it("should reject when adding a sections dataset as a room dataset", async function () {
			try {
				const result = await facade.addDataset("ubc", sections, InsightDatasetKind.Rooms);
				expect(result).to.have.members(["ubc"]);
			} catch (e) {
				expect(e).to.be.instanceOf(InsightError);
			}
		});

		it("should reject duplicate id", async function () {
			try {
				const result = await facade.addDataset("ubc", sections, InsightDatasetKind.Sections);
				expect(result).to.contain("ubc");
				await facade.addDataset("ubc", rooms, InsightDatasetKind.Rooms);
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});
	});

	describe("AddDataset", function () {
		beforeEach(async function () {
			await clearDisk();
			facade = new InsightFacade();
		});

		it("should reject with  an empty dataset id", async function () {
			// Read the "Free Mutant Walkthrough" in the spec for tips on how to get started!
			try {
				await facade.addDataset("", sections, InsightDatasetKind.Sections);
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("should successfully add a dataset (first)", async function () {
			const result = await facade.addDataset("ubc", sections, InsightDatasetKind.Sections);
			expect(result).to.have.members(["ubc"]);
		});

		it("should successfully add a dataset (second)", async function () {
			const result = await facade.addDataset("ubc", sections, InsightDatasetKind.Sections);

			return expect(result).to.have.members(["ubc"]);
		});

		it("should reject white space id", async function () {
			try {
				await facade.addDataset("  ", sections, InsightDatasetKind.Sections);
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("should reject id with underscore in middle", async function () {
			try {
				await facade.addDataset("test_underscore", sections, InsightDatasetKind.Sections);
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("should reject id with underscore prefix", async function () {
			try {
				await facade.addDataset("_ubc", sections, InsightDatasetKind.Sections);
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("should reject id with underscore postfix", async function () {
			try {
				await facade.addDataset("ubc_", sections, InsightDatasetKind.Sections);
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("should reject id with underscore prefix and postfix", async function () {
			try {
				await facade.addDataset("_ubc_", sections, InsightDatasetKind.Sections);
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("should reject duplicate id", async function () {
			try {
				const result = await facade.addDataset("ubc", sections, InsightDatasetKind.Sections);
				expect(result).to.contain("ubc");
				await facade.addDataset("ubc", sections, InsightDatasetKind.Sections);
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("should reject invalid JSON", async function () {
			try {
				const test: string = await getContentFromArchives("invalidJSON.zip");
				await facade.addDataset("ubc", test, InsightDatasetKind.Sections);
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("should reject invalid folder structure", async function () {
			try {
				const test: string = await getContentFromArchives("invalidFolder.zip");
				await facade.addDataset("ubc", test, InsightDatasetKind.Sections);
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("should reject invalid dataset base64", async function () {
			try {
				await facade.addDataset("ubc", "not base64, content", InsightDatasetKind.Sections);
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("should reject no sections", async function () {
			try {
				await facade.addDataset("ubc", "", InsightDatasetKind.Sections);
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("should reject empty sections", async function () {
			try {
				const test: string = await getContentFromArchives("emptySectionOnly.zip");
				await facade.addDataset("ubc", test, InsightDatasetKind.Sections);
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("should reject invalid kind", async function () {
			try {
				await facade.addDataset("ubc", sections, null as any);
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});
	});

	describe("RemoveDataset", function () {
		beforeEach(async function () {
			await clearDisk();
			facade = new InsightFacade();
		});

		it("should reject non-existant remove", async function () {
			try {
				await facade.addDataset("ubc", sections, InsightDatasetKind.Sections);
				await facade.removeDataset("ubc2");
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(NotFoundError);
			}
		});

		it("should reject empty remove", async function () {
			try {
				await facade.addDataset("ubc", sections, InsightDatasetKind.Sections);
				await facade.removeDataset("");
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("should reject invalid id", async function () {
			try {
				await facade.addDataset("ubc", sections, InsightDatasetKind.Sections);
				await facade.removeDataset("invalid_id");
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("should reject invalid id whitespace", async function () {
			try {
				await facade.addDataset("ubc", sections, InsightDatasetKind.Sections);
				await facade.removeDataset("  ");
				expect.fail("Should have thrown!");
			} catch (err) {
				expect(err).to.be.instanceOf(InsightError);
			}
		});

		it("should remove successfully", async function () {
			try {
				await facade.addDataset("ubc", sections, InsightDatasetKind.Sections);
				const result = await facade.removeDataset("ubc");
				expect(result).to.be.equal("ubc");
			} catch (_err) {
				expect.fail("Should not have thrown!");
			}
		});

		it("should delete in memory cache", async function () {
			try {
				await facade.addDataset("ubc", sections, InsightDatasetKind.Sections);
				await facade.removeDataset("ubc");
				const datasets = await facade.listDatasets();
				expect(datasets.length).to.be.equal(0);
			} catch (_err) {
				expect.fail("Should not have thrown!");
			}
		});
	});

	describe("ListDataset", function () {
		beforeEach(async function () {
			await clearDisk();
			facade = new InsightFacade();
		});

		it("should list all dataset", async function () {
			try {
				await facade.addDataset("ubc1", sections, InsightDatasetKind.Sections);
				await facade.addDataset("ubc2", sections, InsightDatasetKind.Sections);
				const datasets = await facade.listDatasets();

				expect(datasets).to.deep.equal([
					{
						id: "ubc1",
						kind: InsightDatasetKind.Sections,
						numRows: 64612,
					},
					{
						id: "ubc2",
						kind: InsightDatasetKind.Sections,
						numRows: 64612,
					},
				]);
			} catch (_err) {
				expect.fail("Should not have thrown!");
			}
		});

		it("should list all dataset rooms", async function () {
			try {
				await facade.addDataset("rooms1", rooms, InsightDatasetKind.Rooms);
				await facade.addDataset("rooms2", rooms, InsightDatasetKind.Rooms);
				const datasets = await facade.listDatasets();

				expect(datasets).to.deep.equal([
					{
						id: "rooms1",
						kind: InsightDatasetKind.Rooms,
						numRows: 364,
					},
					{
						id: "rooms2",
						kind: InsightDatasetKind.Rooms,
						numRows: 364,
					},
				]);
			} catch (_err) {
				expect.fail("Should not have thrown!");
			}
		});
	});

	describe("PerformQuery", function () {
		/**
		 * Loads the TestQuery specified in the test name and asserts the behaviour of performQuery.
		 *
		 * Note: the 'this' parameter is automatically set by Mocha and contains information about the test.
		 */
		async function checkQuery(this: Mocha.Context): Promise<void> {
			if (!this.test) {
				throw new Error(
					"Invalid call to checkQuery." +
						"Usage: 'checkQuery' must be passed as the second parameter of Mocha's it(..) function." +
						"Do not invoke the function directly."
				);
			}
			// Destructuring assignment to reduce property accesses
			const { input, expected, errorExpected } = await loadTestQuery(this.test.title);
			let result: InsightResult[] = []; // dummy value before being reassigned
			try {
				result = await facade.performQuery(input);
			} catch (err) {
				if (!errorExpected) {
					expect.fail(`performQuery threw unexpected error: ${err}`);
				}

				// Expected an error and got it
				if (expected === "ResultTooLargeError") {
					expect(err).to.be.instanceOf(ResultTooLargeError);
				} else {
					expect(err).to.be.instanceOf(InsightError);
				}

				return;
			}

			if (errorExpected) {
				expect.fail(`performQuery resolved when it should have rejected with ${expected}`);
			}

			// Did not expect error and did not get it
			expect(result).to.have.deep.members(expected);
			expect(result.length).to.deep.equal(expected.length);
		}

		before(async function () {
			facade = new InsightFacade();

			await clearDisk();

			// Add the datasets to InsightFacade once.
			// Will *fail* if there is a problem reading ANY dataset.
			const loadDatasetPromises: Promise<string[]>[] = [
				facade.addDataset("sections", sections, InsightDatasetKind.Sections),
				facade.addDataset("rooms", rooms, InsightDatasetKind.Rooms),
			];

			try {
				await Promise.all(loadDatasetPromises);
			} catch (err) {
				throw new Error(`In PerformQuery Before hook, dataset(s) failed to be added. \n${err}`);
			}
		});

		after(async function () {
			await clearDisk();
		});

		it("should reject if query is a string", async () => {
			await expect(facade.performQuery("not an object")).to.be.rejectedWith(InsightError);
		});

		it("should reject if query is a number", async () => {
			await expect(facade.performQuery(42)).to.be.rejectedWith(InsightError);
		});

		it("should reject if query is a boolean", async () => {
			await expect(facade.performQuery(true)).to.be.rejectedWith(InsightError);
		});

		it("should reject if query is null", async () => {
			await expect(facade.performQuery(null)).to.be.rejectedWith(InsightError);
		});

		it("should reject if query is undefined", async () => {
			await expect(facade.performQuery(undefined)).to.be.rejectedWith(InsightError);
		});

		it("should reject if query is an array", async () => {
			await expect(facade.performQuery([])).to.be.rejectedWith(InsightError);
		});

		it("should reject if query is an empty object", async () => {
			await expect(facade.performQuery({})).to.be.rejectedWith(InsightError);
		});

		// Examples demonstrating how to test performQuery using the JSON Test Queries.
		// The relative path to the query file must be given in square brackets.
		it("[valid/simple.json] SELECT dept, avg WHERE avg > 97", checkQuery);
		it("[valid/leading_wildcard.json] leading_wildcard", checkQuery);
		it("[valid/trailing_wildcard.json] trailing_wildcard", checkQuery);
		it("[valid/wildcard.json] tailing and leading wildcards", checkQuery);
		it("[valid/complex.json] complex", checkQuery);

		// Invalid tests
		it("[invalid/invalid.json] Query missing WHERE", checkQuery);
		it("[invalid/column_not_specified.json] Column not specified", checkQuery);
		it("[invalid/empty_where_key.json] Empty WHERE key", checkQuery);
		it("[invalid/null_input.json] NULL input", checkQuery);
		it("[invalid/result_too_large.json] Result too large", checkQuery);
		it("[invalid/wildcard_middle.json] ENBF wildcard in the middle", checkQuery);
		it("[invalid/id_dne.json] id DNE", checkQuery);
		it("[invalid/order_dne.json] order DNE", checkQuery);
		it("[invalid/multi_dataset.json] multi dataset", checkQuery);
		it("[invalid/missing_options.json] missing options", checkQuery);
		it("[invalid/no_array.json] no array", checkQuery);
		it("[invalid/empty_array.json] no array", checkQuery);
		it("[invalid/invalid_mfield.json] invalid mfield", checkQuery);
		it("[invalid/invalid_ldstring.json] invalid ldstring", checkQuery);
		it("[invalid/invalid_mcomp.json] invalid mcomp", checkQuery);
		it("[invalid/where_not_obj.json] a", checkQuery);
		it("[invalid/order_type_wrong.json] a", checkQuery);
		it("[invalid/options_not_obj.json] a", checkQuery);
		it("[invalid/lt_not_obj.json] a", checkQuery);
		it("[invalid/dataset_not_found.json] a", checkQuery);
		it("[invalid/where_dne.json] a", checkQuery);
		it("[invalid/options_dne.json] a", checkQuery);
		it("[invalid/columns_dne.json] a", checkQuery);
		it("[invalid/inval_is.json] a", checkQuery);
		it("[invalid/inval_not.json] a", checkQuery);
		it("[invalid/dataset_empty_string.json] a", checkQuery);
		it("[invalid/column_inval_key.json] a", checkQuery);
		it("[invalid/order_not_in_column.json] a", checkQuery);
		it("[invalid/multi_key_where.json] a", checkQuery);
		it("[invalid/or_empty.json] a", checkQuery);
		it("[invalid/not_empty.json] a", checkQuery);
		it("[invalid/eq_empty.json] a", checkQuery);
		it("[invalid/and_empty.json] a", checkQuery);
		it("[invalid/multi_key_eq.json] a", checkQuery);

		it("[c2/valid/valid_key_type_in_count.json]", checkQuery);
		it("[c2/valid/valid_key_type_in_count_num.json]", checkQuery);
		it("[c2/valid/sum.json]", checkQuery);
		it("[c2/valid/count.json]", checkQuery);
		it("[c2/valid/max_min.json]", checkQuery);
		it("[c2/valid/sum_rounding.json]", checkQuery);
		it("[c2/valid/avg_rounding.json]", checkQuery);
		it("[c2/invalid/duplicate_apply.json]", checkQuery);
		it("[c2/invalid/keys_in_columns_present_in_apply.json]", checkQuery);
		it("[c2/invalid/invalid_key_type_in_avg.json]", checkQuery);
		it("[c2/invalid/invalid_key_in_options.json]", checkQuery);
		it("[c2/invalid/options_invalid_keys.json]", checkQuery);
		it("[c2/invalid/apply_key_not_in_columns.json]", checkQuery);
		it("[c2/invalid/no_group.json]", checkQuery);
		it("[c2/invalid/apply_rule_target_key.json]", checkQuery);
		it("[c2/invalid/invalid_transformation_op.json]", checkQuery);
		it("[c2/invalid/order_keys_must_be_in_cols.json]", checkQuery);
		it("[c2/invalid/invalid_key_type_in_sum.json]", checkQuery);
		it("[c2/invalid/order_missing_keys.json]", checkQuery);
		it("[c2/invalid/invalid_key_in_columns.json]", checkQuery);
		it("[c2/invalid/missing_group.json]", checkQuery);
		it("[c2/invalid/invalid_key_type_in_max.json]", checkQuery);
		it("[c2/invalid/invalid_key_type_in_min.json]", checkQuery);
		it("[c2/invalid/group_non_empty_array.json]", checkQuery);
		it("[c2/invalid/keys_in_columns_must_be_present_in_grp_apply.json]", checkQuery);
		it("[c2/invalid/order_missing_dir.json]", checkQuery);
		it("[c2/invalid/options_missing_columns.json]", checkQuery);
		it("[c2/invalid/missing_apply.json]", checkQuery);
	});
});
