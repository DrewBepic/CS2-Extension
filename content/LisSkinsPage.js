// let lastUrl = location.href;

function inputPriceOnSkinPage() {
	const lists = document.querySelectorAll(".ui-table");

	lists.forEach((list) => {
		const priceElements = list.querySelectorAll(".offers-table__price");
		let floats = list.querySelectorAll(".offers-table__float");

		priceElements.forEach(async (priceElement, index) => {
			const cardElement = priceElement.closest(".ui-row");
			const element = cardElement.querySelector(".offers-table__price");
			let goodBuyPrice = (1.125 * Number(priceElement.innerText.replace(/[^0-9.]/g, ""))).toFixed(2);
			element.innerText = priceElement.innerText + " ($" + goodBuyPrice + ")";
			element.style.transform = "translateX(-15px)"
		});
	});
}

setTimeout(inputPriceOnSkinPage, 500);

setInterval(() => {
	if (location.href !== lastUrl) {
		lastUrl = location.href; //lastUrl var gets loaded in content\LisMarketPage.js
		if (location.href.includes('__cf_chl_tk')) return;
		console.log("Page changed, rescanning...");
		setTimeout(inputPriceOnSkinPage, 3000);
	}
}, 500);
