import JSZip from "jszip";
import Section from "./Section";
import { IInsightFacade, InsightDataset, InsightDatasetKind, InsightError } from "./IInsightFacade";
import fs from "fs-extra";

export interface AddStrategy {
	addDataset(id: string, content: string): Promise<void>;
}

export class AddSectionsStrategy implements AddStrategy {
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

	private async writeDatabaseToFile(sections: Section[], id: string) {
		if (sections.length === 0) throw new InsightError();
		const jsonString = JSON.stringify(sections);
		await fs.ensureDir("data");
		let files = await fs.readdir("data");
		if (files.includes(id + ".json")) throw new InsightError();

		await fs.writeFile("data/" + id + ".json", jsonString);
	}

	public async addDataset(id: string, content: string): Promise<void> {
		const sections = await this.getSections(content);
		await this.writeDatabaseToFile(sections, id);
	}
}

export class AddRoomsStrategy implements AddStrategy {
	addDataset(id: string, content: string): Promise<void> {
		throw new Error("Method not implemented.");
	}
}
