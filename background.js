chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
	if (msg.type === "ADD_SKIN") {
		fetch("http://localhost:3000/add-skin", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(msg.data),
		})
			.then((res) => res.json())
			.then((result) => sendResponse(result))
			.catch((err) => sendResponse({ success: false, message: err.message }));

		return true;
	}

	if (msg.type === "ADD_SALES") {
		fetch("http://localhost:3000/add-sales", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(msg.data),
		})
			.then((res) => res.json())
			.then((result) => sendResponse(result))
			.catch((err) => sendResponse({ success: false, message: err.message }));

		return true;
	}

	if (msg.type === "ASSOCIATE_SALES") {
		fetch("http://localhost:3000/associate-sales", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(msg.data),
		})
			.then((res) => res.json())
			.then((result) => sendResponse(result))
			.catch((err) => sendResponse({ success: false, message: err.message }));

		return true;
	}

	if (msg.type === "GET_SALES") {
		fetch("http://localhost:3000/get-sales")
			.then((res) => res.json())
			.then((result) => sendResponse(result))
			.catch((err) => sendResponse({ success: false, message: err.message }));

		return true;
	}

	if (msg.type === "DELETE_SALE") {
		fetch(`http://localhost:3000/delete-sale/${encodeURIComponent(msg.id)}`, {
			method: "DELETE",
		})
			.then((res) => res.json())
			.then((result) => sendResponse(result))
			.catch((err) => sendResponse({ success: false, message: err.message }));

		return true;
	}

	if (msg.type === "GET_CSFLOAT_INVENTORY") {
		fetch(`http://localhost:3000/get-csfloat-inventory?apiKey=${msg.apiKey}`)
			.then((res) => res.json())
			.then((result) => sendResponse(result))
			.catch((err) => sendResponse({ success: false, message: err.message }));

		return true;
	}

	if (msg.type === "GET_LIS_PRICES") {
		const namesQuery = msg.skinNames.map((name) => `names[]=${encodeURIComponent(name)}`).join("&");
		fetch(`http://localhost:3000/get-lis-prices?apiKey=${msg.apiKey}&${namesQuery}`)
			.then((res) => res.json())
			.then((result) => sendResponse(result))
			.catch((err) => sendResponse({ success: false, message: err.message }));

		return true;
	}

	if (msg.type === "GET_LIS_LIST") {
		const namesQuery = msg.skinNames.map((name) => `names[]=${encodeURIComponent(name)}`).join("&");
		const floatQuery = msg.floatTo ? `&float_from=0&float_to=${encodeURIComponent(msg.floatTo)}` : "";
		fetch(`http://localhost:3000/get-lis-list?apiKey=${msg.apiKey}&${namesQuery}${floatQuery}`)
			.then((res) => res.json())
			.then((result) => sendResponse(result))
			.catch((err) => sendResponse({ success: false, message: err.message }));

		return true;
	}

	if (msg.type === "SET_SKIN_DESCRIPTION") {
		fetch(`http://localhost:3000/set-skin-description?apiKey=${msg.apiKey}`, {
			method: "PATCH",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ id: msg.id, description: msg.description }),
		})
			.then((res) => res.json())
			.then((result) => sendResponse(result))
			.catch((err) => sendResponse({ success: false, message: err.message }));

		return true;
	}
});

chrome.sidePanel
	.setPanelBehavior({ openPanelOnActionClick: true })
	.catch((error) => console.error("Error configuring side panel:", error));

const googleSheetsUrlPrefix = "https://docs.google.com/spreadsheets/";

async function closePanelWhenLeavingSheets(tab) {
	if (!tab?.active || tab.url?.startsWith(googleSheetsUrlPrefix)) return;

	try {
		await chrome.sidePanel.close({ windowId: tab.windowId });
	} catch (error) {
		if (!error.message?.includes("not open")) {
			console.error("Error closing sales panel:", error);
		}
	}
}

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
	if (changeInfo.url) closePanelWhenLeavingSheets(tab);
});

chrome.tabs.onActivated.addListener(async ({ tabId, windowId }) => {
	try {
		const tab = await chrome.tabs.get(tabId);
		closePanelWhenLeavingSheets(tab);
	} catch (error) {
		console.error("Error checking active tab:", error);
	}
});
