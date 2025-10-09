import { IInsightFacade, InsightDataset, InsightDatasetKind, InsightError, InsightResult } from "./IInsightFacade";

/**
 * This is the main programmatic entry point for the project.
 * Method documentation is in IInsightFacade
 *
 */
export default class InsightFacade implements IInsightFacade {
	private validId(id: string): boolean {
		if (/^\s*$/.test(id)) return false; //invalid if only contains whitespace
		return /[^_]+/.test(id); //valid if matches regex for idstring
	}

	private async getSections(content: string): Promise<Section[]> {
		let db = new JSZip();
		let sections:Section[] = [];
		try {
			await db.loadAsync(content, { base64: true, createFolders: true });
			var courses = db.filter(function (relativePath, file): boolean {
				return /^courses\/[^\/]+$/.test(relativePath);
			})
			if (courses.length === 0) throw new Error();

			for (const course of courses) {
				let courseString = await course.async("string");
				let courseJson = JSON.parse(courseString);
				for (const s of courseJson.result) {
					var section = new Section(s.id, s.Course, s.Title, s.Professor, s.Subject, s.Year, s.Avg, s.Pass, s.Fail, s.Audit)
					sections.push(section);
				}

			}
		} catch (e) {
			throw new InsightError();
		}
		return sections;

	}


	public async addDataset(id: string, content: string, kind: InsightDatasetKind): Promise<string[]> {
		if (!this.validId(id)) throw new InsightError("Invalid ID");
		if (!(kind === InsightDatasetKind.Sections)) throw new InsightError("Invalid kind");

		throw new Error(
			`InsightFacadeImpl::addDataset() is unimplemented! - id=${id}; content=${content?.length}; kind=${kind}`
		);
	}

	public async removeDataset(id: string): Promise<string> {
		// TODO: Remove this once you implement the methods!
		throw new Error(`InsightFacadeImpl::removeDataset() is unimplemented! - id=${id};`);
	}

	public async performQuery(query: unknown): Promise<InsightResult[]> {
		// TODO: Remove this once you implement the methods!
		throw new Error(`InsightFacadeImpl::performQuery() is unimplemented! - query=${query};`);
	}

	public async listDatasets(): Promise<InsightDataset[]> {
		// TODO: Remove this once you implement the methods!
		throw new Error(`InsightFacadeImpl::listDatasets is unimplemented!`);
	}
}
