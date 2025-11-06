import JSZip from "jszip";
import Section from "./Section";
import { InsightError } from "./IInsightFacade";
import fs from "fs-extra";
import Room from "./Room";
import * as parse5 from "parse5";
import { DefaultTreeAdapterTypes } from "parse5";
import Building from "./Building";
import GeoLocation from "./GeoLocation";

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
			if (courses.length === 0) throw new Error("No courses in zip file");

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
		if (sections.length === 0) throw new InsightError("No sections");
		const jsonString = JSON.stringify(sections);
		await fs.ensureDir("data");
		let files = await fs.readdir("data");
		if (files.includes(id + ".json")) throw new InsightError("DB already added");

		// Write primary dataset file
		await fs.writeFile(`data/${id}.json`, jsonString);
		// Write metadata file to record dataset kind and row count for listDatasets()
		const meta = { kind: "sections", numRows: sections.length };
		await fs.writeFile(`data/${id}.meta.json`, JSON.stringify(meta));
	}

	public async addDataset(id: string, content: string): Promise<void> {
		const sections = await this.getSections(content);
		await this.writeDatabaseToFile(sections, id);
	}
}

export class AddRoomsStrategy implements AddStrategy {
	private geo: GeoLocation = new GeoLocation();

	private async getRooms(content: string): Promise<Room[]> {
		const db = new JSZip();
		let rooms: Room[] = [];
		try {
			await db.loadAsync(content, { base64: true, createFolders: true });
			let indexZip = db.file("index.htm");
			if (!indexZip) throw new Error();
			let indexString = await indexZip.async("string");
			let index = parse5.parse(indexString);
			let buildingsTable: DefaultTreeAdapterTypes.Element | undefined = this.getBuildingsTable(index);
			if (buildingsTable === undefined) throw new Error(" No tables found");
			let buildings = this.extractBuildingsFromTable(buildingsTable);
			rooms = await this.getRoomsFromBuildings(buildings, db);
		} catch (e) {
			throw new InsightError();
		}
		return rooms;
	}
	private async getRoomsFromBuildings(buildings: Building[], db: JSZip): Promise<Room[]> {
		let rooms: Room[] = [];
		for (const building of buildings) {
			let location = await this.geo.getGeoLocation(building.address);
			let path = building.href.slice(2);
			let buildingZip = db.file(path);
			if (!buildingZip) throw new Error("Building file doesn't exist");
			let buildingString = await buildingZip.async("string");
			let buildingDoc = parse5.parse(buildingString);
			let table = this.getRoomsTable(buildingDoc);
			if (table === undefined) continue;
			let buildingRooms = this.extractRoomsFromTable(table);
			for (const buildingRoom of buildingRooms) {
				buildingRoom.fullname = building.title;
				buildingRoom.shortname = building.code;
				buildingRoom.address = building.address;
				buildingRoom.name = building.code + "_" + buildingRoom.number;
				if (location?.lat && location?.lon) {
					buildingRoom.lat = location.lat;
					buildingRoom.lon = location.lon;
				}
				rooms.push(buildingRoom);
			}
		}
		return rooms;
	}

	public async addDataset(id: string, content: string): Promise<void> {
		let rooms = await this.getRooms(content);
		await this.writeDatabaseToFile(rooms, id);
	}

	private async writeDatabaseToFile(rooms: Room[], id: string) {
		if (rooms.length === 0) throw new InsightError("No sections");
		const jsonString = JSON.stringify(rooms);
		await fs.ensureDir("data");
		let files = await fs.readdir("data");
		if (files.includes(id + ".json")) throw new InsightError("DB already added");
		// Write primary dataset file
		await fs.writeFile(`data/${id}.json`, jsonString);
		// Write metadata file to record dataset kind and row count for listDatasets()
		const meta = { kind: "rooms", numRows: rooms.length };
		await fs.writeFile(`data/${id}.meta.json`, JSON.stringify(meta));
	}

	private getBuildingsTable(node: DefaultTreeAdapterTypes.Document) {
		let table: DefaultTreeAdapterTypes.Element;
		for (const nodeElement of node.childNodes) {
			let t = this.findTheRightBuildingTable(nodeElement);
			if (t != undefined) {
				table = t;
				return table;
			}
		}
		return;
	}

	private getRoomsTable(node: DefaultTreeAdapterTypes.Document) {
		let table: DefaultTreeAdapterTypes.Element;
		for (const nodeElement of node.childNodes) {
			let t = this.findTheRightRoomTable(nodeElement);
			if (t != undefined) {
				table = t;
				return table;
			}
		}
		return;
	}

	private findTheRightBuildingTable(
		node: DefaultTreeAdapterTypes.ChildNode
	): DefaultTreeAdapterTypes.Element | undefined {
		if ("childNodes" in node) {
			if (node.tagName === "table") {
				if (this.checkRightBuildingTable(node)) {
					return node;
				}
			} else {
				for (const child of node.childNodes) {
					let e = this.findTheRightBuildingTable(child);
					if (e != undefined) return e;
				}
				return;
			}
		} else {
			return;
		}
	}

	private findTheRightRoomTable(node: DefaultTreeAdapterTypes.ChildNode): DefaultTreeAdapterTypes.Element | undefined {
		if ("childNodes" in node) {
			if (node.tagName === "table") {
				if (this.checkRightRoomTable(node)) {
					return node;
				}
			} else {
				for (const child of node.childNodes) {
					let e = this.findTheRightRoomTable(child);
					if (e != undefined) return e;
				}
				return;
			}
		} else {
			return;
		}
	}

	private checkRightBuildingTable(table: DefaultTreeAdapterTypes.Element): boolean {
		let td = this.findByTagName(table, "td");
		if (td != undefined) {
			return this.containsAttribute(td, "views-field-field-building");
		} else {
			return false;
		}
	}

	private checkRightRoomTable(table: DefaultTreeAdapterTypes.Element): boolean {
		let td = this.findByTagName(table, "td");
		if (td != undefined) {
			return this.containsAttribute(td, "views-field-field-room");
		} else {
			return false;
		}
	}

	//Recursively searches tree and returns first node with given tagName
	private findByTagName(
		node: DefaultTreeAdapterTypes.ChildNode,
		name: string
	): DefaultTreeAdapterTypes.Element | undefined {
		if ("childNodes" in node) {
			if (node.tagName === name) {
				return node;
			} else {
				for (const child of node.childNodes) {
					let e = this.findByTagName(child, name);
					if (e != undefined) return e;
				}
				return;
			}
		} else {
			return;
		}
	}

	private extractBuildingsFromTable(table: DefaultTreeAdapterTypes.Element): Building[] {
		let buildings: Building[] = [];
		let tbody = this.findByTagName(table, "tbody");
		if (tbody === undefined) throw new Error("Table has no body");
		for (const tbodyRow of tbody.childNodes) {
			if ("childNodes" in tbodyRow) {
				let building = new Building("", "", "", "");
				for (const td of tbodyRow.childNodes) {
					if (td.nodeName === "td") {
						this.buildABuilding(td, building);
					}
				}
				buildings.push(building);
			}
		}
		return buildings;
	}

	//Checks if a given elements attributes list includes a string
	private containsAttribute(node: DefaultTreeAdapterTypes.Element, attr: string): boolean {
		for (const attribute of node.attrs) {
			if (attribute.value.includes(attr)) return true;
		}
		return false;
	}

	private buildABuilding(node: DefaultTreeAdapterTypes.Element, building: Building) {
		if (this.containsAttribute(node, "views-field-field-building-address")) {
			for (const nodeElement of node.childNodes) {
				if (nodeElement.nodeName == "#text" && "value" in nodeElement) building.address = nodeElement.value.trim();
			}
		} else if (this.containsAttribute(node, "views-field-field-building-code")) {
			for (const nodeElement of node.childNodes) {
				if (nodeElement.nodeName == "#text" && "value" in nodeElement) building.code = nodeElement.value.trim();
			}
		} else if (this.containsAttribute(node, "views-field-title")) {
			let titleElement = this.findByTagName(node, "a");
			if (titleElement === undefined) throw new Error("Not well formed table");
			for (const attr of titleElement.attrs) {
				if (attr.name === "href") building.href = attr.value;
			}
			for (const nodeElement of titleElement.childNodes) {
				if (nodeElement.nodeName == "#text" && "value" in nodeElement) building.title = nodeElement.value.trim();
			}
		}
	}

	private extractRoomsFromTable(table: DefaultTreeAdapterTypes.Element): Room[] {
		let rooms: Room[] = [];
		let tbody = this.findByTagName(table, "tbody");
		if (tbody === undefined) throw new Error("Table has no body");
		for (const tbodyRow of tbody.childNodes) {
			if ("childNodes" in tbodyRow) {
				let room: Room = new Room("", "", "", "", "", 0, 0, 0, "", "", "");
				for (const td of tbodyRow.childNodes) {
					if (td.nodeName === "td") {
						this.buildARoom(td, room);
					}
				}
				rooms.push(room);
			}
		}
		return rooms;
	}

	private buildARoom(node: DefaultTreeAdapterTypes.Element, room: Room) {
		if (this.containsAttribute(node, "views-field views-field-field-room-capacity")) {
			for (const nodeElement of node.childNodes) {
				if (nodeElement.nodeName == "#text" && "value" in nodeElement) room.seats = parseInt(nodeElement.value);
			}
		} else if (this.containsAttribute(node, "views-field-field-room-furniture")) {
			for (const nodeElement of node.childNodes) {
				if (nodeElement.nodeName == "#text" && "value" in nodeElement) room.furniture = nodeElement.value.trim();
			}
		} else if (this.containsAttribute(node, "views-field-field-room-type")) {
			for (const nodeElement of node.childNodes) {
				if (nodeElement.nodeName == "#text" && "value" in nodeElement) room.type = nodeElement.value.trim();
			}
		} else if (this.containsAttribute(node, "views-field-field-room-number")) {
			let titleElement = this.findByTagName(node, "a");
			if (titleElement === undefined) throw new Error("Not well formed table");
			for (const attr of titleElement.attrs) {
				if (attr.name === "href") room.href = attr.value;
			}
			for (const nodeElement of titleElement.childNodes) {
				if (nodeElement.nodeName == "#text" && "value" in nodeElement) room.number = nodeElement.value.trim();
			}
		}
	}
}
