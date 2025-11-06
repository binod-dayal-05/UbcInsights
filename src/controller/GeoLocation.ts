export default class GeoLocation {
	private baseUrl: string = "http://cs310.students.cs.ubc.ca:11316/api/v1/project_team137/";

	public async getGeoLocation(address: string): Promise<{ lat: number; lon: number } | null> {
		const encodedAddress = encodeURIComponent(address);
		const url = this.baseUrl + encodedAddress;

		try {
			const response = await fetch(url);
			if (!response.ok) {
				return null;
			}

			const data = await response.json();
			if (typeof data.lat === "number" && typeof data.lon === "number") {
				return { lat: data.lat, lon: data.lon };
			} else {
				return null;
			}
		} catch {
			return null;
		}
	}
}
