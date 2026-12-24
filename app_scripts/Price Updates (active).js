function priceUpdateNotifier() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("All");
  if (!sheet) {
    throw new Error("Sheet not found: All");
  }

  const lastRow = sheet.getLastRow();
  const allData = sheet.getRange(1, 1, lastRow, 14).getValues();
  const startIndex = allData.findIndex(row => row[4] !== "" && (row[5] === "" || row[5] === null || row[5] === undefined));
  const rowsAfterEmptyF = startIndex === -1 ? [] : allData.slice(startIndex);

  const listedSkins = rowsAfterEmptyF.filter(row => row[13].toString().trim() === "LISTED").map(row => [row[0], row[1], row[2], row[3], row[4], '', '', '', '', '', false, '', '', false])

  const updaterSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Price Updates");
  if (!updaterSheet) {
    throw new Error("Sheet not found: Price Updates");
  }

  const updaterSheetLastRow = updaterSheet.getLastRow()
  const updaterSheetLastCol = updaterSheet.getLastColumn();
  const updaterSheetallData = updaterSheetLastRow > 1
    ? updaterSheet.getRange(2, 1, updaterSheetLastRow - 1, updaterSheetLastCol).getValues()
    : [];
  const bgArray = updaterSheetLastRow > 1
    ? updaterSheet.getRange(2, 1, updaterSheetLastRow - 1, updaterSheetLastCol).getBackgrounds()
    : [];

  let listedSkinsLinks = listedSkins.map(val => val[4])
  let onSheetLinks = updaterSheetallData.map(row => row[4]);

  // Zip backgrounds with their rows so they sort together
  let okList = updaterSheetallData
    .map((row, i) => ({ row, bg: bgArray[i] }))
    .filter(item => listedSkinsLinks.includes(item.row[4]));

  let onSaleNotOnSheet = listedSkins
    .filter(skin => !onSheetLinks.includes(skin[4]))
    .map(skin => {
      skin[9] = new Date();
      return { row: skin, bg: Array(updaterSheetLastCol).fill("#ffffff") };
    });
  let allOnSale = okList.concat(onSaleNotOnSheet)

  allOnSale.sort((a, b) => {
    if (a.row[0] < b.row[0]) return -1;
    if (a.row[0] > b.row[0]) return 1;
    if (a.row[3] < b.row[3]) return -1;
    if (a.row[3] > b.row[3]) return 1;
    return 0;
  });

  const maxRows = updaterSheet.getMaxRows()
  let allOnSaleRows = allOnSale.map(item => item.row);
  const allOnSaleBgs = allOnSale.map(item => item.bg);

  updaterSheet.getRange(2, 1, maxRows - 1, updaterSheetLastCol).clearContent();
  updaterSheet.getRange(2, 1, maxRows - 1, updaterSheetLastCol).setBackground("#ffffff");
  if (maxRows > allOnSale.length + 1) {
    updaterSheet.getRange(allOnSale.length + 2, 11, maxRows - allOnSale.length - 1, 1).removeCheckboxes()
    updaterSheet.getRange(allOnSale.length + 2, 14, maxRows - allOnSale.length - 1, 1).removeCheckboxes()
  }

  if (allOnSale.length > 0) {
    updaterSheet.getRange(2, 1, allOnSale.length, updaterSheetLastCol).setValues(allOnSaleRows);
    updaterSheet.getRange(2, 1, allOnSale.length, updaterSheetLastCol).setBackgrounds(allOnSaleBgs);
    updaterSheet.getRange(2, 11, allOnSale.length, 1).insertCheckboxes()
    updaterSheet.getRange(2, 14, allOnSale.length, 1).insertCheckboxes()

    updatePrice()
    allOnSaleRows = updaterSheet.getRange(2, 1, allOnSaleRows.length, updaterSheetLastCol).getValues();
    skinsChecker(allOnSaleRows)
  }


  updaterSheet.getRange("H:H").setNumberFormat('0.00%');
  updaterSheet.getRange("M:M").setNumberFormat('M/d/yyyy h:mm:ss AM/PM');
}

function updatePrice() {
  const scriptProperties = PropertiesService.getScriptProperties();
  const apiKey = scriptProperties.getProperty("CSFLOAT_API_KEY");
  const updaterSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Price Updates");
  const updaterSheetLastRow = updaterSheet.getLastRow()
  const updaterSheetLastCol = updaterSheet.getLastColumn();
  const updaterSheetallData = updaterSheet.getRange(2, 1, updaterSheetLastRow - 1, updaterSheetLastCol).getValues();

  let rowsToUpdate = updaterSheetallData.filter(row => row[10])
  // console.log(rowsToUpdate)

  let baseURL = "https://csfloat.com/api/v1/listings/"

  for (let row of rowsToUpdate) {
    let newPrice = Math.round(row[6] * 100)
    let id = row[4].split("/").pop()
    let url = baseURL + id

    let sheetRowIndex = updaterSheetallData.findIndex(r => r[4] === row[4])
    // return
    var options = {
      method: "patch",
      headers: {
        "User-Agent": "Mozilla/5.0",
        "Accept": "application/json",
        "Authorization": apiKey
      },
      payload: JSON.stringify({ price: newPrice }),
      muteHttpExceptions: true
    };

    var response = UrlFetchApp.fetch(url, options);
    var responseData = response.getContentText();
    let json = JSON.parse(responseData);
    console.log(json)

    updaterSheet.getRange(sheetRowIndex + 2, 11).setValue(false)
    updaterSheet.getRange(sheetRowIndex + 2, 13).setValue(new Date())
    updaterSheet.getRange(sheetRowIndex + 2, 14).setValue(false)
    updaterSheet.getRange(sheetRowIndex + 2, 1, 1, updaterSheetLastCol).setBackground("#4285f4")
  }
}

function skinsChecker(listedSkins) {
  const scriptProperties = PropertiesService.getScriptProperties();
  const apiKey = scriptProperties.getProperty("CSFLOAT_API_KEY");
  const updaterSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Price Updates");

  const updaterSheetLastRow = updaterSheet.getLastRow()
  const updaterSheetLastCol = updaterSheet.getLastColumn();
  let backgrounds = updaterSheet.getRange(2, 1, updaterSheetLastRow - 1, updaterSheetLastCol).getBackgrounds();

  let baseURL = "https://csfloat.com/api/v1/listings?limit=50&sort_by=lowest_price&type=buy_now"
  let baseLinkURL = "https://csfloat.com/search?sort_by=lowest_price&type=buy_now"

  //https://github.com/ByMykel/CSGO-API/blob/main/public/api/en
  let skinsInfo = getURL("https://raw.githubusercontent.com/ByMykel/CSGO-API/refs/heads/main/public/api/en/skins.json")
  let stickersInfo = getURL("https://raw.githubusercontent.com/ByMykel/CSGO-API/refs/heads/main/public/api/en/stickers.json")
  let charmsInfo = getURL("https://raw.githubusercontent.com/ByMykel/CSGO-API/refs/heads/main/public/api/en/keychains.json")
  let highlightsInfo = getURL("https://raw.githubusercontent.com/ByMykel/CSGO-API/refs/heads/main/public/api/en/highlights.json")
  let musicInfo = getURL("https://raw.githubusercontent.com/ByMykel/CSGO-API/refs/heads/main/public/api/en/music_kits.json")
  //maybe need to add Sticker Slab
  //cases
  //keys
  //patches
  //graffiti

  let numToCheck = 35 //Change this if the api is not liking it
  const numSkinsTotal = listedSkins.length

  let oldestIndex = -1;
  let oldestDate;

  for (let i = 0; i < listedSkins.length; i++) {
    const current = new Date(listedSkins[i][9]);
    if (!isNaN(current.getTime()) && (!oldestDate || current < oldestDate)) {
      oldestDate = current;
      oldestIndex = i;
    }
  }

  if (oldestIndex === -1) {
    throw new Error("No valid last-checked dates found");
  }

  let currentIndex = oldestIndex
  for (let i = 0; i < numToCheck; i++) {
    if (currentIndex >= numSkinsTotal) {
      currentIndex = 0
    }

    let currentSkin = listedSkins[currentIndex]

    let typeOfSkin = typeChecker(currentSkin[0])

    let minFloat, maxFloat;
    let skinName = ""
    let skinData
    let paintIndex
    let weaponID
    let stickerIndex
    let highlightIndex
    let musicIndex
    let url
    let linkURL
    let skip = false
    switch (typeOfSkin) {
      case "skin":
        [minFloat, maxFloat] = getFloatRange(currentSkin[0], currentSkin[3])
        skinName = currentSkin[0].replace(/ \(Factory New\)| \(Minimal Wear\)| \(Field-Tested\)| \(Well-Worn\)| \(Battle-Scarred\)/g, "")
        skinData = skinsInfo.find(skin => skin.name === skinName)
        paintIndex = getSmallestPaintIndex(skinsInfo, skinName)
        weaponID = skinData.weapon.weapon_id
        url = baseURL + `&category=1&min_float=${minFloat}&max_float=${maxFloat}&def_index=${weaponID}&paint_index=${paintIndex}`
        linkURL = baseLinkURL + `&category=1&min_float=${minFloat}&max_float=${maxFloat}&def_index=${weaponID}&paint_index=${paintIndex}`
        break
      case "statSkin":
        [minFloat, maxFloat] = getFloatRange(currentSkin[0], currentSkin[3])
        skinName = currentSkin[0].replace(/ \(Factory New\)| \(Minimal Wear\)| \(Field-Tested\)| \(Well-Worn\)| \(Battle-Scarred\)/g, "").replace("StatTrak™ ", "")
        skinData = skinsInfo.find(skin => skin.name === skinName)
        paintIndex = getSmallestPaintIndex(skinsInfo, skinName)
        weaponID = skinData.weapon.weapon_id
        url = baseURL + `&category=2&min_float=${minFloat}&max_float=${maxFloat}&def_index=${weaponID}&paint_index=${paintIndex}`
        linkURL = baseLinkURL + `&category=2&min_float=${minFloat}&max_float=${maxFloat}&def_index=${weaponID}&paint_index=${paintIndex}`
        break
      case "souvenirSkin":
        [minFloat, maxFloat] = getFloatRange(currentSkin[0], currentSkin[3])
        skinName = currentSkin[0].replace(/ \(Factory New\)| \(Minimal Wear\)| \(Field-Tested\)| \(Well-Worn\)| \(Battle-Scarred\)/g, "").replace("Souvenir ", "")
        skinData = skinsInfo.find(skin => skin.name === skinName)
        paintIndex = getSmallestPaintIndex(skinsInfo, skinName)
        weaponID = skinData.weapon.weapon_id
        url = baseURL + `&category=3&min_float=${minFloat}&max_float=${maxFloat}&def_index=${weaponID}&paint_index=${paintIndex}`
        linkURL = baseLinkURL + `&category=3&min_float=${minFloat}&max_float=${maxFloat}&def_index=${weaponID}&paint_index=${paintIndex}`
        break
      case "sticker":
        skinName = currentSkin[0]
        skinData = stickersInfo.find(sticker => sticker.name === skinName)
        stickerIndex = skinData.def_index
        url = baseURL + `&sticker_index=${stickerIndex}`
        linkURL = baseLinkURL + `&sticker_index=${stickerIndex}`
        break
      case "highlight":
        skinName = currentSkin[0]
        skinData = highlightsInfo.find(highlight => highlight.name === skinName)
        highlightIndex = skinData.def_index
        url = baseURL + `&category=3&keychain_highlight_reel=${highlightIndex}`
        linkURL = baseLinkURL + `&category=3&keychain_highlight_reel=${highlightIndex}`
        break
      case "charm":
        skip = true
        break
      case "slab":
        skip = true
        break
      case "statMusic":
        skinName = currentSkin[0]
        skinData = musicInfo.find(music => music.name === skinName)
        musicIndex = skinData.def_index
        url = baseURL + `&category=2&music_kit_index=${musicIndex}`
        linkURL = baseLinkURL + `&category=2&music_kit_index=${musicIndex}`
        break
      case "music":
        skinName = currentSkin[0]
        skinData = musicInfo.find(music => music.name === skinName)
        musicIndex = skinData.def_index
        url = baseURL + `&music_kit_index=${musicIndex}`
        linkURL = baseLinkURL + `&music_kit_index=${musicIndex}`
        break
      default:
        console.warn("Unknown skin type:", typeOfSkin);
        skip = true
    }

    if (skip) {
      listedSkins[currentIndex][5] = "SKIPPED"
      listedSkins[currentIndex][6] = "SKIPPED"
      listedSkins[currentIndex][7] = "SKIPPED"
      listedSkins[currentIndex][8] = "SKIPPED"
      listedSkins[currentIndex][9] = new Date()
      listedSkins[currentIndex][11] = "SKIPPED"
      listedSkins[currentIndex][12] = "SKIPPED"
      backgrounds[currentIndex].fill("#00ff00")
      currentIndex++
      numToCheck++
      console.log("SKIPPED")

      continue
    }

    let similarList = [currentIndex]
    let c = 1

    // Check forward
    let numberAfter = 0
    while (currentIndex + c < listedSkins.length) {
      let [cMin, cMax] = getFloatRange(listedSkins[currentIndex + c][0], listedSkins[currentIndex + c][3])
      if (listedSkins[currentIndex + c][0] == currentSkin[0] && cMin == minFloat && cMax == maxFloat) {
        similarList.push(currentIndex + c)
        c++
      } else if (listedSkins[currentIndex + c][0] == currentSkin[0] && currentSkin[3].toString() == "N/A") {
        similarList.push(currentIndex + c)
        c++
      } else {
        break
      }
    }

    numberAfter = c - 1

    // Check backward
    c = 1
    while (currentIndex - c >= 0) {
      let [cMin, cMax] = getFloatRange(listedSkins[currentIndex - c][0], listedSkins[currentIndex - c][3])
      if (listedSkins[currentIndex - c][0] == currentSkin[0] && cMin == minFloat && cMax == maxFloat) {
        similarList.push(currentIndex - c)
        c++
      } else if (listedSkins[currentIndex - c][0] == currentSkin[0] && currentSkin[3].toString() == "N/A") {
        similarList.push(currentIndex - c)
        c++
      } else {
        break
      }
    }

    similarList.sort((a, b) => a - b)

    let json = {}
    let retries = 0
    const maxRetries = 5

    while (!json.data && retries < maxRetries) {
      Utilities.sleep(1000)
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
      json = JSON.parse(responseData);
      // console.log(json)
      retries++
    }
    if (!json.data) {
      console.warn("Failed to get data after", maxRetries, "retries")
      currentIndex++
      break
    }
    console.log(url)

    let cheapestNotMine = json.data.filter(listing => listing.seller.steam_id !== "76561199020440394")[0]
    let cheapestMine = json.data.filter(listing => listing.seller.steam_id === "76561199020440394").map(({ id, created_at, price, item: { float_value, market_hash_name: name } }) => ({ id, created_at, price: Number(price) / 100, float_value, name }));

    // console.log(cheapestMine)

    let countCheaper = 0
    for (let listing of json.data) {
      if (listing.seller.steam_id !== "76561199020440394") {
        countCheaper++
      } else {
        break;
      }
    }

    // console.log(countCheaper)

    let counter = 1
    for (let sim of similarList) {
      let simSkinID = listedSkins[sim][4].split("/").pop()
      let idx = cheapestMine.findIndex(listing => listing.id === simSkinID)
      // console.log(idx)
      let newPrice
      if (cheapestNotMine) {
        if (counter == 1 || !cheapestNotMine.item.float_value) {
          newPrice = (Number(cheapestNotMine.price) / 100) - 0.01
        } else if (similarList.length > 3) {
          newPrice = (Number(cheapestNotMine.price) / 100) - 0.01 - ((counter - 1) * 2 / 100)
        } else {
          newPrice = (Number(cheapestNotMine.price) / 100) - 0.01 - ((counter - 1) * 5 / 100)
        }
      } else {
        newPrice = idx !== -1 ? cheapestMine[idx].price : undefined
      }

      if (idx !== -1) {
        let beforePrice = listedSkins[sim][5]
        listedSkins[sim][5] = cheapestMine[idx].price
        listedSkins[sim][6] = newPrice
        let pct = 1 - newPrice / cheapestMine[idx].price;
        if (Math.abs(pct) < 1e-9) pct = 0;
        listedSkins[sim][7] = pct
        console.log(listedSkins[sim][7])
        listedSkins[sim][8] = countCheaper
        listedSkins[sim][9] = new Date()
        if (listedSkins[sim][7] > 0 && listedSkins[sim][7] <= 0.01) {
          listedSkins[sim][10] = true
        }
        listedSkins[sim][11] = linkURL

        let existingDate = new Date(listedSkins[sim][12]);

        if (isNaN(existingDate.getTime())) {
          listedSkins[sim][12] = new Date();
          listedSkins[sim][13] = false;
        } else if (beforePrice !== listedSkins[sim][5] && backgrounds[sim][5] !== "#4285f4") {
          console.log("Trigger")
          listedSkins[sim][12] = new Date();
          listedSkins[sim][13] = false;
        } else if (existingDate < new Date(new Date().getTime() - 7 * 24 * 60 * 60 * 1000)) {
          listedSkins[sim][13] = true;
        }
      } else {
        listedSkins[sim][5] = "SOLD"
        listedSkins[sim][6] = "SOLD"
        listedSkins[sim][7] = "SOLD"
        listedSkins[sim][8] = "SOLD"
        listedSkins[sim][9] = new Date()
        listedSkins[sim][11] = linkURL
      }

      if (countCheaper > 0 && cheapestMine.length > 0) {
        backgrounds[sim].fill("#f92513")
      } else {
        backgrounds[sim].fill("#00ff00")
      }

      counter++
    }

    // console.log(similarList.map(i => listedSkins[i]))
    currentIndex += numberAfter + 1

  }

  updaterSheet.getRange(2, 1, updaterSheetLastRow - 1, updaterSheetLastCol).clearContent();
  updaterSheet.getRange(2, 1, listedSkins.length, updaterSheetLastCol).setValues(listedSkins);
  updaterSheet.getRange(2, 1, updaterSheetLastRow - 1, updaterSheetLastCol).setBackgrounds(backgrounds);
}


function typeChecker(name) {
  if (name.includes("StatTrak™ Music Kit |")) return "statMusic"
  if (name.includes("Souvenir Charm |")) return "highlight"
  if (name.includes("StatTrak™ ")) return "statSkin"
  if (name.includes("Souvenir ")) return "souvenirSkin"
  if (name.includes("Sticker |")) return "sticker"
  if (name.includes("Charm |")) return "charm"
  if (name.includes("Sticker Slab |")) return "slab"
  if (name.includes("Music Kit |")) return "music"
  return "skin"
}

function getFloatRange(skin, float) {
  let maxFloat = 1;
  let minFloat = 0;
  if (skin.includes("Factory New")) {
    maxFloat = 0.07;
    minFloat = 0;
    if (float <= 0.01) {
      maxFloat = 0.01;
    } else if (float <= 0.03) {
      maxFloat = 0.03;
    }
  } else if (skin.includes("Minimal Wear")) {
    maxFloat = 0.15;
    minFloat = 0.07;
    if (float <= 0.08) {
      maxFloat = 0.08;
    } else if (float <= 0.09) {
      maxFloat = 0.09;
    } else if (float <= 0.1) {
      maxFloat = 0.1;
    }
  } else if (skin.includes("Field-Tested")) {
    maxFloat = 0.38;
    minFloat = 0.15;
    if (float <= 0.2) {
      maxFloat = 0.2;
    }
  } else if (skin.includes("Well-Worn")) {
    maxFloat = 0.45;
    minFloat = 0.38;
  } else if (skin.includes("Battle-Scarred")) {
    maxFloat = 1;
    minFloat = 0.45;
  }
  return [minFloat, maxFloat]
}

function getURL(url) {
  const response = UrlFetchApp.fetch(url);
  var responseData = response.getContentText();
  var skinsList = JSON.parse(responseData);
  return skinsList;
}

function getSmallestPaintIndex(skinsInfo, skinName) {
  const paintIndexes = skinsInfo
    .filter(skin => skin.name === skinName)
    .map(skin => Number(skin.paint_index))
    .filter(Number.isFinite);

  return paintIndexes.length > 0 ? Math.min(...paintIndexes) : undefined;
}