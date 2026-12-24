let lastUrl = location.href;
const marketCardSelector = ".skins-list li a.market-card";
const expectedMarketCardCount = 60;

function getMarketCardsSignature() {
	return [...document.querySelectorAll(marketCardSelector)].map((card) => card.innerText).join("\n");
}

function waitForMarketCards(previousSignature = null) {
	return new Promise((resolve) => {
		const observer = new MutationObserver(checkCards);
		const timeoutId = setTimeout(() => finish(), 10000);

		function finish() {
			observer.disconnect();
			clearTimeout(timeoutId);
			resolve();
		}

		function checkCards() {
			const cards = document.querySelectorAll(marketCardSelector);
			if (
				cards.length >= expectedMarketCardCount &&
				(previousSignature === null || getMarketCardsSignature() !== previousSignature)
			) {
				finish();
			}
		}

		observer.observe(document.documentElement, { childList: true, characterData: true, subtree: true });
		checkCards();
	});
}

function getCurrentMarketCard(skin) {
	const cards = [...document.querySelectorAll(marketCardSelector)];
	const matchesSkin = (card) =>
		card.href === skin.cardHref &&
		card.querySelector(".skin-card__name")?.innerText?.trim() === skin.cardName &&
		card.querySelector(".skin-card__primary-price")?.innerText?.trim()?.startsWith(skin.price);

	if (skin.element.isConnected && matchesSkin(skin.element)) return skin.element;
	return cards.find(matchesSkin) ?? cards[skin.cardIndex] ?? null;
}

let lastCardsSignature = getMarketCardsSignature();

let skinsPromise = null;
async function getSkinsList() {
	if (!skinsPromise) {
		skinsPromise = fetch("https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/api/en/skins.json").then((r) =>
			r.json(),
		);
	}
	return skinsPromise;
}

async function getWeaponId(skinName) {
	const skins = await getSkinsList();

	return skins.find((s) => skinName.includes(s.name))?.weapon.weapon_id;
}

async function getPaintIndex(skinName) {
	const skins = await getSkinsList();
	return skins.find((s) => skinName.replace("Souvenir ", "") === s.name)?.paint_index;
}

async function scanPage() {
	const skins = document.querySelectorAll(marketCardSelector);

	let skinsArray = await Promise.all(
		[...skins].map(async (skin, cardIndex) => {
			const name = skin.querySelector(".skin-card__name")?.innerText?.trim();
			const price = skin.querySelector(".skin-card__primary-price")?.innerText?.trim();
			let skinWear = skin.querySelector(".skin-card__wear-exterior")?.innerText?.trim();
			if (!skinWear) skinWear = "";
			else if (skinWear === "FN") skinWear = "Factory New";
			else if (skinWear === "MW") skinWear = "Minimal Wear";
			else if (skinWear === "FT") skinWear = "Field-Tested";
			else if (skinWear === "WW") skinWear = "Well-Worn";
			else if (skinWear === "BS") skinWear = "Battle-Scarred";
			else skinWear = "";
			let type = skin.querySelector(".skin-card__weapon-modifier")?.innerText?.trim();

			if (type === "ST™") type = "StatTrak™";
			else if (type === "SV") type = "Souvenir";
			else type = "";
			let weaponType = skin.querySelector(".skin-card__name-weapon")?.lastElementChild?.innerText?.trim();
			let star = weaponType?.includes("★");
			if (star) weaponType = weaponType.replace("★", "").trim();
			let fullName = `${type} ${weaponType} | ${name} (${skinWear})`.trim();
			if (star) fullName = `★ ${fullName}`;

			let shortName = `${weaponType} | ${name}`;
			if (star) shortName = `★ ${shortName}`;
			// console.log(shortName);
			const paintIndex = await getPaintIndex(shortName);
			const weaponId = await getWeaponId(shortName);
			// let quantity = skin.querySelector(".market-card__quantity")?.innerText?.trim();
			// quantity = parseInt(quantity.replace("x", "").trim());
			// console.log(quantity);
			const qtyText = skin.querySelector(".skin-stack-counter__digits")?.innerText?.trim();
			const quantity = qtyText ? parseInt(qtyText, 10) : 1;

			return {
				name: fullName,
				price: price,
				wear: skinWear,
				paintIndex: paintIndex,
				weaponId: weaponId,
				type: type,
				element: skin,
				cardIndex: cardIndex,
				cardHref: skin.href,
				cardName: name,
				quantity: quantity,
			};
		}),
	);

	skinsArray.sort((a, b) => {
		return a.quantity - b.quantity;
	});

	let maxQuantityInCall = 190; //Can go to 200 but if new skins get added I want to be safer than sorry
	let listsToCheck = [[]];
	let batchQuantityCounts = [0];
	let count = 0;
	for (let i = 0; i < skinsArray.length; i += 1) {
		if (count < maxQuantityInCall && skinsArray[i].quantity + count <= maxQuantityInCall) {
			listsToCheck[listsToCheck.length - 1].push(skinsArray[i].name);
			count += skinsArray[i].quantity;
			batchQuantityCounts[batchQuantityCounts.length - 1] = count;
		} else {
			listsToCheck.push([skinsArray[i].name]);
			count = skinsArray[i].quantity;
			batchQuantityCounts.push(count);
		}
	}

	const params = new URLSearchParams(location.search);
	let floatTo = params.get("float_to");
	let floatFrom = params.get("float_from");
	const exterior = Number(params.get("exterior")); // exterior 2 = FN, exterior 4 = MW, exterior 3 = FT, exterior 6 = WW, exterior 1 = BS, exterior 5 = Vanilla. Who the hell made this order???

	if (exterior === 5) {
		return skinsArray; // Vanilla has no float range, so we just return the skinsArray without making a call to the API
	}

	if (floatTo && floatFrom) {
	} else if (floatTo && exterior) {
		if (exterior === 2) floatFrom = "0.00";
		else if (exterior === 4) floatFrom = "0.07";
		else if (exterior === 3) floatFrom = "0.15";
		else if (exterior === 6) floatFrom = "0.38";
		else if (exterior === 1) floatFrom = "0.45";
	} else if (floatFrom && exterior) {
		if (exterior === 2) floatTo = "0.07";
		else if (exterior === 4) floatTo = "0.15";
		else if (exterior === 3) floatTo = "0.38";
		else if (exterior === 6) floatTo = "0.45";
		else if (exterior === 1) floatTo = "1.00";
	} else if (exterior) {
		if (exterior === 2) {
			floatFrom = "0.00";
			floatTo = "0.07";
		} else if (exterior === 4) {
			floatFrom = "0.07";
			floatTo = "0.15";
		} else if (exterior === 3) {
			floatFrom = "0.15";
			floatTo = "0.38";
		} else if (exterior === 6) {
			floatFrom = "0.38";
			floatTo = "0.45";
		} else if (exterior === 1) {
			floatFrom = "0.45";
			floatTo = "1.00";
		}
	} else if (floatTo) {
		floatFrom = "0.00";
	} else if (floatFrom) {
		floatTo = "1.00";
	}

	const { lis_skins_api_key } = await chrome.storage.local.get("lis_skins_api_key");
	if (!lis_skins_api_key) {
		console.warn("LIS Skins API key not found. Please set it in the extension options.");
		return;
	}

	for (let i = 0; i < listsToCheck.length; i += 1) {
		console.log(
			`LIS batch ${i + 1}: ${listsToCheck[i].length} skins, quantity count ${batchQuantityCounts[i]}`,
			listsToCheck[i],
		);
	}

	let results = [];
	for (let i = 0; i < listsToCheck.length; i += 1) {
		const result = await chrome.runtime.sendMessage({
			type: "GET_LIS_LIST",
			apiKey: lis_skins_api_key,
			// floatFrom: floatFrom,
			floatTo: floatTo,
			skinNames: listsToCheck[i],
		});
		results = results.concat(result.data.data);
	}

	for (let i = 0; i < skinsArray.length; i += 1) {
		const skin = skinsArray[i];
		const lisSkins = results.filter((s) => s.name === skin.name);
		const minPrice = Math.min(...lisSkins.map((s) => parseFloat(s.price)));
		const cheapestLisSkins = lisSkins.filter((s) => parseFloat(s.price) === minPrice);
		const minFloat = Math.min(...cheapestLisSkins.map((s) => parseFloat(s.item_float)));
		const cheapestLisSkin = cheapestLisSkins.find((s) => parseFloat(s.item_float) === minFloat);
		skinsArray[i].lisPrice = cheapestLisSkin ? cheapestLisSkin.price : null;
		skinsArray[i].lisFloat = cheapestLisSkin ? cheapestLisSkin.item_float : null;
	}

	for (let i = 0; i < skinsArray.length; i += 1) {
		const skin = skinsArray[i];
		const el = getCurrentMarketCard(skin);

		if (!el) continue;

		const cardUrl = new URL(el.href);
		cardUrl.searchParams.delete("float_from");
		el.href = cardUrl.toString();
		el.target = "_blank";
		el.rel = "noopener noreferrer";

		// Make sure the card can host an absolutely-positioned child
		const computedPosition = getComputedStyle(el).position;
		if (computedPosition === "static") {
			el.style.position = "relative";
		}

		// Remove any label we may have added on a previous scan
		const existingLabel = el.querySelector(".lis-price-overlay");
		if (existingLabel) existingLabel.remove();

		if (skin.lisPrice !== null && skin.lisPrice !== undefined) {
			const label = document.createElement("div");
			label.className = "lis-price-overlay";
			label.style.position = "absolute";
			label.style.top = "32px";
			label.style.left = "4px";
			label.style.color = "#fff";
			label.style.fontFamily = "IBM Plex Sans, sans-serif";
			label.style.fontSize = "12px";
			label.style.padding = "2px 4px";
			label.style.borderRadius = "3px";
			label.style.zIndex = "10";
			label.style.pointerEvents = "none"; // don't block clicks on the card
			const isCheaper = parseFloat(skin.lisPrice) < parseFloat(skin.price.replace("$", ""));
			// console.log(skin.name, isCheaper, skin.lisPrice, skin.price);

			label.innerHTML = `${parseFloat(skin.lisFloat).toFixed(5)} ${
				isCheaper ? '<span style="color: #7dff7d; font-weight: bold;">| CHEAPER</span>' : ""
			}`;

			el.appendChild(label);
		}

		let category;
		if (skin.type === "Souvenir") category = 3;
		else if (skin.type === "StatTrak™") category = 2;
		else category = 1;

		let maxFloat = 1;
		let minFloat = 0;
		let skinWear = skin.wear;
		let floatVal = parseFloat(skin.lisFloat);
		if (skinWear) {
			if (skinWear.includes("Factory New")) {
				maxFloat = 0.07;
				minFloat = 0;
				if (floatVal <= 0.01) {
					maxFloat = 0.01;
				} else if (floatVal <= 0.03) {
					maxFloat = 0.03;
				}
			} else if (skinWear.includes("Minimal Wear")) {
				maxFloat = 0.15;
				minFloat = 0.07;
				if (floatVal <= 0.08) {
					maxFloat = 0.08;
				} else if (floatVal <= 0.09) {
					maxFloat = 0.09;
				} else if (floatVal <= 0.1) {
					maxFloat = 0.1;
				}
			} else if (skinWear.includes("Field-Tested")) {
				maxFloat = 0.38;
				minFloat = 0.15;
				if (floatVal <= 0.2) {
					maxFloat = 0.2;
				}
			} else if (skinWear.includes("Well-Worn")) {
				maxFloat = 0.45;
				minFloat = 0.38;
			} else if (skinWear.includes("Battle-Scarred")) {
				maxFloat = 1;
				minFloat = 0.45;
			}
		}

		el.querySelector(".paint-index-btn")?.remove();
		const btn = document.createElement("a");
		btn.className = "paint-index-btn";
		btn.href = `https://csfloat.com/search?category=${category}&sort_by=lowest_price&min_float=${minFloat}&max_float=${maxFloat}&type=buy_now&def_index=${skin.weaponId}&paint_index=${skin.paintIndex}`;
		btn.target = "_blank";
		btn.style.cssText = `
			position: absolute;
			top: 32px;
			right: 7px;
		`;
		btn.addEventListener("click", (e) => {
			e.stopPropagation();
			e.preventDefault();
			window.open(btn.href, "_blank");
		});
		const img = document.createElement("img");
		img.src = "https://cdn.tradeupspy.com/img/logos/icon-csfloat.webp";
		img.style.cssText = `
			width: 30px;
			height: 30px;
			border-radius: 4px;
			display: block;
		`;

		btn.appendChild(img);
		el.style.position = "relative"; // redundant with your earlier position:relative check above, but harmless
		el.appendChild(btn);

		const priceEl = el.querySelector(".skin-card__primary-price");
		// console.log("before:", priceEl.innerText, skin.name);
		const lisPrice = parseFloat(skin.lisPrice);
		console.log("after:", lisPrice, priceEl.innerText, skin.name);
		if (priceEl && Number.isFinite(lisPrice)) {
			priceEl.innerText = `${priceEl.innerText} ($${(lisPrice * 1.125).toFixed(2)})`;
		}

		let finalSkin = {
			myid: skin.name + " " + skin.price + " " + skin.lisFloat,
			name: skin.name,
			wear: skin.wear,
			price: skin.price,
			float: skin.lisFloat,
		};

		let added = await chrome.runtime.sendMessage({
			type: "ADD_SKIN",
			data: finalSkin,
		});

		const currentEl = getCurrentMarketCard(skin);
		if (!currentEl) continue;

		if (added?.success) {
			currentEl.style.backgroundColor = "rgba(117, 201, 117, 0.2)";
			currentEl.style.border = "2px solid green";
		} else {
			currentEl.style.backgroundColor = "rgba(141, 87, 87, 0.2)";
			currentEl.style.border = "2px solid red";
		}
	}
	return skinsArray;
}

waitForMarketCards().then(scanPage);

setInterval(() => {
	if (location.href !== lastUrl) {
		const previousSignature = lastCardsSignature;
		lastUrl = location.href;
		if (!location.href.includes("__cf_chl_tk")) {
			console.log("Page changed, rescanning...");
			waitForMarketCards(previousSignature).then(scanPage);
		}
	}
	lastCardsSignature = getMarketCardsSignature();
}, 500);
