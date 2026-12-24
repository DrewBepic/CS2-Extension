function CharmSkinsScript1() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  const range = sheet.getDataRange();
  const values = range.getValues();
  const numRows = values.length;

  for (let i = 1; i < numRows; i++) {
    const valueInF = values[i][5];
    const columnG = sheet.getRange(i + 1, 7);

    columnG.setBackground(valueInF > 0 ? '#00FF00' : null);
  }
  Sorterr()
}

function Sorterr() {
  var spreadsheet = SpreadsheetApp.getActive();
  spreadsheet.getRange('A2:G1000').activate()
    .sort({ column: 7, ascending: false });
  spreadsheet.getRange('H1').activate();
};

function FeltLikeBuyingSorter() {
  var spreadsheet = SpreadsheetApp.getActive();
  spreadsheet.getRange('A:E').activate();
  spreadsheet.setCurrentCell(spreadsheet.getRange('E29'));
  spreadsheet.getActiveRange().offset(1, 0, spreadsheet.getActiveRange().getNumRows() - 1).sort([{ column: 5, ascending: false }, { column: 1, ascending: true }]);
};

function CharmSkins() {
  var spreadsheet = SpreadsheetApp.getActive();
  spreadsheet.getRange('A:G').activate();
  spreadsheet.setCurrentCell(spreadsheet.getRange('G34'));
  spreadsheet.getActiveRange().offset(1, 0, spreadsheet.getActiveRange().getNumRows() - 1).sort([{ column: 7, ascending: false }, { column: 4, ascending: false }, { column: 5, ascending: false }]);
};

function CSFloatToSkinsMonkey() {
  var spreadsheet = SpreadsheetApp.getActive();
  spreadsheet.getRange('A:E').activate();
  spreadsheet.setCurrentCell(spreadsheet.getRange('E1'));
  spreadsheet.getActiveRange().offset(1, 0, spreadsheet.getActiveRange().getNumRows() - 1).sort({ column: 5, ascending: false });
};

function makeCurlRequest(id) {
  var url = "https://api.lis-skins.com/v1/market/info?purchase_ids[]=" + id;
  const scriptProperties = PropertiesService.getScriptProperties();
  const apiKey = scriptProperties.getProperty("LISSKINS_API_KEY");
  var headers = {
    "Authorization": apiKey,
    "Accept": "application/json"
  };

  var options = {
    "method": "get",
    "headers": headers
  };

  var response = UrlFetchApp.fetch(url, options); // Makes the GET request
  var responseData = response.getContentText(); // Get the response text
  return responseData; // Return the response
}


function DateAndCharmSort() {
  replaceFormulasWithValues()
  var spreadsheet = SpreadsheetApp.getActive();
  spreadsheet.getRange('A:J').activate();
  spreadsheet.setCurrentCell(spreadsheet.getRange('J220'));
  spreadsheet.getActiveRange().offset(1, 0, spreadsheet.getActiveRange().getNumRows() - 1).sort([{ column: 10, ascending: false }, { column: 6, ascending: true }, { column: 9, ascending: true }, { column: 5, ascending: true }, { column: 8, ascending: true }, { column: 4, ascending: true }]);
};

function replaceFormulasWithValues() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  var columns = ["F", "I"]; // Columns to process

  columns.forEach(function (col) {
    var range = sheet.getRange(col + "1:" + col + sheet.getLastRow()); // Get all rows in the column
    var values = range.getValues();
    var formulas = range.getFormulas();

    for (var i = 0; i < values.length; i++) {
      if (formulas[i][0] && isNumber(values[i][0]) && values[i][0] > 0) { // If there's a formula and value > 0
        range.getCell(i + 1, 1).setValue(values[i][0]); // Replace formula with static value
      }
    }
  });
}

function isNumber(value) {
  return typeof value === "number" && !isNaN(value);
}

function getBuffSteamPrice(itemName) {
  const buffIDsURL = "https://raw.githubusercontent.com/ModestSerhat/cs2-marketplace-ids/refs/heads/main/cs2_marketplaceids.json"
  var response = UrlFetchApp.fetch(buffIDsURL);
  var responseData = response.getContentText();
  var json = JSON.parse(responseData);
  let buffID = json["items"][itemName]["buff163_goods_id"]
  let buffURL = "https://buff.163.com/api/market/goods/sell_order?game=csgo&goods_id=" + buffID
  response = UrlFetchApp.fetch(buffURL);
  responseData = response.getContentText();
  json = JSON.parse(responseData);
  let steamPrice = json["data"]["goods_infos"][buffID.toString()]["steam_price"]
  return steamPrice
}

function getCSFloatPrice(itemName, float) {
  var headers = {
    "Authorization": PropertiesService.getScriptProperties().getProperty("CSFLOAT_API_KEY")
  };

  var options = {
    "method": "get",
    "headers": headers
  };
  let url = "https://csfloat.com/api/v1/listings?sort_by=lowest_price&type=buy_now&limit=5"
  if (itemName.toLowerCase().indexOf("stattrak") >= 0) {
    url = url + "&category=2"
  } else if (itemName.toLowerCase().indexOf("souvenir") >= 0) {
    url = url + "&category=3"
  } else {
    url = url + "&category=1"
  }
  url = url + "&market_hash_name=" + encodeURIComponent(itemName)
  console.log(url)
  var response = UrlFetchApp.fetch(url, options);
  const statusCode = response.getResponseCode();
  var responseData = response.getContentText();
  var json = JSON.parse(responseData);
  let csFloatCheapestPrice = json["data"][0]["price"]
  let confidence = ((Math.abs((csFloatCheapestPrice / json["data"][0]["reference"]["base_price"]) - 1)).toFixed(2)) * 1000
  console.log(confidence)
  return [csFloatCheapestPrice / 100, confidence]
}

function getLisSkinsPrice(itemName) {
  var url = "https://api.lis-skins.com/v1/market/search?names[]=" + encodeURIComponent(itemName) + "&sort_by=lowest_price&game=csgo";
      const scriptProperties = PropertiesService.getScriptProperties();
  const apiKey = scriptProperties.getProperty("LISSKINS_API_KEY");
  var headers = {
    "Authorization": apiKey,
    "Accept": "application/json"
  };

  var options = {
    "method": "get",
    "headers": headers
  };
  let lisSkinsPrice = -1;
  let confidence = 0;
  var response = UrlFetchApp.fetch(url, options);
  var responseData = response.getContentText();
  var json = JSON.parse(responseData);
  if (json["data"].length >= 1) {
    lisSkinsPrice = json["data"][0]["price"]
  }
  for (let x = 8; x > -1; x--) {
    url = url + "&unlock_days[]=" + x.toString();
    console.log(url)
    var response = UrlFetchApp.fetch(url, options);
    var responseData = response.getContentText();
    var json = JSON.parse(responseData);
    if (json["data"].length >= 1) {
      confidence = (8 - x) * 0.1
      lisSkinsPrice += json["data"][0]["price"]
      break
    }
  }
  lisSkinsPrice /= 2
  return [lisSkinsPrice, confidence]
}

function steamPriceWithSteamAPI(itemName) {
  let url = "https://steamcommunity.com/market/listings/730/" + encodeURIComponent(itemName) + "/render?currency=1"
  var response = UrlFetchApp.fetch(url);
  var responseData = response.getContentText();
  var json = JSON.parse(responseData);
  let listings = json["listinginfo"]
  let keys = Object.keys(listings)
  let steamPrice;
  for (let x = 0; x < keys.length; x++) {
    if (!steamPrice || steamPrice > (listings[keys[x]]["converted_price_per_unit"] + listings[keys[x]]["converted_fee_per_unit"])) {
      steamPrice = listings[keys[x]]["converted_price_per_unit"] + listings[keys[x]]["converted_fee_per_unit"]
    }
  }
  return steamPrice / 100
}

function getAllPrices(itemName = "AWP | Atheris (Field-Tested)", float = .79) {
  let confidence = 0; //0 confidence is best
  if (float < 0.03 || (float > 0.07 && float < 0.095) || (float > 0.15 && float < 0.2)) {
    confidence += 1
  }
  let steamPrice = steamPriceWithSteamAPI(itemName)
  let [csfloatPrice, confidenceTemp] = getCSFloatPrice(itemName, float)
  confidence += confidenceTemp;
  let [lisskinsPrice, confidenceTemp2] = getLisSkinsPrice(itemName)
  confidence += confidenceTemp2;
  let lisskinsBuyPrice = lisskinsPrice * 0.897638294314
  let csfloatAfterFeePrice = (csfloatPrice - 0.01) * .98
  let whereTo;
  if (lisskinsBuyPrice / csfloatAfterFeePrice > .93) {
    if ((lisskinsBuyPrice * 1.55 / .93) > (steamPrice - 0.01)) {
      whereTo = "Lis Skins $" + lisskinsBuyPrice.toFixed(2)
    } else {
      whereTo = "Steam $" + steamPrice.toFixed(2)
    }
  } else {
    if ((csfloatAfterFeePrice * 1.55) > (steamPrice - 0.01)) {
      whereTo = "CSFloat $" + (csfloatPrice - 0.01).toFixed(2)
    } else {
      whereTo = "Steam $" + steamPrice.toFixed(2)
    }
  }
  return [[whereTo, confidence]];
}


function getProfit(boughtFor, soldTo, charm, soldFor, charmSoldTo, charmSoldFor) {
  soldTo = String(soldTo).trim();
  charm = String(charm).trim();
  charmSoldTo = String(charmSoldTo).trim();
  if (boughtFor) {
    boughtFor = parseFloat(boughtFor);
  }
  if (soldFor) {
    soldFor = parseFloat(soldFor);
  }
  if (charmSoldFor) {
    charmSoldFor = parseFloat(charmSoldFor);
  }

  if (charm == "N/A") {
    if (!isNaN(getProfitHelper(soldTo, soldFor) - boughtFor)) {
      return getProfitHelper(soldTo, soldFor) - boughtFor
    } else {
      return "WHAT"
    }
  } else {
    if (!isNaN(getProfitHelper(soldTo, soldFor) + getProfitHelper(charmSoldTo, charmSoldFor) - boughtFor)) {
      return getProfitHelper(soldTo, soldFor) + getProfitHelper(charmSoldTo, charmSoldFor) - boughtFor
    } else {
      return "WHAT"
    }
  }

}

function getProfitHelper(soldTo, price) {
  if (soldTo.indexOf("csfloat") > -1) {
    return (price * .98)
  } else if (!isNaN(soldTo)) {
    return price
  } else if (soldTo == "Steam") {
    return (price * .75)
  } else if (soldTo == "SkinsMonkey") {
    return (price / 1.45)
  } else {
    return "WHAT 1"
  }
}

function transferStuffToAll() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var currentSheet = ss.getActiveSheet();
  var allSheet = ss.getSheetByName("All");

  var lastRow = currentSheet.getLastRow();

  for (var i = 2; i <= lastRow; i++) {
    var a = currentSheet.getRange("A" + i).getValue();
    var b = currentSheet.getRange("B" + i).getValue();
    var c = currentSheet.getRange("C" + i).getValue();
    var d = currentSheet.getRange("D" + i).getValue();
    var g = currentSheet.getRange("G" + i).getValue();

    if (a === "" && b === "" && c === "" && d === "" && g === "") {
      continue;
    }

    var pasteRow = allSheet.getLastRow() + 1;

    allSheet.getRange("A" + pasteRow).setValue(a);
    allSheet.getRange("B" + pasteRow).setValue(b);
    allSheet.getRange("C" + pasteRow).setValue(c);
    allSheet.getRange("D" + pasteRow).setValue(d);
    allSheet.getRange("G" + pasteRow).setValue(g);
  }
}

function LisSkinsCurlReq(id = 46118664) {
  var url = "https://api.lis-skins.com/v1/market/info?purchase_ids[]=" + id;
        const scriptProperties = PropertiesService.getScriptProperties();
  const apiKey = scriptProperties.getProperty("LISSKINS_API_KEY");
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

  // go into data → first result → skins
  json = json["data"][0]["skins"];
  console.log(json)
  // headers
  const header = ["name", "LIS", "price", "item_float", "", "", "charm"];

  const values = json.map(skin => {
    console.log(skin)
    return [
      skin["name"] || null,
      "LIS", // always the word LIS
      skin["price"] || null,
      skin["item_float"] || null,
      "",
      "",
      "N/A"
    ];
  });

  values.unshift(header);

  return values;

}
