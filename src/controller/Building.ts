export default class Building {
	code: string;
	title:string;
	address:string;
	href:string;


	constructor(
		code:string,
		title:string,
		address:string,
		href:string,
	) {
		this.code = code;
		this.title = title;
		this.address= address;
		this.href = href;
	}
}
