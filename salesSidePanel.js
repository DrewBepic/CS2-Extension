const statusElement = document.querySelector(".status");
const salesElement = document.querySelector(".sales");
const closePanelButton = document.querySelector(".close-panel");

closePanelButton.addEventListener("click", async () => {
	try {
		const currentWindow = await chrome.windows.getCurrent();
		await chrome.sidePanel.close({ windowId: currentWindow.id });
	} catch (error) {
		console.error("Error closing sales panel:", error);
	}
});

function formatDate(value) {
	const date = new Date(value);
	return Number.isFinite(date.getTime()) ? date.toLocaleString() : "Unknown date";
}

function formatAmount(value) {
	const amount = Number(value);
	return Number.isFinite(amount) ? `$${amount.toFixed(2)}` : "Unknown amount";
}

async function deleteSale(saleId, saleElement, deleteButton) {
	deleteButton.disabled = true;
	try {
		const result = await chrome.runtime.sendMessage({
			type: "DELETE_SALE",
			id: saleId,
		});
		if (!result?.success) {
			throw new Error(result?.message || "Failed to delete sale.");
		}

		saleElement.remove();
		if (salesElement.children.length === 0) {
			statusElement.textContent = "No sales to clear.";
			statusElement.hidden = false;
		}
	} catch (error) {
		console.error("Error deleting sale:", error);
		deleteButton.disabled = false;
	}
}

async function loadSales() {
	try {
		const result = await chrome.runtime.sendMessage({ type: "GET_SALES" });
		if (!result?.success) {
			throw new Error(result?.message || "Failed to load sales.");
		}

		if (result.sales.length === 0) {
			statusElement.textContent = "No sales to clear.";
			return;
		}

		statusElement.hidden = true;
		for (const sale of result.sales) {
			const saleElement = document.createElement("div");
			saleElement.className = "sale";

			const header = document.createElement("div");
			header.className = "sale-header";

			const title = document.createElement("div");
			title.className = "sale-title";
			title.textContent = sale.transactionId
				? `Transaction ${sale.transactionId}`
				: "Unassociated sale";

			const deleteButton = document.createElement("button");
			deleteButton.type = "button";
			deleteButton.textContent = "Clear";
			deleteButton.addEventListener("click", () =>
				deleteSale(sale._id, saleElement, deleteButton),
			);

			const meta = document.createElement("div");
			meta.className = "sale-meta";
			meta.textContent = `${formatDate(sale.transactionDate || sale.createdAt)} - ${formatAmount(
				sale.transactionAmount,
			)}`;

			const skins = document.createElement("div");
			skins.className = "skins";
			for (const skin of sale.skins) {
				const skinElement = document.createElement("div");
				skinElement.className = "skin";
				const skinName = skin.name || "Unknown skin";
				const price = skin.price ? ` - ${skin.price}` : "";
				const float = skin.float ? ` - Float ${skin.float}` : "";
				skinElement.textContent = `${skinName}${price}${float}`;
				skins.appendChild(skinElement);
			}

			header.append(title, deleteButton);
			saleElement.append(header, meta, skins);
			salesElement.appendChild(saleElement);
		}
	} catch (error) {
		console.error("Error loading sales:", error);
		statusElement.textContent = "Could not load sales.";
	}
}

loadSales();
