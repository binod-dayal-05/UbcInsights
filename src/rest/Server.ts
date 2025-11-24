import express, { Application, Request, Response } from "express";
import cors from "cors";

import InsightFacade from "../controller/InsightFacade";
import { InsightDatasetKind, InsightError, NotFoundError, ResultTooLargeError } from "../controller/IInsightFacade";

export default class Server {
	private port: number;
	private app: Application;
	private httpServer: any;
	private insightFacade: InsightFacade;

	constructor(port: number) {
		this.port = port;
		this.app = express();
		this.insightFacade = new InsightFacade();
		this.setupMiddleware();
		this.setupRoutes();
	}

	private setupMiddleware(): void {
		this.app.use(express.json());
		this.app.use(express.raw({ type: "application/*", limit: "10mb" }));
		this.app.use(cors());
	}

	private setupRoutes(): void {
		this.app.put("/dataset/:id/:kind", async (req: Request, res: Response) => {
			const id = req.params.id;
			const kindParam = req.params.kind;
			let kind: InsightDatasetKind;

			if (kindParam === InsightDatasetKind.Sections) {
				kind = InsightDatasetKind.Sections;
			} else if (kindParam === InsightDatasetKind.Rooms) {
				kind = InsightDatasetKind.Rooms;
			} else {
				res.status(400).json({ error: "invalid dataset kind" });
				return;
			}

			const body = req.body as Buffer;
			const content = body.toString("base64");

			try {
				const result = await this.insightFacade.addDataset(id, content, kind);
				res.status(200).json({ result });
			} catch (e) {
				if (e instanceof InsightError) {
					res.status(400).json({ error: e.message });
				} else {
					res.status(400).json({ error: "could not add dataset" });
				}
			}
		});

		this.app.get("/datasets", async (_req: Request, res: Response) => {
			try {
				const result = await this.insightFacade.listDatasets();
				res.status(200).json({ result });
			} catch {
				res.status(400).json({ error: "could not list datasets" });
			}
		});

		this.app.delete("/dataset/:id", async (req: Request, res: Response) => {
			try {
				const result = await this.insightFacade.removeDataset(req.params.id);
				res.status(200).json({ result });
			} catch (e) {
				if (e instanceof NotFoundError) {
					res.status(404).json({ error: e.message });
				} else if (e instanceof InsightError) {
					res.status(400).json({ error: e.message });
				} else {
					res.status(400).json({ error: "could not remove dataset" });
				}
			}
		});

		this.app.post("/query", async (req: Request, res: Response) => {
			try {
				const result = await this.insightFacade.performQuery(req.body);
				res.status(200).json({ result });
			} catch (e) {
				if (e instanceof ResultTooLargeError) {
					res.status(400).json({ error: "query result too large" });
				} else if (e instanceof InsightError) {
					res.status(400).json({ error: e.message });
				} else {
					res.status(400).json({ error: "could not run query" });
				}
			}
		});
	}

	public start(): Promise<void> {
		return new Promise((resolve, reject) => {
			if (this.httpServer) {
				reject(new Error("server already started"));
				return;
			}
			this.httpServer = this.app
				.listen(this.port, () => {
					resolve();
				})
				.on("error", (err: any) => {
					reject(err);
				});
		});
	}

	public stop(): Promise<void> {
		return new Promise((resolve, reject) => {
			if (!this.httpServer) {
				resolve();
				return;
			}
			try {
				this.httpServer.close();
				this.httpServer = undefined;
				resolve();
			} catch (e) {
				reject(e);
			}
		});
	}
}
