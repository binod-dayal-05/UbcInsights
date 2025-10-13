import {
	IInsightFacade,
	InsightDataset,
	InsightDatasetKind,
	InsightError,
	InsightResult,
	NotFoundError,
	ResultTooLargeError,
} from "./IInsightFacade";
import Section from "./Section";
import { validateQuery, extractDatasetIdFromKey } from "./queryValidator";
import { QUERY } from "./EBNF";
import { executeQuery } from "./queryEngine";
import JSZip from "jszip";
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

	private async getSections(content: string): Promise<Section[]> {
		const db = new JSZip();
		const sections: Section[] = [];
		try {
			await db.loadAsync(content, { base64: true, createFolders: true });
			const courses = db.filter(function (relativePath): boolean {
				return /^courses\/[^\/]+$/.test(relativePath); // all paths that match "courses/..." without a second /
			});
			if (courses.length === 0) throw new Error();

			for (const course of courses) {
				const courseString = await course.async("string");
				const courseJson = JSON.parse(courseString);
				for (const s of courseJson.result) {
					if (s.Section === "overall") {
						s.Year = 1900;
					}

					const section = new Section(
						s.id,
						s.Course,
						s.Title,
						s.Professor,
						s.Subject,
						Number(s.Year),
						s.Avg,
						s.Pass,
						s.Fail,
						s.Audit
					);
					sections.push(section);
				}
			}
		} catch (e) {
			throw new InsightError();
		}
		return sections;
	}

	public async addDataset(id: string, content: string, kind: InsightDatasetKind): Promise<string[]> {
		const returnArray: string[] = [];

		if (!this.validId(id)) throw new InsightError("Invalid ID");
		if (!(kind === InsightDatasetKind.Sections)) throw new InsightError("Invalid kind");

		const sections = await this.getSections(content);
		if (sections.length === 0) throw new InsightError();
		const jsonString = JSON.stringify(sections);
		await fs.ensureDir("data");
		let files = await fs.readdir("data");
		if (files.includes(id + ".json")) throw new InsightError();

		await fs.writeFile("data/" + id + ".json", jsonString);
		files = await fs.readdir("data");

		for (const file of files) {
			returnArray.push(file.slice(0, -5));
		}
		return returnArray;
	}

	public async removeDataset(id: string): Promise<string> {
		try {
			if (!this.validId(id)) throw new InsightError("Invalid ID");

			const filePath = `data/${id}.json`;
			const files = await fs.readdir("data");

			if (!files.includes(`${id}.json`)) throw new NotFoundError(`Dataset with id ${id} not found`);

			await fs.remove(filePath);
			return id;
		} catch (err: any) {
			throw err;
		}
	}

	public async performQuery(query: unknown): Promise<InsightResult[]> {
		// Step 1: Validate query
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
			if (file.endsWith(".json")) {
				const id = file.slice(0, -5);
				const fileData = await fs.readFile(`data/${file}`, "utf8");
				const sections = JSON.parse(fileData);

				datasets.push({
					id,
					kind: InsightDatasetKind.Sections,
					numRows: sections.length,
				});
			}
		}

		return datasets;
	}
}
