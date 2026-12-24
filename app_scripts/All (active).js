function runAll() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("All");
  sheet.getRange("R37").setValue("🔄 Running...");
  SpreadsheetApp.flush();

  lookForNewListingsCSFloat();
  console.log("Done lookForNewListingsCSFloat")
  getNewPendingSkins();
  console.log("Done getNewPendingSkins")
  SpreadsheetApp.flush();

  getNewLisSkinsSkins(); 
  console.log("Done getNewLisSkinsSkins")
  SpreadsheetApp.flush();
  addCharmsToSkins(); 
  SpreadsheetApp.flush();
  console.log("Done addCharmsToSkins")
  getNewCharmListings();
  console.log("Done getNewCharmListings")
  getCSFloatNewSoldSkins();
  console.log("Done getCSFloatNewSoldSkins")
  getCSFloatNewSoldCharms();
  console.log("Done getCSFloatNewSoldCharms")
  applyCurrentDateToSoldSkins();
  console.log("Done applyCurrentDateToSoldSkins")
  accountedFor();
  console.log("Done accountedFor")

  priceUpdateNotifier()
  SpreadsheetApp.flush();
  console.log("Done priceUpdateNotifier")

  sheet.getRange("R37").setValue("✅ Done");
  sheet.getRange("R36").setValue(new Date().toLocaleTimeString());
}

function getJsonKey(url, keyPath) {
  try {
    const response = UrlFetchApp.fetch(url);
    const json = JSON.parse(response.getContentText());
    const keys = keyPath.split(".");
    let value = json;
    for (const key of keys) {
      if (value.hasOwnProperty(key)) {
        value = value[key];
      } else {
        return `Key not found: ${key}`;
      }
    }
    return value;
  } catch (e) {
    return `Error: ${e.message}`;
  }
}

function getAllNonListedSkins() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("All");
  if (!sheet) {
    throw new Error("Sheet not found!");
  }
  const columnAF = sheet.getRange(1, 1, sheet.getLastRow(), 6).getValues();
  let startIndex = columnAF.findIndex(row => row[5] === "" || row[5] === null || row[5] === undefined);
  const rowsAfterEmptyF = columnAF.slice(startIndex);
  // console.log(startIndex)
  for (let row of rowsAfterEmptyF) {
    if (typeof row[3] === "number" && !isNaN(row[3])) {
      row[3] = row[3].toFixed(8)
    }
    if (row[4].toString().includes("csfloat")) {
      row[4] = row[4].replace("https://csfloat.com/item/", "");
    }
  }
  // console.log(rowsAfterEmptyF)
  return [rowsAfterEmptyF, startIndex]
}

function lookForNewListingsCSFloat() {
  url = "https://csfloat.com/api/v1/users/76561199020440394/stall?limit=1000&sort_by=most_recent"
  const data = getJsonKey(url, "data")

  let cleanedData = []
  for (let d of data) {
    let tempData = {}
    tempData["id"] = d["id"]
    tempData["created_at"] = d["created_at"];
    tempData["price"] = d["price"];
    tempData["state"] = d["state"];
    tempData["float"] = Number(d["item"]["float_value"]).toFixed(8);
    tempData["name"] = d["item"]["market_hash_name"];
    cleanedData.push(tempData);
  }

  let url2 = "https://csfloat.com/api/v1/me/trades?state=pending,queued&limit=5000&role=seller"

  const scriptProperties = PropertiesService.getScriptProperties();
  const apiKey = scriptProperties.getProperty("CSFLOAT_API_KEY");

  var options = {
    method: "get",
    headers: {
      "User-Agent": "Mozilla/5.0",
      "Accept": "application/json",
      "Authorization": apiKey
    },
    muteHttpExceptions: true
  };

  var response = UrlFetchApp.fetch(url2, options);
  var responseData = response.getContentText();
  var json = JSON.parse(responseData);
  let trades = json["trades"]

  for (let t of trades) {
    let tempData = {};
    tempData["id"] = t["contract_id"];
    tempData["created_at"] = t["created_at"];
    tempData["price"] = t["contract"]["price"]
    tempData["state"] = t["state"]
    tempData["float"] = Number(t["contract"]["item"]["float_value"]).toFixed(8);
    tempData["name"] = t["contract"]["item"]["market_hash_name"];
    cleanedData.push(tempData);
  }

  let tempRows = getAllNonListedSkins()
  let sheetRows = tempRows[0]
  let startIndex = tempRows[1]

  let replace = []
  let counter = 0
  for (let r of sheetRows) {
    for (let d of cleanedData) {
      if ((d["id"] == r[4])) {
        break
      }
      if ((Number(d["float"]) == Number(r[3])) && (d["name"] == r[0]) && (!(d["id"] == r[4]))) {
        let tempDict = {}
        tempDict["id"] = d["id"]
        tempDict["float"] = d["float"]
        tempDict["name"] = d["name"]
        tempDict["place"] = counter + startIndex + 1
        replace.push(tempDict)
        break
      }
    }
    counter++
  }
  console.log(replace)
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("All");
  if (!sheet) {
    throw new Error("Sheet not found!");
  }
  let countChanged = 0
  for (let skin of replace) {
    let link = "https://csfloat.com/item/" + skin["id"]
    sheet.getRange(skin["place"], 5).setValue(link);
    const checkValue = sheet.getRange(skin["place"], 5).getValue();
    if (checkValue === link) {
      countChanged++
    }
  }
  // console.log(countChanged)
  sheet.getRange("R9").setValue(countChanged);

  return replace
}

function steamCasePriceGetter() {
  try {
    url = "https://cs2-trading-calls.onrender.com/api/steamCases"
    const response = UrlFetchApp.fetch(url);
    const json = JSON.parse(response.getContentText());
    console.log(json)
    return json
  } catch (e) {
    console.error(e)
    return `Error: ${e.message}`;
  }
}

function caseComparer() {
  let steamPrices = steamCasePriceGetter();
  const start = Date.now();
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Case Price Comparer");
  if (!sheet) {
    throw new Error("Sheet not found!");
  }
  sheet.getRange(1, 1, sheet.getMaxRows(), 3).clearContent();
  if (typeof steamPrices === "string") {
    console.error("Steam getter failed:", steamPrices);
    throw new Error(steamPrices);
  }
  let csFloatURL = "https://csfloat.com/api/v1/listings?limit=40&sort_by=lowest_price&type=buy_now&min_ref_qty=20&def_index="
  const csFloatCaseIDs = {
    "Kilowatt Case": "4904",
    "Recoil Case": "4846",
    "Revolution Case": "4880",
    "Fracture Case": "4698",
    "Snakebite Case": "4747",
    "Fever Case": "7007",
    "Clutch Case": "4471",
    "Gallery Case": "7003",
    "CS20 Case": "4669",
    "Dreams & Nightmares Case": "4818",
    "Prisma Case": "4598",
    "Prisma 2 Case": "4695",
    "Danger Zone Case": "4548",
    "Horizon Case": "4482",
    "Shadow Case": "4138",
    "Falchion Case": "4091",
    "Revolver Case": "4186",
    "Spectrum 2 Case": "4403",
    "Chroma 3 Case": "4233",
    "Gamma 2 Case": "4281",
    "Gamma Case": "4236",
    "Operation Wildfire Case": "4187",
    "Chroma 2 Case": "4089",
    "Spectrum Case": "4351",
    "Operation Phoenix Weapon Case": "4011",
    "Chroma Case": "4061",
    "Operation Vanguard Weapon Case": "4029",
    "Shattered Web Case": "4620"
  }

  const scriptProperties = PropertiesService.getScriptProperties();
  const apiKey = scriptProperties.getProperty("CSFLOAT_API_KEY");

  const requests = [];
  const caseNames = [];

  for (let steamPrice in steamPrices) {
    if (steamPrice in csFloatCaseIDs) {
      requests.push({
        url: csFloatURL + csFloatCaseIDs[steamPrice],
        method: "get",
        headers: {
          "User-Agent": "Mozilla/5.0",
          "Accept": "application/json",
          "Authorization": apiKey
        },
        muteHttpExceptions: true
      });
      caseNames.push(steamPrice);
    }
  }

  const responses = UrlFetchApp.fetchAll(requests);

  for (let i = 0; i < responses.length; i++) {
    const steamPrice = caseNames[i];
    const response = responses[i];

    let price = "N/A";

    try {
      let json = JSON.parse(response.getContentText());
      if (json.data && json.data.length > 0) {
        price = Number(json["data"][0]["price"]) / 100;
      }
    } catch (e) {
      Logger.log("Error parsing CSFloat response for " + steamPrice);
    }

    if (!Array.isArray(steamPrices[steamPrice])) {
      steamPrices[steamPrice] = steamPrices[steamPrice] !== undefined
        ? [steamPrices[steamPrice]]
        : [];
    }

    steamPrices[steamPrice].push(price);
  }

  let allInfo = {}
  allInfo["Case"] = ["Steam Price", "CSFloat Price"]
  allInfo = { ...allInfo, ...steamPrices }
  console.log(allInfo)
  const data = [];
  for (let key in allInfo) {
    const arr = allInfo[key];
    data.push([key, arr[0] || "", arr[1] || ""]);
  }
  sheet.getRange(1, 1, data.length, 3).setValues(data);
  const end = Date.now();
  Logger.log("Total execution time: " + ((end - start) / 1000) + " s");
  return allInfo;
}

//Website:	    Abbreviation:	Multiplier:
// SkinsMonkey	SKM	          1.45
// CSFloat	    CSF	          1
// LisSkins	    LIS	          1
// Steam	      Steam	        1.333333333 //AFTER STEAM TAX
// SkinSwap     SKS           1.4
// PirateSwap   PRS           1.45

function getAllProfit(boughtFor = 145.31, boughtFrom = "CSF", soldTo = "SkinSwap", charm = "N/A", soldFor = 296.48, charmSoldTo, charmSoldFor) {
  boughtForCalc = getWebsitePrice(boughtFor, boughtFrom);
  if (isNaN(boughtForCalc)) {
    return "WHAT 1"
  }
  soldTo = String(soldTo).trim();
  charm = String(charm).trim();
  charmSoldTo = String(charmSoldTo).trim();
  if (boughtForCalc) {
    boughtForCalc = parseFloat(boughtForCalc);
  }
  if (soldFor) {
    soldFor = parseFloat(soldFor);
  }
  if (charmSoldFor) {
    charmSoldFor = parseFloat(charmSoldFor);
  }

  if (charm == "N/A") {
    console.log(soldTo)
    if (!isNaN(getAllProfitHelper(soldTo, soldFor) - boughtForCalc)) {
      return getAllProfitHelper(soldTo, soldFor) - boughtForCalc
    } else {
      return "WHAT"
    }
  } else {
    if (!isNaN(getAllProfitHelper(soldTo, soldFor) + getAllProfitHelper(charmSoldTo, charmSoldFor) - boughtForCalc)) {
      return getAllProfitHelper(soldTo, soldFor) + getAllProfitHelper(charmSoldTo, charmSoldFor) - boughtForCalc
    } else {
      return "WHAT"
    }
  }
}

function getAllProfitHelper(soldTo, price) {
  if (soldTo.indexOf("csfloat") > -1) {
    return (price * .98)
  } else if (!isNaN(soldTo) || soldTo == "SkinLand") {
    return price
  } else if (soldTo == "Steam") {
    return (price * .75)
  } else if (soldTo == "SkinsMonkey" || soldTo == "PirateSwap") {
    return (price / 1.45)
  } else if (soldTo == "SkinSwap") {
    return (price / 1.4)
  } else {
    return "WHAT 1"
  }
}

function getWebsitePrice(price, market) {
  if (market == "CSF") {
    return price
  } else if (market == "LIS" || market == "SKL") {
    return price
  } else if (market == "Steam") {
    return (price * .75)
  } else if (market == "SKM" || market == "PRS") {
    return (price / 1.45)
  } else if (market == "SKS") {
    return ((price * 0.985) / 1.4)
  } else {
    return "WHAT"
  }
}

function SortProfit() {
  removeFormulas();
  var sheet = SpreadsheetApp.getActiveSheet();
  var range = sheet.getRange("A2:M" + sheet.getLastRow());
  range.sort([
    { column: 12, ascending: false }, // J
    { column: 6, ascending: true }, // F
    { column: 9, ascending: true }, // I
    { column: 5, ascending: true }, // E
    { column: 8, ascending: true }, // H
    { column: 2, ascending: false }  // B
  ]);
  accountedFor();
}

function removeFormulas() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  var columns = ["F", "I", "L", "M"]; // Columns to process

  columns.forEach(function (col) {
    var range = sheet.getRange(col + "1:" + col + sheet.getLastRow()); // Get all rows in the column
    var values = range.getValues();
    var formulas = range.getFormulas();

    for (var i = 0; i < values.length; i++) {
      if (formulas[i][0] && values[i][0] !== "") {
        range.getCell(i + 1, 1).setValue(values[i][0]); // Replace formula with static value
      }
    }
  });
}

function getNewPendingSkins() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("All");
  const lastRow = sheet.getLastRow();
  const allData = sheet.getRange(1, 1, lastRow, 6).getValues();

  let startIndex = allData.findIndex(row => row[5] === "" || row[5] === null || row[5] === undefined);
  const rowsAfterEmptyF = allData.slice(startIndex);

  let url = "https://csfloat.com/api/v1/me/trades?role=buyer&state=pending&limit=500&page=0";

  const scriptProperties = PropertiesService.getScriptProperties();
  const apiKey = scriptProperties.getProperty("CSFLOAT_API_KEY");

  var options = {
    method: "get",
    headers: {
      "User-Agent": "Mozilla/5.0",
      "Accept": "application/json",
      "Authorization": apiKey
    },
    muteHttpExceptions: true
  };

  var response = UrlFetchApp.fetch(url, options);
  var responseData = response.getContentText();
  var json = JSON.parse(responseData);
  let trades = json["trades"]

  let found = false
  let notIn = []
  const now = new Date();
  let cases = 0
  let casesPrice = 0
  for (let trade of trades) {
    let tradeProtEnd = trade["trade_protection_ends_at"]
    const endTime = new Date(tradeProtEnd);
    let float = ""
    if (now < endTime) {
      let name = trade["contract"]["item"]["market_hash_name"]
      // console.log(name)
      if (!name.toLowerCase().includes(" case") || name.toLowerCase().includes("case hardened")) {

        try {
          float = Number(trade["contract"]["item"]["float_value"])
        } catch (e) {
          float = "N/A"
        }
        if (isNaN(float)) {
          float = "N/A"
        }

        let price = Number(trade["contract"]["price"]) / 100

        for (let i = 0; i < rowsAfterEmptyF.length; i++) {
          const colAName = rowsAfterEmptyF[i][0];
          const colCPrice = rowsAfterEmptyF[i][2];
          let colDFloat = ""

          if (isNaN(Number(rowsAfterEmptyF[i][3]))) {
            colDFloat = rowsAfterEmptyF[i][3];
          } else {
            colDFloat = Number(rowsAfterEmptyF[i][3]).toFixed(8);
          }


          if (colAName == name && colCPrice == price && (colDFloat == "N/A" || colDFloat == float.toFixed(8))) {
            found = true
            break
          }
        }

        if (!found) {
          let info = {}
          info["name"] = trade["contract"]["item"]["market_hash_name"]
          info["float"] = float
          info["price"] = Number(trade["contract"]["price"]) / 100
          info["date_received"] = new Date(trade["accepted_at"]).toLocaleDateString("en-US", { timeZone: "America/New_York" })
          // console.log(trade["contract"]["item"]["keychains"])
          if (trade["contract"]["item"]["keychains"]) {
            console.log(trade["contract"]["item"]["keychains"][0]["name"])
            info["charm"] = trade["contract"]["item"]["keychains"][0]["name"]
            info["charm"] = info["charm"].replace("Charm | ", "")
            info["charm"] = info["charm"].replace("Souvenir ", "")
            info["charm"] = info["charm"].replace("Sticker Slab | ", "")
          } else {
            info["charm"] = "N/A"
          }
          notIn.push(info)
        }
        found = false
      }
    }
    if (trade["contract"]["item"]["market_hash_name"].toLowerCase().includes("horizon case")) {
      // console.log(trade)
      cases++
      casesPrice += Number(trade["contract"]["price"]) / 100
    }
  }

  console.log(cases, casesPrice)

  // console.log(notIn.length)
  let pasteRow = lastRow + 1
  for (let not of notIn) {
    sheet.getRange("A" + pasteRow).setValue(not["name"]);
    sheet.getRange("B" + pasteRow).setValue("CSF");
    sheet.getRange("C" + pasteRow).setValue(not["price"]);
    sheet.getRange("D" + pasteRow).setValue(not["float"]);
    sheet.getRange("G" + pasteRow).setValue(not["charm"]);
    sheet.getRange("J" + pasteRow).setValue(not["date_received"])
    pasteRow++
  }
  const lastRow2 = sheet.getLastRow();
  let countAdded = lastRow2 - lastRow
  sheet.getRange("R13").setValue(countAdded);
  return notIn
}

function lisSkinsGetAllGoodFloats() {
  let count = 0
  let urlbase = "https://api.lis-skins.com/v1/market/search?game=csgo&price_from=10&float_from=0&float_to=0.03&sort_by=newest"
  let urlappend = ""
  let cont = true
  let skins = []
  const storage = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("LisSkins 0.03 Float Storage");
  const lastRow = storage.getLastRow();

  const skinIDs = storage.getRange(2, 1, lastRow - 1, 1).getValues().flat().map(id => String(id));

  console.log(skinIDs[0])

  const scriptProperties = PropertiesService.getScriptProperties();
  const apiKey = scriptProperties.getProperty("LISSKINS_API_KEY");

  while (cont && count < 191) {
    url = urlbase + urlappend
    var headers = {
      "Authorization": apiKey,
      "Accept": "application/json"
    };

    var options = {
      "method": "get",
      "headers": headers
    };

    var response = UrlFetchApp.fetch(url, options);
    var responseData = response.getContentText();
    var json = JSON.parse(responseData);
    let cursor = json["meta"]["next_cursor"]
    let data = json["data"]
    if (data.length == 0) {
      break
      cont = false
    }
    for (let skin of data) {
      if (String(skin["item_asset_id"]) in skinIDs) {
        console.log(skin["item_asset_id"])
        break
      }
      skins.push([
        skin["item_asset_id"],
        skin["name"],
        skin["price"],
        skin["created_at"],
        skin["item_float"],
        skin["item_paint_seed"],
        skin["id"],
        // TODO: Charm
      ]);
    }
    if (!cursor) break;
    urlappend = "&cursor=" + cursor
    count++
  }
  console.log(skins)
  console.log("calls", count)
  console.log("skins length: ", skins.length)

  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("LisSkins 0.03 Float New Skins");

  if (skins.length > 0) {
    // Clear old data first (optional)
    sheet.getRange(2, 1, sheet.getMaxRows(), 8).clearContent();

    // Write new data starting at row 2 (row 1 is probably headers)
    sheet.getRange(2, 1, skins.length, skins[0].length).setValues(skins);
  }
  console.log("Skins written to sheet successfully!");
}

function getNewLisSkinsSkins() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("All");
  const lastRow = sheet.getLastRow();
  const allData = sheet.getRange(1, 1, lastRow, 6).getValues();

  let startIndex = allData.findIndex(row => row[4] === "" || row[4] === null || row[4] === undefined);
  const rowsAfterEmptyE = allData.slice(startIndex);

  const scriptProperties = PropertiesService.getScriptProperties();
  const apiKey = scriptProperties.getProperty("LISSKINS_API_KEY");

  url = "https://api.lis-skins.com/v1/market/history"
  var headers = {
    "Authorization": apiKey,
    "Accept": "application/json"
  };

  var options = {
    "method": "get",
    "headers": headers
  };

  var response = UrlFetchApp.fetch(url, options);
  var responseData = response.getContentText();
  var json = JSON.parse(responseData);
  let data = json["data"]

  // console.log(data)
  let found = false
  let skinsToAdd = []
  let priceTotal = 0
  for (let order of data) {
    let date = new Date(order["created_at"]).toLocaleDateString("en-US", { timeZone: "America/New_York" })
    for (let skin of order["skins"]) {
      let name = skin["name"]
      let price = skin["price"]
      let float = Number(skin["item_float"])
      found = false
      for (let i = 0; i < rowsAfterEmptyE.length; i++) {
        const colAName = rowsAfterEmptyE[i][0];
        const colCPrice = rowsAfterEmptyE[i][2];
        const colDFloat = (Number(rowsAfterEmptyE[i][3])).toFixed(8);
        if (colAName == name && colCPrice == price && colDFloat == float.toFixed(8)) {
          found = true
          break
        }
      }
      if (!found) {
        skinsToAdd.push([name, "LIS", price, float, "", "", "", "", "", date])
        priceTotal += price
      } else {
        break
      }
    }
    if (found) {
      break
    }
  }
  console.log(skinsToAdd)
  if (skinsToAdd.length > 0) {
    skinsToAdd.reverse();
    sheet.getRange(lastRow + 1, 1, skinsToAdd.length, skinsToAdd[0].length).setValues(skinsToAdd)
    const naColumn = Array(skinsToAdd.length).fill(["N/A"])
    sheet.getRange(lastRow + 1, 7, skinsToAdd.length, 1).setValues(naColumn)

    sheet.getRange("R17").setValue(skinsToAdd.length);
    sheet.getRange("R18").setValue(priceTotal);
  } else {
    sheet.getRange("R17").setValue(0);
    sheet.getRange("R18").setValue(priceTotal);
  }
  return skinsToAdd

}

function addCharmsToSkins() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("All");
  const lastRow = sheet.getLastRow();
  const allData = sheet.getRange(1, 1, lastRow, 12).getValues();
  let startIndex = allData.findIndex(row => row[11] === "" || row[11] === null || row[11] === undefined);
  const rowsAfterEmptyJ = allData.slice(startIndex);
  // console.log(rowsAfterEmptyJ.length)
  url = "https://csfloat.com/api/v1/me/inventory"
  const scriptProperties = PropertiesService.getScriptProperties();
  const apiKey = scriptProperties.getProperty("CSFLOAT_API_KEY");


  // var options = {
  //   method: "get",
  //   headers: {
  //     "User-Agent": "Mozilla/5.0",
  //     "Accept": "application/json",
  //     "Authorization": apiKey
  //   },
  //   muteHttpExceptions: true
  // };

  // var response = UrlFetchApp.fetch(url, options);
  // var responseData = response.getContentText();
  // var json = JSON.parse(responseData);


  var options = {
    method: "get",
    headers: {
      "User-Agent": "Mozilla/5.0",
      "Accept": "application/json",
      "Authorization": apiKey
    },
    muteHttpExceptions: true
  };

  var json;
  var maxAttempts = 5;
  var delayMs = 750;

  for (var attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      var response = UrlFetchApp.fetch(url, options);
      var responseData = response.getContentText();
      json = JSON.parse(responseData);
      console.log(json)
      if (!json || (Array.isArray(json) && json.length === 0) || json.code) {
        throw new Error("Empty or null response: " + responseData);
      }

      break;
    } catch (e) {
      Logger.log("Attempt " + attempt + " failed: " + e.message);
      if (attempt === maxAttempts) {
        throw new Error("Failed after " + maxAttempts + " attempts: " + e.message);
      }
      Utilities.sleep(delayMs);
    }
  }

  console.log(json.length)
  let skinsWithCharms = []
  for (let skin of json) {
    if (skin["keychains"]) {
      if (Number(skin["keychains"][0]["reference"]["price"]) > 13) {
        let tempSkin = {}
        tempSkin["name"] = skin["market_hash_name"]
        tempSkin["float"] = skin["float_value"]
        let charmName = skin["keychains"][0]["name"]
        charmName = charmName.replace("Charm | ", "")
        charmName = charmName.replace("Souvenir ", "")
        charmName = charmName.replace("Sticker Slab | ", "")
        tempSkin["charm"] = charmName
        skinsWithCharms.push(tempSkin)
      }
    }
  }
  let countAdded = 0;
  let charmRemoveInsert = []
  for (let charmSkin of skinsWithCharms) {
    for (let i = 0; i < rowsAfterEmptyJ.length; i++) {
      if (rowsAfterEmptyJ[i][0] == charmSkin["name"] && Number(rowsAfterEmptyJ[i][3]).toFixed(8) == Number(charmSkin["float"]).toFixed(8) && charmSkin["charm"] !== rowsAfterEmptyJ[i][6]) {
        console.log(startIndex + i + 1, charmSkin["charm"])
        sheet.getRange(startIndex + i + 1, 7).setValue(charmSkin["charm"]);
        charmRemoveInsert.push([charmSkin["name"], charmSkin["charm"]])
        countAdded++
        break
      }
    }
  }
  if (charmRemoveInsert.length > 0) {
    sheet.getRange(20, 19, charmRemoveInsert.length, 2).setValues(charmRemoveInsert);
  } else {
    sheet.getRange(20, 19, 10, 2).setValues(
      Array.from({ length: 10 }, () => ["", ""])
    );
  }
  sheet.getRange("R21").setValue(countAdded);
  return skinsWithCharms
}

function getNewCharmListings() {
  let url = "https://csfloat.com/api/v1/users/76561199020440394/stall?limit=1000&sort_by=most_recent"
  const data = getJsonKey(url, "data")

  let charms = []
  for (let d of data) {
    if (d["item"]["type"] == "charm") {
      let charmName = d["item"]["market_hash_name"]
      charmName = charmName.replace("Charm | ", "")
      charmName = charmName.replace("Souvenir ", "")
      charmName = charmName.replace("Sticker Slab | ", "")
      charms.push({ "name": charmName, "id": d["id"] })
    }
  }

  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("All");
  const lastRow = sheet.getLastRow();
  const charmLinksRow = sheet.getRange(1, 8, lastRow, 1).getValues().flat().filter(val => String(val).includes("csfloat"));
  const charmsInMain = sheet.getRange(1, 1, lastRow, 5).getValues().filter(val => (String(val[0]).includes("Charm |") || String(val[0]).includes("Sticker Slab | ")) && String(val[4]).includes("csfloat")).map(val => val[4]);
  const charmsFull = sheet.getRange(1, 5, lastRow, 4).getValues()
  const allCharmLinks = charmLinksRow.concat(charmsInMain);

  let charmsToAdd = []
  for (let charm of charms) {
    let add = true
    for (let charmLink of allCharmLinks) {
      if (charmLink.includes(charm["id"])) {
        add = false
        break
      }
    }
    if (add) {
      charmsToAdd.push(charm)
    }
  }

  let count = 1;
  let countAdded = 0;
  for (let c of charmsFull) {
    for (let i = charmsToAdd.length - 1; i >= 0; i--) {
      let charm = charmsToAdd[i];
      if (c[0] !== '' && charm["name"] == c[2] && c[3] == '') {
        sheet.getRange("H" + count).setValue("https://csfloat.com/item/" + charm["id"]);
        countAdded++;
        charmsToAdd.splice(i, 1);
        break
      }
    }
    count++;
  }

  sheet.getRange("R25").setValue(countAdded);
}

function getPricesOfSkinsOnFloat() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("All");
  const lastRow = sheet.getLastRow();
  const allData = sheet.getRange(1, 1, lastRow, 6).getValues();
  let startIndex = allData.findIndex(row => row[5] === "" || row[5] === null || row[5] === undefined);
  const rowsAfterEmptyF = allData.slice(startIndex);
  // console.log(rowsAfterEmptyF.length)
  let sum = 0
  for (let row of rowsAfterEmptyF) {
    if (row[5] === '') {
      sum += getWebsitePrice(row[2], row[1])
    }
  }
  console.log(sum)
  return sum
}

function getCSFloatSoldPrice(url = "https://csfloat.com/item/954064497868409074") {
  if (String(url).includes("csfloat")) {
    const match = String(url).match(/\d+$/);
    if (!match) return;

    const listingId = match[0];
    const apiUrl = `https://csfloat.com/api/v1/listings/${listingId}`;

    const response = UrlFetchApp.fetch(apiUrl, { muteHttpExceptions: true });
    const json = JSON.parse(response.getContentText());

    if (json.state === "sold") {
      return json.price / 100;
    }

    return;
  } else {
    return "WHAT";
  }
}

function getCSFloatNewSoldSkins() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("All");
  const lastRow = sheet.getLastRow();
  const allData = sheet.getRange(1, 1, lastRow, 12).getValues();
  let startIndex = allData.findIndex(row => row[5] === "" || row[5] === null || row[5] === undefined);
  const rowsAfterEmptyF = allData.slice(startIndex);

  let url = "https://csfloat.com/api/v1/me/trades?state=pending&limit=5000&role=seller"
  const scriptProperties = PropertiesService.getScriptProperties();
  const apiKey = scriptProperties.getProperty("CSFLOAT_API_KEY");

  var options = {
    method: "get",
    headers: {
      "User-Agent": "Mozilla/5.0",
      "Accept": "application/json",
      "Authorization": apiKey
    },
    muteHttpExceptions: true
  };

  var response = UrlFetchApp.fetch(url, options);
  var responseData = response.getContentText();
  var json = JSON.parse(responseData);
  let trades = json["trades"]

  let prices = [];
  let dates = [];
  let changed = 0;
  const tradeMap = {};
  for (let sale of trades) {
    const steamOfferState = sale["steam_offer"]?.["state"];
    const isVerifying = steamOfferState === 3 || sale["verify_sale_at"] !== undefined;

    if (isVerifying) {
      tradeMap[sale["contract"]["id"]] = {
        price: sale["contract"]["price"] / 100,
        acceptedAt: new Date(sale["accepted_at"]).toLocaleDateString("en-US", { timeZone: "America/New_York" })
      };
    }
  }
  for (let row of rowsAfterEmptyF) {
    if (row[4].toString().trim().includes("csfloat") && row[5].toString().trim() == "") {
      const id = row[4].trim().split("/").pop();
      if (tradeMap[id] !== undefined) {
        prices.push([tradeMap[id].price]);
        dates.push([tradeMap[id].acceptedAt]);
        changed++
      } else {
        prices.push([""]);
        dates.push([row[10]]);
      }
    } else if (row[4].toString().trim() !== "" && row[5].toString().trim() !== "") {
      prices.push([row[5]]);
      dates.push([row[10]]);
    } else {
      prices.push([""]);
      dates.push([row[10]]);
    }
  }

  console.log(prices.length)

  sheet.getRange(startIndex + 1, 6, prices.length, 1).setValues(prices);
  sheet.getRange(startIndex + 1, 11, dates.length, 1).setValues(dates);
  sheet.getRange("R29").setValue(changed);
}

function getCSFloatNewSoldCharms() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("All");
  const lastRow = sheet.getLastRow();
  const allData = sheet.getRange(1, 1, lastRow, 9).getValues();
  let startIndex = allData.findIndex(row => row[7] !== "" && (row[8] === "" || row[8] === null || row[8] === undefined));
  const rowsAfterEmptyF = allData.slice(startIndex);

  let url = "https://csfloat.com/api/v1/me/trades?state=pending&limit=5000&role=seller"
  const scriptProperties = PropertiesService.getScriptProperties();
  const apiKey = scriptProperties.getProperty("CSFLOAT_API_KEY");

  var options = {
    method: "get",
    headers: {
      "User-Agent": "Mozilla/5.0",
      "Accept": "application/json",
      "Authorization": apiKey
    },
    muteHttpExceptions: true
  };

  var response = UrlFetchApp.fetch(url, options);
  var responseData = response.getContentText();
  var json = JSON.parse(responseData);
  let trades = json["trades"]

  let prices = [];
  let changed = 0;
  const tradeMap = {};
  for (let sale of trades) {
    const steamOfferState = sale["steam_offer"]?.["state"];
    const isVerifying = steamOfferState === 3 || sale["verify_sale_at"] !== undefined;

    if (isVerifying) {
      tradeMap[sale["contract"]["id"]] = sale["contract"]["price"] / 100;
    }
  }
  for (let row of rowsAfterEmptyF) {
    if (row[7].toString().trim().includes("csfloat") && row[8].toString().trim() == "") {
      const id = row[7].trim().split("/").pop();
      if (tradeMap[id] !== undefined) {
        prices.push([tradeMap[id]]);
        changed++
      } else {
        prices.push([""]);
      }
    } else if (row[7].toString().trim() !== "" && row[8].toString().trim() !== "") {
      prices.push([row[8]]);
    } else {
      prices.push([""]);
    }
  }

  sheet.getRange(startIndex + 1, 9, prices.length, 1).setValues(prices);
  sheet.getRange("R33").setValue(changed);
}

function accountedFor() {
  //Doesn't work for skins without floats
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("All");
  const lastRow = sheet.getLastRow();
  const allData = sheet.getRange(1, 1, lastRow, 13).getValues();
  let startIndex = allData.findIndex(row => row[4] !== "" && (row[5] === "" || row[5] === null || row[5] === undefined));
  let startIndex2 = allData.findIndex(row => row[6].toString().trim() !== "N/A" && (row[8] === "" || row[8] === null || row[8] === undefined));

  // console.log(startIndex2, startIndex)

  if (startIndex2 < startIndex) {
    startIndex = startIndex2
  }
  const rowsAfterEmptyF = allData.slice(startIndex);
  const rowsBefore = allData.slice(0, startIndex);

  let url = "https://csfloat.com/api/v1/me/inventory"
  const scriptProperties = PropertiesService.getScriptProperties();
  const apiKey = scriptProperties.getProperty("CSFLOAT_API_KEY");

  var options = {
    method: "get",
    headers: {
      "User-Agent": "Mozilla/5.0",
      "Accept": "application/json",
      "Authorization": apiKey
    },
    muteHttpExceptions: true
  };

  var response = UrlFetchApp.fetch(url, options);
  var responseData = response.getContentText();
  var json = JSON.parse(responseData);

  let skinsInInventory = []
  for (let skin of json) {
    let tempData = {}
    tempData["name"] = skin["market_hash_name"];
    tempData["float"] = skin["float_value"] ?? -1;
    tempData["listID"] = skin["listing_id"] || null;
    skinsInInventory.push(tempData)
  }

  let allAccounts = new Array(lastRow).fill("MISSING");
  let allColors = new Array(lastRow).fill("#ff0000");
  const msIn8Days = (8 * 24 * 60 * 60 * 1000) + (3 * 60 * 60 * 1000);
  let noFloatCounter = {}

  for (let [i, row] of rowsAfterEmptyF.entries()) {
    if (new Date(row[9]).getTime() + msIn8Days > new Date().getTime()) {
      allAccounts[startIndex + i] = "TRADELOCK";
      allColors[startIndex + i] = "#00ff00";
    } else if (row[3] !== "N/A") {
      if (row[11].toString().trim() !== "") {
        allAccounts[startIndex + i] = "COMPLETED";
        allColors[startIndex + i] = "#00ff00";
        if (new Date(row[10]).getTime() + msIn8Days > new Date().getTime()) {
          for (let invSkin of skinsInInventory) {
            if (row[3] !== "N/A") {
              if (row[0] == invSkin["name"] && Number(row[3]).toFixed(8) == Number(invSkin["float"]).toFixed(8)) {
                allAccounts[startIndex + i] = "RETURN";
                allColors[startIndex + i] = "#ff0000";
                break
              }
            }
          }
        }
      } else if (row[5].toString().trim() !== "" && row[11].toString().trim() === "") {
        if (row[7].toString().trim() == "") {
          allAccounts[startIndex + i] = "CHARM";
          allColors[startIndex + i] = "#ffff00";
        } else {
          allAccounts[startIndex + i] = "CHARM LISTED";
          allColors[startIndex + i] = "#00ff00";
        }
      } else {
        for (let invSkin of skinsInInventory) {
          if (row[0] == invSkin["name"] && Number(row[3]).toFixed(8) == Number(invSkin["float"]).toFixed(8)) {
            if (invSkin["listID"]) {
              allAccounts[startIndex + i] = "LISTED";
              allColors[startIndex + i] = "#00ff00";
            } else {
              allAccounts[startIndex + i] = "INVENTORY";
              allColors[startIndex + i] = "#ffff00";
            }
            break
          }
        }
      }
    } else {
      if (row[11].toString().trim() !== "") {
        allAccounts[startIndex + i] = "COMPLETED";
        allColors[startIndex + i] = "#00ff00";
        // if (new Date(row[10]).getTime() + msIn8Days > new Date().getTime()) {
        //   for (let invSkin of skinsInInventory) {
        //     if (row[3] !== "N/A") {
        //       if (row[0] == invSkin["name"] && Number(row[3]).toFixed(8) == Number(invSkin["float"]).toFixed(8)) {
        //         allAccounts[startIndex + i] = "RETURN";
        //         allColors[startIndex + i] = "#ff0000";
        //         break
        //       }
        //     }
        //   }
        // }
      } else if (row[4].toString().trim() !== "") {
        allAccounts[startIndex + i] = "LISTED";
        allColors[startIndex + i] = "#00ff00";
      } else {
        if (noFloatCounter[row[0]]) {
          noFloatCounter[row[0]]++
        } else {
          noFloatCounter[row[0]] = 1
        }
      }
    }
  }

  console.log(noFloatCounter)
  for (let [i, row] of rowsBefore.entries()) {
    allAccounts[i] = "COMPLETED";
    allColors[i] = "#00ff00";
    if (new Date(row[10]).getTime() + msIn8Days > new Date().getTime()) {
      for (let invSkin of skinsInInventory) {
        if (row[3] !== "N/A") {
          if (row[0] == invSkin["name"] && Number(row[3]).toFixed(8) == Number(invSkin["float"]).toFixed(8)) {
            allAccounts[i] = "RETURN";
            allColors[i] = "#ff0000";
            break
          }
        }
      }
    }
  }

  const trimmed = allAccounts.slice(1);
  const trimmedColors = allColors.slice(1);
  const outputRange = sheet.getRange(2, 14, trimmed.length, 1);
  outputRange.setValues(trimmed.map(v => [v]));
  outputRange.setBackgrounds(trimmedColors.map(c => [c]));
}

function applyCurrentDateToSoldSkins() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("All");
  const lastRow = sheet.getLastRow();
  const allData = sheet.getRange(1, 1, lastRow, 13).getValues();
  let startIndex = allData.findIndex(row => row[4] !== "" && (row[5] === "" || row[5] === null || row[5] === undefined));
  let startIndex2 = allData.findIndex(row => row[6].toString().trim() !== "N/A" && (row[8] === "" || row[8] === null || row[8] === undefined));

  if (startIndex2 < startIndex) {
    startIndex = startIndex2
  }
  const rowsAfterEmptyF = allData.slice(startIndex);
  let dates = []
  for (let row of rowsAfterEmptyF) {
    let checkIfDate = new Date(row[10].toString().trim())
    if (row[5].toString().trim() !== "" && !(checkIfDate instanceof Date && !isNaN(checkIfDate))) {
      dates.push([new Date()])
    } else {
      dates.push([row[10]])
    }
  }

  sheet.getRange(startIndex + 1, 11, dates.length, 1).setValues(dates);

}

function saturdayRun() {
  //Runs at 5-6pm on Saturdays from a trigger
  let pasteRow = -1;
  let pasteColAmount = "Q"
  let pasteColDiff = "R"
  let copyCell = "P2"
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("All");
  const dateCol = sheet.getRange(1, 16, 1000, 1).getValues();

  for (let [i, row] of dateCol.entries()) {
    let cellDate = new Date(row[0]);
    let currentDate = new Date();

    if (
      cellDate.getFullYear() === currentDate.getFullYear() &&
      cellDate.getMonth() === currentDate.getMonth() &&
      cellDate.getDate() === currentDate.getDate()
    ) {
      pasteRow = i;
      break;
    }
  }
  if (pasteRow === -1) {
    console.log("No matching date found for today.");
    return;
  }
  let current = sheet.getRange(copyCell).getValue();
  let prev = sheet.getRange(pasteColAmount + pasteRow.toString()).getValue();
  let diff = Number(current) - Number(prev)
  sheet.getRange(pasteColAmount + (pasteRow + 1).toString()).setValue(current);
  sheet.getRange(pasteColDiff + (pasteRow + 1).toString()).setValue(diff);
  console.log(current, prev, diff)
  console.log(pasteRow);
}

function keepWarm() {
  SpreadsheetApp.getActiveSpreadsheet().getSheetByName('All').getRange('A1').getValue();
}