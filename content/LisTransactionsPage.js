let lastUrl = location.href;

function getTransactions() {
	return [...document.querySelectorAll(".transaction-table__id")]
		.map((idElement) => idElement.closest(".ui-row"))
		.filter(Boolean)
		.map((row) => ({
			type: row.querySelector(".transaction-table__type-title")?.textContent.trim(),
			datetime: row.querySelector(".table-date-output")?.getAttribute("datetime"),
			transactionId:
				row.querySelector(".transaction-table__id")?.getAttribute("title") ||
				row.querySelector(".transaction-table__id")?.textContent.trim(),
			status: row.querySelector(".transaction-table__status-text")?.textContent.trim(),
			amount:
				row.querySelector(".transaction-table__amount-value")?.getAttribute("title") ||
				row.querySelector(".transaction-table__amount-value")?.textContent.trim(),
		}));
}

let lastTransactionsSignature = "";
let scanTimeout;

async function scanTransactions() {
	clearTimeout(scanTimeout);
	scanTimeout = setTimeout(async () => {
		const transactions = getTransactions();
		const signature = transactions.map((transaction) => transaction.transactionId).join(",");
		if (transactions.length === 0 || signature === lastTransactionsSignature) return;

		lastTransactionsSignature = signature;

		try {
			const result = await chrome.runtime.sendMessage({
				type: "ASSOCIATE_SALES",
				data: transactions,
			});

			if (!result?.success) {
				throw new Error(result?.message || "Failed to associate sales.");
			}

			console.log(`Associated ${result.matchedCount} sale(s) with transactions.`);
		} catch (error) {
			console.error("Error associating sales:", error);
		}
	}, 250);
}

const transactionObserver = new MutationObserver(scanTransactions);
transactionObserver.observe(document.documentElement, {
	childList: true,
	characterData: true,
	subtree: true,
});

scanTransactions();
