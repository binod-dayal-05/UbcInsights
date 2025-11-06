import {
	IInsightFacade,
	InsightDataset,
	InsightDatasetKind,
	InsightError,
	InsightResult,
	NotFoundError,
	ResultTooLargeError,
} from "./IInsightFacade";
import { validateQuery, extractDatasetIdFromKey } from "./queryValidator";
import { QUERY } from "./EBNF";
import { executeQuery } from "./queryEngine";
import { AddStrategy, AddSectionsStrategy, AddRoomsStrategy } from "./AddStrategy";
import fs from "fs-extra";
/**
 * This is the main programmatic entry point for the project.
 * Method documentation is in IInsightFacade
 *
 */
export default class InsightFacade implements IInsightFacade {
	private validId(id: string): boolean {
		if (id === "") return false;
		if (/^\s*$/.test(id)) return false; //invalid if only contains whitespace
		return /^[^_]+$/.test(id); //valid if matches regex for idstring
	}

	public async addDataset(id: string, content: string, kind: InsightDatasetKind): Promise<string[]> {
		let strat: AddStrategy = new AddSectionsStrategy();
		if (!this.validId(id)) throw new InsightError("Invalid ID");
		if (kind === InsightDatasetKind.Sections) {
			// continue
		} else if (kind === InsightDatasetKind.Rooms) {
			strat = new AddRoomsStrategy();
		} else {
			throw new InsightError("Invalid Kind");
		}
		await strat.addDataset(id, content);
		let returnArray = await this.getWrittenDBs();
		return returnArray;
	}

	private async getWrittenDBs() {
		const returnArray: string[] = [];
		let files = await fs.readdir("data");

		for (const file of files) {
			if (file.endsWith(".json") && !file.endsWith(".meta.json")) {
				returnArray.push(file.slice(0, -5));
			}
		}
		return returnArray;
	}

	public async removeDataset(id: string): Promise<string> {
		try {
			if (!this.validId(id)) throw new InsightError("Invalid ID");

			const filePath = `data/${id}.json`;
			const metaPath = `data/${id}.meta.json`;
			const files = await fs.readdir("data");

			if (!files.includes(`${id}.json`)) throw new NotFoundError(`Dataset with id ${id} not found`);

			await fs.remove(filePath);
			// Remove metadata if present
			if (await fs.pathExists(metaPath)) {
				await fs.remove(metaPath);
			}
			return id;
		} catch (err: any) {
			throw err;
		}
	}

	public async performQuery(query: unknown): Promise<InsightResult[]> {
		// Step 1: Validate query (with kind-aware key validation if inferred)
		if (!validateQuery(query)) {
			throw new InsightError("Invalid query structure.");
		}

		const typedQuery = query as QUERY;

		// Step 2: Extract dataset ID from the first key in COLUMNS
		const firstKey = typedQuery.OPTIONS.COLUMNS[0];
		const datasetId = extractDatasetIdFromKey(firstKey);

		if (!this.validId(datasetId)) {
			throw new InsightError(`Invalid dataset ID: "${datasetId}"`);
		}

		// Step 3: Check if dataset exists using listDatasets()
		const datasets = await this.listDatasets();
		const datasetInfo = datasets.find((ds) => ds.id === datasetId);

		if (!datasetInfo) {
			throw new InsightError(`Dataset "${datasetId}" not found`);
		}

		if (!validateQuery(query, datasetInfo.kind)) {
			throw new InsightError("Invalid query structure.");
		}

		// Step 4: Load dataset from disk
		const datasetPath = `data/${datasetId}.json`;
		const fileContent = await fs.readFile(datasetPath, "utf8");
		const dataset = JSON.parse(fileContent);

		// Step 5: Execute the query
		try {
			const results = executeQuery(typedQuery, dataset);
			return results;
		} catch (e: any) {
			if (e instanceof ResultTooLargeError) {
				throw e;
			}

			throw new InsightError(`Query execution failed: ${e.message}`);
		}
	}

	public async listDatasets(): Promise<InsightDataset[]> {
		if (!(await fs.pathExists("data"))) return [];
		const datasets: InsightDataset[] = [];
		const files = await fs.readdir("data");

		for (const file of files) {
			// consider only primary dataset files, ignore metadata sidecars
			if (file.endsWith(".json") && !file.endsWith(".meta.json")) {
				const id = file.slice(0, -5);

				const metaPath = `data/${id}.meta.json`;
				let kind: InsightDatasetKind = InsightDatasetKind.Sections;
				let numRows = 0;

				if (await fs.pathExists(metaPath)) {
					try {
						const metaRaw = await fs.readFile(metaPath, "utf8");
						const meta = JSON.parse(metaRaw);
						if (meta && typeof meta.kind === "string") {
							kind = meta.kind === "rooms" ? InsightDatasetKind.Rooms : InsightDatasetKind.Sections;
						}
						if (typeof meta.numRows === "number") {
							numRows = meta.numRows;
						}
					} catch {
						// ignore malformed meta and fall back
					}
				}

				datasets.push({ id, kind, numRows });
			}
		}

		return datasets;
	}
}
