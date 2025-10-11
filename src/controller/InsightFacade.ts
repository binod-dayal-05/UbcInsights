import {
	IInsightFacade,
	InsightDataset,
	InsightDatasetKind,
	InsightError,
	InsightResult,
	NotFoundError,
} from "./IInsightFacade";
import Section from "./Section";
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
		let db = new JSZip();
		let sections: Section[] = [];
		try {
			await db.loadAsync(content, { base64: true, createFolders: true });
			let courses = db.filter(function (relativePath): boolean {
				return /^courses\/[^\/]+$/.test(relativePath); // all paths that match "courses/..." without a second /
			});
			if (courses.length === 0) throw new Error();

			for (const course of courses) {
				let courseString = await course.async("string");
				let courseJson = JSON.parse(courseString);
				for (const s of courseJson.result) {
					let section = new Section(
						s.id,
						s.Course,
						s.Title,
						s.Professor,
						s.Subject,
						s.Year,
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
		let returnArray: string[] = [];

		if (!this.validId(id)) throw new InsightError("Invalid ID");
		if (!(kind === InsightDatasetKind.Sections)) throw new InsightError("Invalid kind");

		let sections = await this.getSections(content);
		if (sections.length === 0) throw new InsightError();
		let jsonString = JSON.stringify(sections);
		await fs.ensureDir("data");
		let files = await fs.readdir("data");
		if (files.includes(id + ".json")) throw new InsightError();

		await fs.writeFile("data/" + id + ".json", jsonString);
		files = await fs.readdir("data");

		for (let file of files) {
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
			if (err.code === "ENOENT") throw new NotFoundError(`Dataset with id ${id} not found`);
			if (err instanceof InsightError || err instanceof NotFoundError) throw err;
			throw new InsightError("Unexpected error while removing dataset");
		}
	}

	public async performQuery(query: unknown): Promise<InsightResult[]> {
		// TODO: Remove this once you implement the methods!
		throw new Error(`InsightFacadeImpl::performQuery() is unimplemented! - query=${query};`);
	}

	public async listDatasets(): Promise<InsightDataset[]> {
		if (!(await fs.pathExists("data"))) return [];
		const datasets: InsightDataset[] = [];
		const files = await fs.readdir("data");

		for (let file of files) {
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
