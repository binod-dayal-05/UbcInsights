const datasetsBox = document.getElementById("datasets");
const refreshButton = document.getElementById("refresh-btn");
const addIdBox = document.getElementById("add-id");
const addFileBox = document.getElementById("add-file");
const addButton = document.getElementById("add-btn");
const addMessage = document.getElementById("add-status");
const removeIdBox = document.getElementById("remove-id");
const removeButton = document.getElementById("remove-btn");
const removeMessage = document.getElementById("remove-status");
const insightsBox = document.getElementById("insights");

async function loadDatasets() {
	datasetsBox.textContent = "Loading...";
	insightsBox.innerHTML = "";
	try {
		const response = await fetch("http://localhost:4321/datasets");
		if (!response.ok) {
			datasetsBox.textContent = "Error: " + response.status;
			return;
		}

		const body = await response.json();
		const datasets = body.result || [];

		if (datasets.length === 0) {
			datasetsBox.textContent = "No datasets loaded.";
			return;
		}

		const listDiv = document.createElement("div");

		datasets.forEach((dataset) => {
			const item = document.createElement("div");
			item.className = "dataset-item";
			item.textContent = dataset.id + " (" + dataset.kind + ", " + dataset.numRows + " rows)";
			listDiv.appendChild(item);
		});

		datasetsBox.innerHTML = "";
		datasetsBox.appendChild(listDiv);
		showInsights(datasets);
	} catch (e) {
		datasetsBox.textContent = "Error: " + e;
	}
}

async function addDataset() {
	const id = addIdBox.value.trim();
	const file = addFileBox.files[0];
	addMessage.className = "status";
	addMessage.textContent = "";

	if (!id) {
		addMessage.className = "status error";
		addMessage.textContent = "Please enter an id.";
		return;
	}

	if (!file) {
		addMessage.className = "status error";
		addMessage.textContent = "Please choose a zip file.";
		return;
	}

	addMessage.textContent = "Uploading...";

	try {
		const buffer = await file.arrayBuffer();
		const response = await fetch("http://localhost:4321/dataset/" + encodeURIComponent(id) + "/sections", {
			method: "PUT",
			headers: {
				"Content-Type": "application/octet-stream",
			},
			body: buffer,
		});

		if (!response.ok) {
			const text = await response.text();
			addMessage.className = "status error";
			addMessage.textContent = "Error: " + text;
			return;
		}

		addMessage.className = "status ok";
		addMessage.textContent = "Dataset added.";
		addFileBox.value = "";
		await loadDatasets();
	} catch (e) {
		addMessage.className = "status error";
		addMessage.textContent = "Error: " + e;
	}
}

async function deleteDataset() {
	const id = removeIdBox.value.trim();
	removeMessage.className = "status";
	removeMessage.textContent = "";

	if (!id) {
		removeMessage.className = "status error";
		removeMessage.textContent = "Please enter an id.";
		return;
	}

	removeMessage.textContent = "Removing...";

	try {
		const response = await fetch("http://localhost:4321/dataset/" + encodeURIComponent(id), {
			method: "DELETE",
		});

		if (!response.ok) {
			const text = await response.text();
			removeMessage.className = "status error";
			removeMessage.textContent = "Error: " + text;
			return;
		}

		removeMessage.className = "status ok";
		removeMessage.textContent = "Dataset removed.";
		await loadDatasets();
	} catch (e) {
		removeMessage.className = "status error";
		removeMessage.textContent = "Error: " + e;
	}
}

async function runQuery(query) {
	const response = await fetch("http://localhost:4321/query", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(query),
	});

	if (!response.ok) {
		const text = await response.text();
		throw new Error("status " + response.status + " " + text);
	}

	return response.json();
}

function makeDeptQuery(datasetId) {
	const prefix = datasetId + "_";

	return {
		WHERE: {},
		OPTIONS: {
			COLUMNS: [prefix + "dept", "avgGrade", "countSections"],
			ORDER: "countSections",
		},
		TRANSFORMATIONS: {
			GROUP: [prefix + "dept"],
			APPLY: [{ avgGrade: { AVG: prefix + "avg" } }, { countSections: { COUNT: prefix + "uuid" } }],
		},
	};
}

function makeYearQuery(datasetId) {
	const prefix = datasetId + "_";
	return {
		WHERE: {},
		OPTIONS: {
			COLUMNS: [prefix + "year", "yearAvg"],
			ORDER: prefix + "year",
		},
		TRANSFORMATIONS: {
			GROUP: [prefix + "year"],
			APPLY: [{ yearAvg: { AVG: prefix + "avg" } }],
		},
	};
}

function setCanvasWidth(canvas, labelCount) {
	const barWidth = 50;
	const minWidth = 600;
	const width = Math.max(labelCount * barWidth, minWidth);
	canvas.width = width;
	canvas.height = 400;
}

function drawBarChart(canvas, labels, values, labelText) {
	setCanvasWidth(canvas, labels.length);

	new Chart(canvas, {
		type: "bar",
		data: {
			labels: labels,
			datasets: [
				{
					label: labelText,
					data: values,
				},
			],
		},
		options: {
			responsive: false,
			plugins: {
				legend: {
					display: false,
				},
			},
		},
	});
}

function drawLineChart(canvas, labels, values, labelText) {
	setCanvasWidth(canvas, labels.length);

	new Chart(canvas, {
		type: "line",
		data: {
			labels: labels,
			datasets: [
				{
					label: labelText,
					data: values,
					fill: false,
				},
			],
		},
		options: {
			responsive: false,
			plugins: {
				legend: {
					display: false,
				},
			},
		},
	});
}

function makeScrollCanvas() {
	const wrapper = document.createElement("div");
	wrapper.className = "chart-scroll";
	const canvas = document.createElement("canvas");
	wrapper.appendChild(canvas);
	return { wrapper, canvas };
}

async function showInsights(datasets) {
	insightsBox.innerHTML = "";
	for (const dataset of datasets) {
		if (dataset.kind !== "sections") {
			continue;
		}

		const block = document.createElement("div");
		block.className = "insight-block";

		const title = document.createElement("div");
		title.className = "insight-title";
		title.textContent = "Insights for " + dataset.id;
		block.appendChild(title);

		const deptAvgChart = makeScrollCanvas();
		const deptCountChart = makeScrollCanvas();
		const yearAvgChart = makeScrollCanvas();

		const deptAvgText = document.createElement("div");
		deptAvgText.textContent = "Average grade by department";
		deptAvgText.style.fontWeight = "bold";
		deptAvgText.style.fontSize = "13px";
		deptAvgText.style.marginTop = "4px";
		deptAvgText.style.textAlign = "center";

		const deptCountText = document.createElement("div");
		deptCountText.textContent = "Number of sections by department";
		deptCountText.style.fontWeight = "bold";
		deptCountText.style.fontSize = "13px";
		deptCountText.style.marginTop = "8px";
		deptCountText.style.textAlign = "center";

		const yearAvgText = document.createElement("div");
		yearAvgText.textContent = "Average grade by year";
		yearAvgText.style.fontWeight = "bold";
		yearAvgText.style.fontSize = "13px";
		yearAvgText.style.marginTop = "8px";
		yearAvgText.style.textAlign = "center";

		block.appendChild(deptAvgText);
		block.appendChild(deptAvgChart.wrapper);

		block.appendChild(deptCountText);
		block.appendChild(deptCountChart.wrapper);

		block.appendChild(yearAvgText);
		block.appendChild(yearAvgChart.wrapper);

		const msg = document.createElement("div");
		msg.style.fontSize = "12px";
		msg.textContent = "Loading insights...";
		block.appendChild(msg);

		insightsBox.appendChild(block);

		try {
			const deptRes = await runQuery(makeDeptQuery(dataset.id));
			const yearRes = await runQuery(makeYearQuery(dataset.id));

			const deptRows = deptRes.result || [];
			const yearRows = yearRes.result || [];

			const sortedByAvg = deptRows.slice().sort((a, b) => b["avgGrade"] - a["avgGrade"]);
			const deptAvgLabels = sortedByAvg.map((row) => row[dataset.id + "_dept"]);
			const deptAvgValues = sortedByAvg.map((row) => row["avgGrade"]);

			const sortedByCount = deptRows.slice().sort((a, b) => b["countSections"] - a["countSections"]);
			const deptCountLabels = sortedByCount.map((row) => row[dataset.id + "_dept"]);
			const deptCountValues = sortedByCount.map((row) => row["countSections"]);

			const sortedYear = yearRows.slice().sort((a, b) => a[dataset.id + "_year"] - b[dataset.id + "_year"]);
			const yearLabels = sortedYear.map((row) => String(row[dataset.id + "_year"]));
			const yearAvg = sortedYear.map((row) => row["yearAvg"]);

			msg.textContent = "";

			drawBarChart(deptAvgChart.canvas, deptAvgLabels, deptAvgValues, "Average grade by department");
			drawBarChart(deptCountChart.canvas, deptCountLabels, deptCountValues, "Number of sections by department");
			drawLineChart(yearAvgChart.canvas, yearLabels, yearAvg, "Average grade by year");
		} catch (e) {
			msg.textContent = "Could not load insights: " + e;
		}
	}
}

refreshButton.addEventListener("click", () => {
	loadDatasets();
});

addButton.addEventListener("click", () => {
	addDataset();
});

removeButton.addEventListener("click", () => {
	deleteDataset();
});

loadDatasets();
