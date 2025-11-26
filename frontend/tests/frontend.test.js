describe("frontend refresh button", () => {
	beforeEach(() => {
		jest.resetModules();

		document.body.innerHTML = `
      <h1>InsightUBC Sections</h1>

      <section>
        <h2>Add dataset</h2>
        <div class="row">
          <label>
            Id:
            <input id="add-id" type="text" />
          </label>
          <label>
            Zip file:
            <input id="add-file" type="file" />
          </label>
          <button id="add-btn">Upload</button>
        </div>
        <div id="add-status" class="status"></div>
      </section>

      <section>
        <h2>Datasets</h2>
        <button id="refresh-btn">Refresh</button>
        <div id="datasets"></div>
      </section>

      <section>
        <h2>Remove dataset</h2>
        <div class="row">
          <label>
            Id:
            <input id="remove-id" type="text" />
          </label>
          <button id="remove-btn">Remove</button>
        </div>
        <div id="remove-status" class="status"></div>
      </section>

      <section>
        <h2>Insights</h2>
        <div id="insights"></div>
      </section>
    `;

		const fakeFetch = jest.fn(() =>
			Promise.resolve({
				ok: true,
				json: () => Promise.resolve({ result: [] }),
			})
		);

		global.fetch = fakeFetch;
		window.fetch = fakeFetch;

		require("../public/app.js");
	});

	test("refresh button calls /datasets", async () => {
		const refresh = document.getElementById("refresh-btn");
		global.fetch.mockClear();
		refresh.click();
		await Promise.resolve();

		expect(global.fetch).toHaveBeenCalled();
		expect(global.fetch).toHaveBeenCalledWith("http://localhost:4321/datasets");
	});
});
