import express from "express";
import { ObjectId } from "mongodb";
import { sales, skins } from "./config/mongoCollections.js";
import cors from "cors";

const app = express();
app.use(
	cors({
		origin: "*",
		methods: ["GET", "POST", "DELETE", "OPTIONS"],
		allowedHeaders: ["Content-Type", "Access-Control-Request-Private-Network"],
	}),
);

// Handle the PNA preflight
app.use((req, res, next) => {
	res.setHeader("Access-Control-Allow-Private-Network", "true");
	if (req.method === "OPTIONS") return res.sendStatus(204);
	next();
});
app.use(express.json());

app.post("/add-skin", async (req, res) => {
	try {
		const skin = req.body;
		const skinCollection = await skins();
		const existingSkin = await skinCollection.findOne({ myid: skin.myid });
		if (existingSkin) {
			res.json({ success: false, message: "Skin with this ID already exists." });
		} else {
			const result = await skinCollection.insertOne(skin);
			res.json({ success: true, id: result.insertedId });
		}
	} catch (err) {
		console.log("Error inserting skin:", err);
		res.status(500).json({ success: false, message: err.message });
	}
});

app.post("/add-sales", async (req, res) => {
	try {
		const saleData = req.body;
		if (!Array.isArray(saleData.skins) || saleData.skins.length === 0) {
			return res.status(400).json({
				success: false,
				message: "Expected a sale with a non-empty skins array.",
			});
		}

		const salesCollection = await sales();
		const result = await salesCollection.insertOne({
			...saleData,
			createdAt: new Date(),
		});

		res.json({
			success: true,
			insertedId: result.insertedId,
		});
	} catch (err) {
		console.error("Error inserting sales:", err);
		res.status(500).json({ success: false, message: err.message });
	}
});

app.get("/get-sales", async (req, res) => {
	try {
		const salesCollection = await sales();
		const pendingSales = await salesCollection
			.find({})
			.sort({ transactionDate: -1 })
			.toArray();

		res.json({ success: true, sales: pendingSales });
	} catch (err) {
		console.error("Error fetching sales:", err);
		res.status(500).json({ success: false, message: err.message });
	}
});

app.delete("/delete-sale/:id", async (req, res) => {
	try {
		if (!ObjectId.isValid(req.params.id)) {
			return res.status(400).json({ success: false, message: "Invalid sale ID." });
		}

		const salesCollection = await sales();
		const result = await salesCollection.deleteOne({ _id: new ObjectId(req.params.id) });
		if (result.deletedCount !== 1) {
			return res.status(404).json({ success: false, message: "Sale not found." });
		}

		res.json({ success: true });
	} catch (err) {
		console.error("Error deleting sale:", err);
		res.status(500).json({ success: false, message: err.message });
	}
});

function parseAmount(value) {
	const amount = Number(String(value ?? "").replace(/[^0-9.-]/g, ""));
	return Number.isFinite(amount) ? amount : undefined;
}

app.post("/associate-sales", async (req, res) => {
	try {
		const transactions = req.body;
		if (!Array.isArray(transactions)) {
			return res.status(400).json({
				success: false,
				message: "Expected an array of transactions.",
			});
		}

		const salesCollection = await sales();
		const unmatchedSales = await salesCollection
			.find({ transactionId: { $exists: false } })
			.toArray();
		const associatedIds = new Set(
			await salesCollection.distinct("transactionId", { transactionId: { $exists: true } }),
		);
		const maxTimeDifferenceMs = 15 * 60 * 1000;
		const matches = [];

		for (const transaction of transactions) {
			if (
				transaction.type !== "Skins sale" ||
				!transaction.transactionId ||
				associatedIds.has(transaction.transactionId)
			) {
				continue;
			}

			const transactionTime = new Date(transaction.datetime);
			const transactionAmount = parseAmount(transaction.amount);
			if (
				!Number.isFinite(transactionTime.getTime()) ||
				transactionAmount === undefined
			) {
				continue;
			}

			const candidates = unmatchedSales
				.filter((sale) => {
					if (!sale.createdAt || sale.transactionId !== undefined) return false;

					const saleTime = new Date(sale.createdAt);
					const saleAmount = sale.skins.reduce(
						(total, skin) => total + (parseAmount(skin.price) ?? 0),
						0,
					);

					return (
						Math.abs(saleTime.getTime() - transactionTime.getTime()) <=
							maxTimeDifferenceMs &&
						Math.abs(saleAmount - transactionAmount) < 0.01
					);
				})
				.sort((first, second) => {
					const firstDifference = Math.abs(
						new Date(first.createdAt).getTime() - transactionTime.getTime(),
					);
					const secondDifference = Math.abs(
						new Date(second.createdAt).getTime() - transactionTime.getTime(),
					);
					return firstDifference - secondDifference;
				});

			const sale = candidates[0];
			if (!sale) continue;

			const result = await salesCollection.updateOne(
				{ _id: sale._id, transactionId: { $exists: false } },
				{
					$set: {
						transactionId: transaction.transactionId,
						transactionDate: transactionTime,
						transactionStatus: transaction.status,
						transactionAmount,
						associatedAt: new Date(),
					},
				},
			);

			if (result.modifiedCount === 1) {
				matches.push({
					transactionId: transaction.transactionId,
					saleId: sale._id,
				});
				associatedIds.add(transaction.transactionId);
				sale.transactionId = transaction.transactionId;
			}
		}

		res.json({
			success: true,
			matchedCount: matches.length,
			matches,
		});
	} catch (err) {
		console.error("Error associating sales:", err);
		res.status(500).json({ success: false, message: err.message });
	}
});

app.get("/get-csfloat-inventory", async (req, res) => {
	try {
		const csfloatApiKey = req.query.apiKey;
		if (!csfloatApiKey) {
			return res.status(400).json({ success: false, message: "API key is required." });
		}
		let url = `https://csfloat.com/api/v1/users/76561199020440394/stall?limit=1000&sort_by=highest_price`;
		const response = await fetch(url, {
			headers: {
				Authorization: csfloatApiKey,
				Accept: "application/json",
				"User-Agent": "Mozilla/5.0",
			},
		});
		const data = await response.json();
		res.json({ success: true, data });
	} catch (err) {
		console.log("Error fetching CSFloat inventory:", err);
		res.status(500).json({ success: false, message: err.message });
	}
});

app.get("/get-lis-prices", async (req, res) => {
	try {
		const lisSkinsApiKey = req.query.apiKey;
		if (!lisSkinsApiKey) {
			return res.status(400).json({ success: false, message: "API key is required." });
		}
		const skinNames = req.query["names[]"];
		const namesArray = Array.isArray(skinNames) ? skinNames : [skinNames];
		let url = `https://api.lis-skins.com/v1/market/search?game=csgo&sort_by=lowest_price`;
		for (const name of namesArray) {
			url += `&names[]=${encodeURIComponent(name)}`;
		}
		const response = await fetch(url, {
			method: "GET",
			headers: {
				"Content-Type": "application/json",
				Authorization: lisSkinsApiKey,
			},
		});
		const data = await response.json();
		res.json({ success: true, data });
	} catch (err) {
		console.log("Error fetching LIS prices:", err);
		res.status(500).json({ success: false, message: err.message });
	}
});

app.get("/get-lis-list", async (req, res) => {
	try {
		const lisSkinsApiKey = req.query.apiKey;
		if (!lisSkinsApiKey) {
			return res.status(400).json({ success: false, message: "API key is required." });
		}	
		const skinNames = req.query["names[]"];
		const namesArray = Array.isArray(skinNames) ? skinNames : [skinNames];
		const floatFrom = req.query.float_from;
		const floatTo = req.query.float_to;
		const url = new URL("https://api.lis-skins.com/v1/market/search");
		url.searchParams.set("game", "csgo");
		url.searchParams.set("sort_by", "lowest_price");
		for (const name of namesArray) {
			url.searchParams.append("names[]", name);
		}
		if (floatFrom && floatTo) {
			url.searchParams.set("float_from", floatFrom);
			url.searchParams.set("float_to", floatTo);
		}

		const allListings = [];
		let cursor = null;
		const seenCursors = new Set();

		do {
			const pageUrl = new URL(url);
			if (cursor) pageUrl.searchParams.set("cursor", cursor);

			const response = await fetch(pageUrl, {
				method: "GET",
				headers: {
					"Content-Type": "application/json",
					Authorization: lisSkinsApiKey,
				},
			});
			if (!response.ok) {
				throw new Error(`LIS Skins request failed with status ${response.status}`);
			}

			const page = await response.json();
			allListings.push(...(page.data || []));

			cursor = page.meta?.next_cursor || null;
			if (cursor) {
				if (seenCursors.has(cursor)) {
					throw new Error("LIS Skins pagination returned a repeated cursor");
				}
				seenCursors.add(cursor);
			}
		} while (cursor);

		res.json({
			success: true,
			data: {
				data: allListings,
				meta: {
					per_page: allListings.length,
					next_cursor: null,
				},
			},
		});
	}catch (err) {
		console.log("Error fetching LIS list:", err);
		res.status(500).json({ success: false, message: err.message });
	}
});

app.patch("/set-skin-description", async (req, res) => {
	const { id, description } = req.body;
	const csfloatApiKey = req.query.apiKey;
	if (!csfloatApiKey) {
		return res.status(400).json({ success: false, message: "API key is required." });
	}
	try {
		let url = `https://csfloat.com/api/v1/listings/${id}`;
		const response = await fetch(url, {
			method: "PATCH",
			headers: {
				Authorization: csfloatApiKey,
				"Content-Type": "application/json",
				"User-Agent": "Mozilla/5.0",
			},
			body: JSON.stringify({ description: description }),
		});
		const data = await response.json();
		if (!response.ok) {
			return res.status(response.status).json({ success: false, message: data });
		}
		res.json({ success: true, message: "Description updated successfully." });
	} catch (err) {
		console.log("Error updating skin description:", err);
		res.status(500).json({ success: false, message: err.message });
	}
});

app.listen(3000, () => {
	console.log("Server running at http://localhost:3000");
});
