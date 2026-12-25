let lastUrl = location.href;

function getCheckedCardElements() {
	const checkedCardElements = new Set();
	const cardElements = document.querySelectorAll(".skin-card__container");

	cardElements.forEach((cardElement) => {
		const isChecked =
			cardElement.checked === true ||
			cardElement.matches(
				"[checked], [aria-checked='true'], [data-checked='true'], .checked, .selected",
			) ||
			cardElement.querySelector("input[type='checkbox']:checked") !== null;

		if (isChecked) checkedCardElements.add(cardElement);

		const associatedLabel = cardElement.closest("label");
		if (associatedLabel?.querySelector("input[type='checkbox']:checked")) {
			checkedCardElements.add(cardElement);
		}
	});

	document.querySelectorAll("input[type='checkbox']:checked").forEach((checkbox) => {
		const cardElement =
			checkbox.closest(".skin-card__container") ??
			checkbox.closest("label")?.querySelector(".skin-card__container");

		if (cardElement) checkedCardElements.add(cardElement);
	});

	return [...checkedCardElements];
}

function getWearName(wearCode) {
	const wearNames = {
		FN: "Factory New",
		MW: "Minimal Wear",
		FT: "Field-Tested",
		WW: "Well-Worn",
		BS: "Battle-Scarred",
	};

	return wearNames[wearCode] || wearCode;
}

function getSaleData(cardElement) {
	const modifier = cardElement.querySelector(".skin-card__weapon-modifier")?.textContent.trim() || "";
	const weapon = cardElement
		.querySelector(".skin-card__name-weapon")
		?.textContent.replace(modifier, "")
		.trim();
	const skin = cardElement.querySelector(".skin-card__name")?.textContent.trim();
	const wearCode = cardElement.querySelector(".skin-card__wear-exterior")?.textContent.trim();
	const float = cardElement.querySelector(".skin-card__wear-float")?.textContent.trim();
	const price = cardElement.querySelector(".skin-card__primary-price")?.textContent.trim();
	const imageUrl = cardElement.querySelector(".skin-card__image img")?.src;
	const modifierName =
		modifier === "ST™" ? "StatTrak™" : modifier === "SV" ? "Souvenir" : modifier;
	const name = [modifierName, weapon, "|", skin].filter(Boolean).join(" ");

	return {
		name,
		modifier: modifierName,
		weapon,
		skin,
		wearCode,
		wear: getWearName(wearCode),
		float,
		price,
		imageUrl,
	};
}

document.addEventListener(
	"click",
	async (event) => {
		const button = event.target.closest("button");
		if (!button || button.type !== "submit" || button.textContent.trim() !== "Continue") return;

		const checkedCardElements = getCheckedCardElements();
		const saleData = {
			skins: checkedCardElements.map(getSaleData),
			pageUrl: location.href,
		};
		console.log("Checked card elements:", checkedCardElements);
		console.log("Sale data:", saleData);

		if (saleData.skins.length === 0) return;

		try {
			const result = await chrome.runtime.sendMessage({
				type: "ADD_SALES",
				data: saleData,
			});

			if (!result?.success) {
				throw new Error(result?.message || "Failed to save sales.");
			}

			console.log("Saved sale to the sales collection.");
		} catch (error) {
			console.error("Error saving sales:", error);
		}
	},
	true,
);

async function percentComparer() {
	const { csfloat_api_key } = await chrome.storage.local.get("csfloat_api_key");
	if (!csfloat_api_key) {
		console.warn("CSFloat API key not found. Please set it in the extension options.");
		return;
	}

	try {
		const result = await chrome.runtime.sendMessage({
			type: "GET_CSFLOAT_INVENTORY",
			apiKey: csfloat_api_key,
		});
		if (!result.success) {
			console.error("Failed to fetch CSFloat inventory:", result.message);
			return;
		}

		const csfloatData = result["data"]["data"];
		const csfloatByName = {};
		csfloatData.forEach((item) => {
			const itemFloat = Number(item["item"]["float_value"]);
			if (!Number.isFinite(itemFloat)) return;

			const skinName = item["item"]["market_hash_name"];
			if (!csfloatByName[skinName]) csfloatByName[skinName] = [];
			csfloatByName[skinName].push({
				float: itemFloat,
				price: item["price"] / 100,
			});
		});

		const lists = document.querySelectorAll(".inventory-list__wrapper");
		const list = lists[0];
		console.log(list);
		const priceElements = list.querySelectorAll(".skin-card__primary-price");
		// const names = list.querySelectorAll(".skin-card__name");
		console.log(priceElements);
		priceElements.forEach((priceElement) => {
			const cardElement = priceElement.closest(".skin-card");
			if (cardElement.classList.contains("inventory-card__disabled")) return;

			const modifier = cardElement.querySelector(".skin-card__weapon-modifier")?.textContent.trim();
			const float = cardElement.querySelector(".skin-card__wear-exterior")?.textContent.trim();
			const itemFloat = cardElement.querySelector(".skin-card__wear-float")?.textContent.trim();

			let prefix = "";
			let suffix = "";

			if (modifier === "ST™") prefix = "StatTrak™ ";

			if (modifier === "SV") prefix = "Souvenir ";

			if (float === "FN") suffix = " (Factory New)";
			else if (float === "MW") suffix = " (Minimal Wear)";
			else if (float === "FT") suffix = " (Field-Tested)";
			else if (float === "WW") suffix = " (Well-Worn)";
			else if (float === "BS") suffix = " (Battle-Scarred)";

			const weapon = cardElement
				.querySelector(".skin-card__name-weapon")
				?.textContent.replace(modifier ?? "", "")
				.trim();

			const skin = cardElement.querySelector(".skin-card__name")?.textContent.trim();

			const skinName = `${prefix}${weapon} | ${skin}${suffix}`;

			const normalizedItemFloat = Number(itemFloat);
			const matchingItems = csfloatByName[skinName] || [];
			const closestItem = matchingItems.reduce((closest, item) => {
				if (!closest) return item;
				return Math.abs(item.float - normalizedItemFloat) <
					Math.abs(closest.float - normalizedItemFloat)
					? item
					: closest;
			}, null);
			const csfloatPrice =
				closestItem && Math.abs(closestItem.float - normalizedItemFloat) < 0.0001
					? closestItem.price
					: undefined;
			console.log(`CSFloat price for ${skinName}:`, csfloatPrice);

			if (csfloatPrice) {
				const lisPrice = Number(priceElement.textContent.trim().replace("$", ""));
				const percent = lisPrice / csfloatPrice;
				cardElement.style.position = "relative";
				let label = cardElement.querySelector(".percent-label");
				if (!label) {
					label = document.createElement("div");
					label.className = "percent-label";
					label.style.cssText = `
                        position: absolute;
                        top: 5px;
                        right: 20px;
                        color: white;
                        font-size: 11px;
                        padding: 2px 3px;
                        border-radius: 4px;
                        z-index: 10;
                    `;
					cardElement.appendChild(label);
				}
				label.textContent = `${(percent * 100).toFixed(1)}%`;

				if (percent >= 0.93) {
					cardElement.style.backgroundColor = "rgba(117, 201, 117, 0.2)";
					cardElement.style.border = "2px solid green";
				} else {
					cardElement.style.backgroundColor = "rgba(141, 87, 87, 0.2)";
					cardElement.style.border = "2px solid red";
				}
			} else {
				cardElement.style.backgroundColor = "";
				cardElement.style.border = "";
			}
		});
	} catch (error) {
		console.error("Error fetching CSFloat inventory:", error);
	}
}

setTimeout(percentComparer, 3000);

setInterval(() => {
	if (location.href !== lastUrl) {
		lastUrl = location.href; //lastUrl var gets loaded in content\LisMarketPage.js
		console.log("Page changed, rescanning...");
		setTimeout(percentComparer, 3000);
	}
}, 500);
