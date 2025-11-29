import { expect } from "chai";
import supertest from "supertest";
import fs from "fs";
import Server from "../../src/rest/Server";

describe("Server tests", function () {
	const testPort = 4321;
	let appServer: Server;
	let client: any;

	before(async function () {
		appServer = new Server(testPort);
		await appServer.start();
		client = supertest("http://localhost:" + testPort);
	});

	after(async function () {
		await appServer.stop();
	});

	it("can add a sections dataset", async function () {
		const zipBuffer = fs.readFileSync("./test/resources/archives/pair.zip");

		const res = await client
			.put("/dataset/sections/sections")
			.set("Content-Type", "application/octet-stream")
			.send(zipBuffer);

		expect(res.status).to.equal(200);
		expect(res.body).to.have.property("result");
		expect(res.body.result).to.include("sections");
	});

	it("can remove a dataset", async function () {
		const zipBuffer = fs.readFileSync("./test/resources/archives/pair.zip");

		const addRes = await client
			.put("/dataset/tempSections/sections")
			.set("Content-Type", "application/octet-stream")
			.send(zipBuffer);

		expect(addRes.status).to.equal(200);

		const res = await client.delete("/dataset/tempSections");

		expect(res.status).to.equal(200);
		expect(res.body).to.have.property("result");
		expect(res.body.result).to.equal("tempSections");

		const listRes = await client.get("/datasets");
		expect(listRes.status).to.equal(200);
		const ids = listRes.body.result.map((item: any) => item.id);
		expect(ids).to.not.include("tempSections");
	});

	it("shows datasets after adding one", async function () {
		const res = await client.get("/datasets");

		expect(res.status).to.equal(200);
		expect(res.body).to.have.property("result");
		const ids = res.body.result.map((item: any) => item.id);
		expect(ids).to.include("sections");
	});

	it("can run a grouped query on sections", async function () {
		const query = {
			WHERE: {},
			OPTIONS: {
				COLUMNS: ["sections_dept", "avgGrade", "countSections"],
				ORDER: "avgGrade",
			},
			TRANSFORMATIONS: {
				GROUP: ["sections_dept"],
				APPLY: [{ avgGrade: { AVG: "sections_avg" } }, { countSections: { COUNT: "sections_uuid" } }],
			},
		};

		const res = await client.post("/query").send(query);

		expect(res.status).to.equal(200);
		expect(res.body).to.have.property("result");
		expect(res.body.result).to.be.an("array");
	});
});